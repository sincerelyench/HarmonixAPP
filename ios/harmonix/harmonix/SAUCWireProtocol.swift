import Foundation

enum SAUCWireProtocol {
    private enum MessageType {
        nonisolated static let clientFullRequest: UInt8 = 0x1
        nonisolated static let clientAudioOnlyRequest: UInt8 = 0x2
        nonisolated static let serverFullResponse: UInt8 = 0x9
        nonisolated static let serverErrorResponse: UInt8 = 0xF
    }

    private enum Flags {
        nonisolated static let posSequence: UInt8 = 0x1
        nonisolated static let negWithSequence: UInt8 = 0x3
    }

    private enum Serialization {
        nonisolated static let json: UInt8 = 0x1
    }

    private enum Compression {
        nonisolated static let gzip: UInt8 = 0x1
    }

    private nonisolated static let headerSizeWordCount: UInt8 = 1

    enum SAUCError: Error, LocalizedError {
        case badResponseHeader(Data)
        case decompressionFailed
        case jsonParsingFailed(String)
        case serverError(code: Int, message: String)

        var errorDescription: String? {
            switch self {
            case .badResponseHeader(let data):
                return "SAUC 响应头错误: \(data.prefix(4).map { String(format: "%02x", $0) }.joined())"
            case .decompressionFailed:
                return "SAUC 解压失败"
            case .jsonParsingFailed(let raw):
                return "SAUC JSON 解析失败: \(raw.prefix(200))"
            case .serverError(let code, let message):
                return "SAUC 服务端错误 (\(code)): \(message)"
            }
        }
    }

    nonisolated struct ResponsePacket {
        let isLast: Bool
        let payloadSequence: Int
        let event: Int
        let code: Int
        let payloadMsg: [String: Any]?
    }

    nonisolated static func encodeFullClientRequest(
        seq: Int,
        uid: String,
        modelName: String = "bigmodel"
    ) -> Data {
        let header = buildRequestHeader(
            messageType: MessageType.clientFullRequest,
            flags: Flags.posSequence
        )

        let payload: [String: Any] = [
            "user": ["uid": uid],
            "audio": [
                "format": "pcm",
                "codec": "raw",
                "rate": 16000,
                "bits": 16,
                "channel": 1,
            ],
            "request": [
                "model_name": modelName,
                "enable_itn": true,
                "enable_punc": true,
                "enable_ddc": true,
                "show_utterances": true,
                "enable_nonstream": true,
            ],
        ]

        return encodeFrame(header: header, seq: seq, payload: payload)
    }

    nonisolated static func encodeAudioOnlyRequest(
        seq: Int,
        segment: Data,
        isLast: Bool
    ) -> Data {
        let flags: UInt8 = isLast ? Flags.negWithSequence : Flags.posSequence
        let header = buildRequestHeader(
            messageType: MessageType.clientAudioOnlyRequest,
            flags: flags
        )
        let effectiveSeq = isLast ? -seq : seq

        var request = Data()
        request.append(header)
        request.append(Int32(effectiveSeq).bigEndianData)

        guard let compressed = GzipCodec.compress(segment) else {
            return request
        }
        request.append(UInt32(compressed.count).bigEndianData)
        request.append(compressed)
        return request
    }

    nonisolated static func parseResponse(_ msg: Data) throws -> ResponsePacket {
        guard msg.count >= 4 else {
            throw SAUCError.badResponseHeader(msg)
        }

        let headerSize = Int(msg[0] & 0x0f) * 4
        guard msg.count >= headerSize else {
            throw SAUCError.badResponseHeader(msg)
        }

        let messageType = msg[1] >> 4
        let flagsByte = msg[1] & 0x0f
        let serialMethod = msg[2] >> 4
        let compression = msg[2] & 0x0f

        var payload = msg.suffix(from: headerSize)

        var payloadSeq = 0
        if flagsByte & 0x01 != 0, payload.count >= 4 {
            payloadSeq = Int(payload.prefix(4).withUnsafeBytes { $0.load(as: Int32.self).bigEndian })
            payload = payload.dropFirst(4)
        }

        let isLast = (flagsByte & 0x02) != 0

        var event = 0
        if flagsByte & 0x04 != 0, payload.count >= 4 {
            event = Int(payload.prefix(4).withUnsafeBytes { $0.load(as: Int32.self).bigEndian })
            payload = payload.dropFirst(4)
        }

        var code = 0
        if messageType == MessageType.serverErrorResponse, payload.count >= 4 {
            code = Int(payload.prefix(4).withUnsafeBytes { $0.load(as: Int32.self).bigEndian })
            payload = payload.dropFirst(4)
            if payload.count >= 4 {
                _ = Int(payload.prefix(4).withUnsafeBytes { $0.load(as: UInt32.self).bigEndian })
                payload = payload.dropFirst(4)
            }
        } else if messageType == MessageType.serverFullResponse, payload.count >= 4 {
            _ = Int(payload.prefix(4).withUnsafeBytes { $0.load(as: UInt32.self).bigEndian })
            payload = payload.dropFirst(4)
        } else {
            throw SAUCError.badResponseHeader(msg)
        }

        guard !payload.isEmpty else {
            return ResponsePacket(isLast: isLast, payloadSequence: payloadSeq, event: event, code: code, payloadMsg: nil)
        }

        var decompressed = payload
        if compression == Compression.gzip {
            guard let decompressedData = GzipCodec.decompress(Data(payload)) else {
                throw SAUCError.decompressionFailed
            }
            decompressed = decompressedData
        }

        var payloadMsg: [String: Any]?
        if serialMethod == Serialization.json {
            guard let json = try? JSONSerialization.jsonObject(with: decompressed) as? [String: Any] else {
                throw SAUCError.jsonParsingFailed(String(decoding: decompressed, as: UTF8.self))
            }
            payloadMsg = json
        }

        return ResponsePacket(
            isLast: isLast,
            payloadSequence: payloadSeq,
            event: event,
            code: code,
            payloadMsg: payloadMsg
        )
    }

    private nonisolated static func buildRequestHeader(messageType: UInt8, flags: UInt8) -> Data {
        var header = Data(capacity: 4)
        let byte0 = (1 << 4) | headerSizeWordCount
        let byte1 = (messageType << 4) | flags
        let byte2 = (Serialization.json << 4) | Compression.gzip
        header.append(contentsOf: [byte0, byte1, byte2, 0x00])
        return header
    }

    private nonisolated static func encodeFrame(header: Data, seq: Int, payload: [String: Any]) -> Data {
        guard let payloadBytes = try? JSONSerialization.data(withJSONObject: payload) else {
            return Data()
        }
        guard let compressed = GzipCodec.compress(payloadBytes) else {
            return Data()
        }

        var request = Data()
        request.append(header)
        request.append(Int32(seq).bigEndianData)
        request.append(UInt32(compressed.count).bigEndianData)
        request.append(compressed)
        return request
    }
}

private extension FixedWidthInteger {
    nonisolated var bigEndianData: Data {
        var value = self.bigEndian
        return Data(bytes: &value, count: MemoryLayout<Self>.size)
    }
}
