import Foundation

enum RealtimeWireProtocol: @unchecked Sendable {

    // MARK: - Constants

    private static let protocolVersion: UInt8 = 1
    private static let headerWordCount: UInt8 = 1

    enum MessageType: UInt8, Sendable {
        case fullClientRequest = 0x1
        case audioOnlyRequest = 0x2
        case fullServerResponse = 0x9
        case audioOnlyResponse = 0xB
        case error = 0xF
    }

    struct FrameFlags: OptionSet, Sendable {
        let rawValue: UInt8
        static let hasPositiveSequence = FrameFlags(rawValue: 1 << 0)
        static let isLastNoSequence = FrameFlags(rawValue: 1 << 1)
        static let hasEvent = FrameFlags(rawValue: 1 << 2)

        static let lastNegativeSequence: FrameFlags = [.hasPositiveSequence, .isLastNoSequence]
    }

    enum Serialization: UInt8 {
        case raw = 0x0
        case json = 0x1
    }

    enum Compression: UInt8 {
        case none = 0x0
        case gzip = 0x1
    }

    enum ProtocolError: Error {
        case incompleteHeader
        case badMessageType(UInt8)
        case payloadSizeMismatch
    }

    // MARK: - Response Packet

    struct ResponsePacket: Sendable {
        let messageType: MessageType
        let sequence: Int?
        let event: Int?
        let errorCode: Int?
        let errorMessage: String?
        let connectID: String?
        let sessionID: String?
        let payload: Data
    }

    // MARK: - Event Categories

    private static func isConnectEvent(_ event: Int) -> Bool {
        event > 0 && event < 100
    }

    private static let identifierCharset = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._:-")

    /// Returns a parsed optional id only when the next field is a plausible textual identifier
    /// and leaves room for `payload_size + payload`. Otherwise the next u32 is treated as payload size.
    private static func peekOptionalIdentifier(in data: Data, at offset: Int) -> (value: String, nextOffset: Int)? {
        guard offset + 8 <= data.count else { return nil }
        let idSize = Int(data.readUInt32BE(at: offset))
        guard idSize > 0, idSize <= 128 else { return nil }
        let idStart = offset + 4
        let idEnd = idStart + idSize
        guard idEnd + 4 <= data.count else { return nil }
        let payloadSize = Int(data.readUInt32BE(at: idEnd))
        guard idEnd + 4 + payloadSize <= data.count else { return nil }
        guard let candidate = String(data: data[idStart..<idEnd], encoding: .utf8), !candidate.isEmpty else {
            return nil
        }
        guard candidate.unicodeScalars.allSatisfy({ identifierCharset.contains($0) }) else {
            return nil
        }
        return (candidate, idEnd)
    }

    // MARK: - Header

    private static func buildHeader(
        messageType: MessageType,
        flags: FrameFlags,
        serialization: Serialization,
        compression: Compression
    ) -> Data {
        var header = Data(capacity: 4)
        let byte0 = (protocolVersion << 4) | headerWordCount
        let byte1 = (messageType.rawValue << 4) | flags.rawValue
        let byte2 = (serialization.rawValue << 4) | compression.rawValue
        header.append(contentsOf: [byte0, byte1, byte2, 0x00])
        return header
    }

    private static func buildFlags(sequence: Int, event: Int) -> FrameFlags {
        var flags: FrameFlags = []
        if sequence > 0 {
            flags.insert(.hasPositiveSequence)
        } else if sequence < 0 {
            flags = .lastNegativeSequence
        }
        if event > 0 {
            flags.insert(.hasEvent)
        }
        return flags
    }

    // MARK: - Optional Field Encoders

    private static func encodeSequence(_ sequence: Int) -> Data {
        Int32(sequence).bigEndianData
    }

    private static func encodeEventIfPresent(_ event: Int, flags: FrameFlags) -> Data {
        guard flags.contains(.hasEvent) else { return Data() }
        return Int32(event).bigEndianData
    }

    private static func encodeIdentifier(connectID: String?, sessionID: String?, event: Int) -> Data {
        var data = Data()
        // Connect-class events may optionally carry connect_id; official StartConnection
        // example omits it (connect id stays in HTTP header X-Api-Connect-Id).
        // Session-class events must carry session_id.
        if isConnectEvent(event) {
            if let connectID {
                let idBytes = Data(connectID.utf8)
                data.append(UInt32(idBytes.count).bigEndianData)
                data.append(idBytes)
            }
        } else if let sessionID {
            let idBytes = Data(sessionID.utf8)
            data.append(UInt32(idBytes.count).bigEndianData)
            data.append(idBytes)
        }
        return data
    }

    // MARK: - Public Encoding

    static func encodeFullClientRequest(
        sequence: Int,
        event: Int,
        connectID: String?,
        sessionID: String?,
        jsonPayload: Data
    ) -> Data {
        let flags = buildFlags(sequence: sequence, event: event)
        var frame = Data()
        frame.append(buildHeader(messageType: .fullClientRequest, flags: flags, serialization: .json, compression: .none))
        // Official Doubao StartConnection example uses flags=0x04 (event only, no sequence):
        // [0x11, 0x14, 0x10, 0x00, 0,0,0,1, 0,0,0,2, '{', '}'].
        // Only emit the sequence field when flags say it is present.
        if sequence != 0 {
            frame.append(encodeSequence(sequence))
        }
        frame.append(encodeEventIfPresent(event, flags: flags))
        frame.append(encodeIdentifier(connectID: connectID, sessionID: sessionID, event: event))
        frame.append(UInt32(jsonPayload.count).bigEndianData)
        frame.append(jsonPayload)
        return frame
    }

    static func encodeAudioOnlyRequest(
        sequence: Int,
        sessionID: String,
        audioData: Data
    ) -> Data {
        let event = 200 // TaskRequest
        let flags = buildFlags(sequence: sequence, event: event)
        var frame = Data()
        frame.append(buildHeader(messageType: .audioOnlyRequest, flags: flags, serialization: .raw, compression: .none))
        if sequence != 0 {
            frame.append(encodeSequence(sequence))
        }
        frame.append(encodeEventIfPresent(event, flags: flags))
        frame.append(encodeIdentifier(connectID: nil, sessionID: sessionID, event: event))
        frame.append(UInt32(audioData.count).bigEndianData)
        frame.append(audioData)
        return frame
    }

    /// JSON push without sequence — server auto-assigns.
    static func encodeJsonPush(
        sessionID: String,
        jsonPayload: Data,
        event: Int
    ) -> Data {
        let flags = FrameFlags.hasEvent
        var frame = Data()
        frame.append(buildHeader(messageType: .fullClientRequest, flags: flags, serialization: .json, compression: .none))
        frame.append(encodeEventIfPresent(event, flags: flags))
        frame.append(encodeIdentifier(connectID: nil, sessionID: sessionID, event: event))
        frame.append(UInt32(jsonPayload.count).bigEndianData)
        frame.append(jsonPayload)
        return frame
    }

    /// Audio push without sequence — server auto-assigns.
    static func encodeAudioOnlyPush(
        sessionID: String,
        audioData: Data
    ) -> Data {
        let flags = FrameFlags.hasEvent
        var frame = Data()
        frame.append(buildHeader(messageType: .audioOnlyRequest, flags: flags, serialization: .raw, compression: .none))
        frame.append(encodeEventIfPresent(200, flags: flags))
        frame.append(encodeIdentifier(connectID: nil, sessionID: sessionID, event: 200))
        frame.append(UInt32(audioData.count).bigEndianData)
        frame.append(audioData)
        return frame
    }

    // MARK: - Public Decoding

    static func decodeResponse(_ data: Data) throws -> ResponsePacket {
        guard data.count >= 4 else {
            throw ProtocolError.incompleteHeader
        }

        let msgTypeRaw = data[1] >> 4
        guard let messageType = MessageType(rawValue: msgTypeRaw) else {
            throw ProtocolError.badMessageType(msgTypeRaw)
        }

        let flagsRaw = data[1] & 0x0F
        let flags = FrameFlags(rawValue: flagsRaw)

        let headerSize = Int(data[0] & 0x0F) * 4
        var offset = headerSize

        var errorCode: Int? = nil
        var errorMessage: String? = nil
        if messageType == .error {
            guard offset + 4 <= data.count else { throw ProtocolError.incompleteHeader }
            errorCode = Int(data.readInt32BE(at: offset))
            offset += 4
        }

        var sequence: Int? = nil
        if flags.contains(.hasPositiveSequence) {
            guard offset + 4 <= data.count else { throw ProtocolError.incompleteHeader }
            let raw = data.readInt32BE(at: offset)
            if flags.contains(.isLastNoSequence) {
                sequence = -raw
            } else {
                sequence = raw
            }
            offset += 4
        }

        var event: Int? = nil
        if flags.contains(.hasEvent) {
            guard offset + 4 <= data.count else { throw ProtocolError.incompleteHeader }
            event = data.readInt32BE(at: offset)
            offset += 4
        }

        var connectID: String? = nil
        var sessionID: String? = nil

        // Connect-class frames may omit connect_id (official StartConnection example does).
        // Session-class frames usually carry session_id, but some server events omit it.
        // Only consume the next u32 as an id length when the bytes look like a real id
        // and still leave room for payload_size + payload.
        if let event, isConnectEvent(event) {
            if let parsed = peekOptionalIdentifier(in: data, at: offset) {
                connectID = parsed.value
                offset = parsed.nextOffset
            }
        } else if let event, event >= 100 {
            if let parsed = peekOptionalIdentifier(in: data, at: offset) {
                sessionID = parsed.value
                offset = parsed.nextOffset
            }
        }

        guard offset + 4 <= data.count else { throw ProtocolError.incompleteHeader }
        let payloadSize = data.readUInt32BE(at: offset)
        offset += 4

        guard offset + Int(payloadSize) <= data.count else { throw ProtocolError.payloadSizeMismatch }
        var payload = data.subdata(in: offset..<offset + Int(payloadSize))

        // byte2 low nibble = compression; gzip TTS/JSON payloads must be inflated
        // or PCM playback treats compressed bytes as samples → noise.
        let compression = data[2] & 0x0F
        if compression == Compression.gzip.rawValue, !payload.isEmpty {
            guard let inflated = GzipCodec.decompress(payload) else {
                throw ProtocolError.payloadSizeMismatch
            }
            payload = inflated
        }

        if messageType == .error, !payload.isEmpty {
            if let json = try? JSONSerialization.jsonObject(with: payload) as? [String: Any] {
                errorMessage = json["error"] as? String
            }
        }

        return ResponsePacket(
            messageType: messageType,
            sequence: sequence,
            event: event,
            errorCode: errorCode,
            errorMessage: errorMessage,
            connectID: connectID,
            sessionID: sessionID,
            payload: payload
        )
    }
}

// MARK: - Data Extensions

private extension Data {
    func readInt32BE(at offset: Int) -> Int {
        var value: Int32 = 0
        (self as NSData).getBytes(&value, range: NSRange(location: offset, length: 4))
        return Int(Int32(bigEndian: value))
    }

    func readUInt32BE(at offset: Int) -> UInt32 {
        var value: UInt32 = 0
        (self as NSData).getBytes(&value, range: NSRange(location: offset, length: 4))
        return UInt32(bigEndian: value)
    }
}

private extension FixedWidthInteger {
    var bigEndianData: Data {
        var value = self.bigEndian
        return Data(bytes: &value, count: MemoryLayout<Self>.size)
    }
}
