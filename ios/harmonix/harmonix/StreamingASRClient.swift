import Foundation

private final class StreamingASRSessionDelegate: NSObject, URLSessionWebSocketDelegate, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let httpResponse = task.response as? HTTPURLResponse {
            hxDebugLog("[StreamingASR] HTTP \(httpResponse.statusCode)")
            for (key, value) in httpResponse.allHeaderFields {
                hxDebugLog("[StreamingASR]   \(key): \(value)")
            }
        } else if let error {
            hxDebugLog("[StreamingASR] task failed: \(error.localizedDescription)")
        }
    }

    func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask, didOpenWithProtocol protocol: String?) {
    }

    func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask, didCloseWith closeCode: URLSessionWebSocketTask.CloseCode, reason: Data?) {
    }
}

actor StreamingASRClient {
    private var webSocket: URLSessionWebSocketTask?
    private var session: URLSession?
    private var sessionDelegate: StreamingASRSessionDelegate?
    private var seq: Int = 1
    private var isOpen: Bool = false

    enum Event {
        case partial(text: String)
        case final(text: String)
        case completed
        case error(String)
    }

    struct Config {
        let wsURL: String
        let apiKey: String
        let resourceID: String
        let uid: String
    }

    private struct ExtractedText {
        let text: String
        let isFinal: Bool
    }

    func start(config: Config) async throws {
        close()
        try await connect(config: config)
        try await sendFullClientRequest(uid: config.uid)
        let packet = try await receiveOnePacket()
        if packet.code != 0 {
            let errorMsg = packet.payloadMsg?["message"] as? String ?? "未知错误"
            throw StreamingASRError.protocolError("handshake failed (\(packet.code)): \(errorMsg)")
        }
    }

    func events() -> AsyncThrowingStream<Event, Error> {
        AsyncThrowingStream { continuation in
            Task {
                do {
                    try await receiveMessages(continuation: continuation)
                } catch {
                    continuation.finish(throwing: error)
                }
            }

            continuation.onTermination = { _ in
                Task { await self.close() }
            }
        }
    }

    func sendAudioChunk(_ data: Data, isLast: Bool) async {
        let frame = SAUCWireProtocol.encodeAudioOnlyRequest(
            seq: seq,
            segment: data,
            isLast: isLast
        )
        hxDebugLog("[StreamingASR] send audio seq=\(isLast ? -seq : seq) bytes=\(data.count) frame=\(frame.count) last=\(isLast)")
        do {
            try await webSocket?.send(.data(frame))
            if !isLast {
                seq += 1
            }
        } catch {
            // swallow send errors; receive will handle the teardown
        }
    }

    func close() {
        webSocket?.cancel(with: .goingAway, reason: nil)
        webSocket = nil
        session?.invalidateAndCancel()
        session = nil
        sessionDelegate = nil
        isOpen = false
        seq = 1
    }

    private func connect(config: Config) async throws {
        let reqid = UUID().uuidString
        let request = try StreamingASRHandshakeRequestBuilder.makeRequest(
            wsURL: config.wsURL,
            apiKey: config.apiKey,
            resourceID: config.resourceID,
            requestID: reqid
        )

        let delegate = StreamingASRSessionDelegate()
        sessionDelegate = delegate
        session = URLSession(configuration: .ephemeral, delegate: delegate, delegateQueue: nil)
        webSocket = session!.webSocketTask(with: request)
        webSocket!.resume()
        isOpen = true
    }

    private func sendFullClientRequest(uid: String) async throws {
        let frame = SAUCWireProtocol.encodeFullClientRequest(seq: seq, uid: uid)
        hxDebugLog("[StreamingASR] send full seq=\(seq) uid=\(uid) frame=\(frame.count)")
        try await webSocket?.send(.data(frame))
        seq += 1
    }

    private func receiveOnePacket() async throws -> SAUCWireProtocol.ResponsePacket {
        guard let webSocket else { throw StreamingASRError.notConnected }
        let message = try await webSocket.receive()
        switch message {
        case .data(let data):
            hxDebugLog("[StreamingASR] recv one packet bytes=\(data.count)")
            return try SAUCWireProtocol.parseResponse(data)
        case .string(let text):
            throw StreamingASRError.protocolError("unexpected text packet: \(text.prefix(120))")
        @unknown default:
            throw StreamingASRError.protocolError("unexpected websocket packet type")
        }
    }

    private func receiveMessages(continuation: AsyncThrowingStream<Event, Error>.Continuation) async throws {
        while isOpen {
            let message: URLSessionWebSocketTask.Message
            do {
                message = try await webSocket!.receive()
            } catch {
                guard isOpen else { return }
                continuation.yield(.error("WebSocket 接收错误: \(error.localizedDescription)"))
                return
            }

            switch message {
            case .data(let data):
                let packet = try SAUCWireProtocol.parseResponse(data)

                if packet.code != 0 {
                    let errorMsg = packet.payloadMsg?["message"] as? String ?? "未知错误"
                    continuation.yield(.error("服务端错误 (\(packet.code)): \(errorMsg)"))
                    return
                }

                guard let payload = packet.payloadMsg else {
                    if packet.isLast {
                        continuation.yield(.completed)
                        return
                    }
                    continue
                }

                let extracted = Self.extractText(from: payload)
                if extracted.isFinal || packet.isLast {
                    let text = extracted.text
                    let isDefinite = !text.isEmpty && Self.isDefiniteFlag(in: payload)

                    if isDefinite {
                        continuation.yield(.final(text: text))
                    } else if !text.isEmpty {
                        continuation.yield(.partial(text: text))
                    }

                    if packet.isLast {
                        continuation.yield(.completed)
                        return
                    }
                    continue
                }

                let text = extracted.text
                if !text.isEmpty {
                    continuation.yield(.partial(text: text))
                }

            case .string:
                continue

            @unknown default:
                continue
            }
        }
    }

    private static func extractText(from payload: [String: Any]) -> ExtractedText {
        if let result = payload["result"] as? [String: Any] {
            let utteranceText = mergedUtteranceText(from: result["utterances"])
            if let utteranceText, !utteranceText.isEmpty {
                return ExtractedText(text: utteranceText, isFinal: true)
            }

            if let text = normalizedText(result["text"]) {
                return ExtractedText(text: text, isFinal: explicitFinalFlag(in: result))
            }
        }

        if let payloadMsg = payload["payload_msg"] as? [String: Any],
           let result = payloadMsg["result"] as? [String: Any] {
            let utteranceText = mergedUtteranceText(from: result["utterances"])
            if let utteranceText, !utteranceText.isEmpty {
                return ExtractedText(text: utteranceText, isFinal: true)
            }

            if let text = normalizedText(result["text"]) {
                return ExtractedText(text: text, isFinal: explicitFinalFlag(in: result) || explicitFinalFlag(in: payloadMsg))
            }
        }

        if let text = normalizedText(payload["text"]) {
            return ExtractedText(text: text, isFinal: explicitFinalFlag(in: payload))
        }

        return ExtractedText(text: "", isFinal: explicitFinalFlag(in: payload))
    }

    private static func mergedUtteranceText(from value: Any?) -> String? {
        guard let utterances = value as? [[String: Any]] else { return nil }
        let parts = utterances.compactMap { normalizedText($0["text"]) }
        let merged = parts.joined()
        return merged.isEmpty ? nil : merged
    }

    private static func normalizedText(_ value: Any?) -> String? {
        guard let text = value as? String else { return nil }
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }

    private static func explicitFinalFlag(in payload: [String: Any]) -> Bool {
        ["is_final", "final", "is_end", "end", "sentence_end", "segment_end", "speech_end", "definite"]
            .contains { key in
                truthy(payload[key])
            }
    }

    private static func isDefiniteFlag(in payload: [String: Any]) -> Bool {
        if truthy(payload["definite"]) {
            return true
        }
        if let result = payload["result"] as? [String: Any], truthy(result["definite"]) {
            return true
        }
        if let payloadMsg = payload["payload_msg"] as? [String: Any] {
            if truthy(payloadMsg["definite"]) {
                return true
            }
            if let inner = payloadMsg["result"] as? [String: Any], truthy(inner["definite"]) {
                return true
            }
        }
        return false
    }

    private static func truthy(_ value: Any?) -> Bool {
        switch value {
        case let bool as Bool:
            return bool
        case let int as Int:
            return int != 0
        case let number as NSNumber:
            return number.boolValue
        case let string as String:
            return ["1", "true", "yes", "final", "done", "end"].contains(string.lowercased())
        default:
            return false
        }
    }
}

enum StreamingASRError: Error, LocalizedError {
    case invalidURL(String)
    case notConnected
    case protocolError(String)

    var errorDescription: String? {
        switch self {
        case .invalidURL(let url):
            return "无效的 SAUC WebSocket 地址: \(url)"
        case .notConnected:
            return "SAUC WebSocket 未连接"
        case .protocolError(let message):
            return "SAUC 协议错误: \(message)"
        }
    }
}
