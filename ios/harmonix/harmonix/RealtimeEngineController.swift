import Foundation
import OSLog

private final class RealtimeSessionDelegate: NSObject, URLSessionWebSocketDelegate, URLSessionTaskDelegate {
    var onHandshakeResponse: ((Int, [String: String]) -> Void)?
    var connectionLabel: String = "-"

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let httpResponse = task.response as? HTTPURLResponse {
            hxDebugLog("[RealtimeWS][\(connectionLabel)] HTTP \(httpResponse.statusCode)")
            for (key, value) in httpResponse.allHeaderFields {
                hxDebugLog("[RealtimeWS][\(connectionLabel)]   \(key): \(value)")
            }
            onHandshakeResponse?(httpResponse.statusCode, httpResponse.allHeaderFields as? [String: String] ?? [:])
        } else if let error {
            hxDebugLog("[RealtimeWS][\(connectionLabel)] task failed: \(error.localizedDescription)")
        }
    }

    func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask, didOpenWithProtocol protocol: String?) {
    }

    func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask, didCloseWith closeCode: URLSessionWebSocketTask.CloseCode, reason: Data?) {
        let reasonText: String
        if let reason, let text = String(data: reason, encoding: .utf8), !text.isEmpty {
            reasonText = text
        } else {
            reasonText = "-"
        }
        hxDebugLog("[RealtimeWS][\(connectionLabel)] didClose code=\(closeCode.rawValue) reason=\(reasonText)")
    }
}

actor RealtimeEngineController {

    private let logger = Logger(subsystem: "com.harmonix.ios", category: "RealtimeEngine")

    private var webSocket: URLSessionWebSocketTask?
    private var session: URLSession?
    private var continuation: AsyncThrowingStream<RealtimeEngineEvent, Error>.Continuation?
    private var connectID: String = ""
    private var currentSessionID: String = ""
    private var isOpen = false
    private var clientSeq = 1
    private var sessionEstablished = false

    // MARK: - Public

    nonisolated func events() -> AsyncThrowingStream<RealtimeEngineEvent, Error> {
        AsyncThrowingStream { continuation in
            Task { await self.setContinuation(continuation) }
        }
    }

    func start(bootstrap: VoiceBootstrapResponse, userID: Int, voiceTone: String?, memorySummary: String, systemRole: String? = nil, dialogContext: [[String: Any]]? = nil) async throws {
        let provider = bootstrap.providerSession

        if let payload = provider.startEnginePayload {
            continuation?.yield(.debugTrace("[realtime] backend start_engine_payload keys=\(describeTopLevelKeys(payload)) payload=\(compactJSON(payload))"))
        } else {
            continuation?.yield(.debugTrace("[realtime] backend start_engine_payload missing; using local StartSession payload"))
        }

        guard let wsURLRaw = provider.wsURL, !wsURLRaw.isEmpty,
              let wsURI = provider.wsURI, !wsURI.isEmpty else {
            throw VoiceControlPlaneError(code: "PROVIDER_NOT_CONFIGURED", message: "缺少豆包 ws_url 配置")
        }
        guard let appID = provider.appID, !appID.isEmpty else {
            throw VoiceControlPlaneError(code: "PROVIDER_NOT_CONFIGURED", message: "缺少豆包 app_id 配置")
        }
        guard let appKey = provider.appKey, !appKey.isEmpty else {
            throw VoiceControlPlaneError(code: "PROVIDER_NOT_CONFIGURED", message: "缺少豆包 app_key 配置")
        }
        guard let accessToken = provider.accessToken, !accessToken.isEmpty else {
            throw VoiceControlPlaneError(code: "PROVIDER_NOT_CONFIGURED", message: "缺少豆包 access_token 配置")
        }
        guard let resourceID = provider.resourceID, !resourceID.isEmpty else {
            throw VoiceControlPlaneError(code: "PROVIDER_NOT_CONFIGURED", message: "缺少豆包 resource_id 配置")
        }

        connectID = "harmonix-" + UUID().uuidString
        currentSessionID = bootstrap.sessionID
        clientSeq = 1
        sessionEstablished = false

        let endpoint = wsURLRaw.hasSuffix("/") ? "\(wsURLRaw)\(wsURI.dropFirst())" : "\(wsURLRaw)\(wsURI)"
        guard let url = URL(string: endpoint) else {
            throw VoiceControlPlaneError(code: "PROVIDER_NOT_CONFIGURED", message: "豆包 ws_url 格式错误")
        }

        var request = URLRequest(url: url)
        request.timeoutInterval = 15
        request.setValue(appID, forHTTPHeaderField: "X-Api-App-ID")
        request.setValue(accessToken, forHTTPHeaderField: "X-Api-Access-Key")
        request.setValue(resourceID, forHTTPHeaderField: "X-Api-Resource-Id")
        request.setValue(appKey, forHTTPHeaderField: "X-Api-App-Key")
        request.setValue(connectID, forHTTPHeaderField: "X-Api-Connect-Id")

        continuation?.yield(.debugTrace("[realtime] ws request url=\(endpoint)"))
        continuation?.yield(.debugTrace("[realtime] ws headers app_id=\(appID.prefix(8))... access_key=\(accessToken.prefix(8))... resource=\(resourceID) app_key=\(appKey.prefix(8))... connect=\(connectID)"))

        let delegate = RealtimeSessionDelegate()
        delegate.connectionLabel = "connect_id=\(connectID) session=\(currentSessionID)"
        delegate.onHandshakeResponse = { [weak self] statusCode, headers in
            Task {
                let logID = headers["X-Tt-Logid"] ?? "none"
                await self?.continuation?.yield(.debugTrace("[realtime] ws response status=\(statusCode) log_id=\(logID) connect_id=\(delegate.connectionLabel)"))
            }
        }

        session = URLSession(configuration: .default, delegate: delegate, delegateQueue: nil)
        webSocket = session!.webSocketTask(with: request)
        webSocket!.resume()
        isOpen = true

        continuation?.yield(.debugTrace("[realtime] ws connecting url=\(endpoint) connect_id=\(connectID)"))

        Task { await receiveLoop() }

        try await sendStartConnection()

        continuation?.yield(.debugTrace("[realtime] StartConnection sent, waiting for ConnectionStarted"))

        try await sendStartSession(userID: userID, voiceTone: voiceTone, memorySummary: memorySummary, systemRole: systemRole, dialogContext: dialogContext)

        continuation?.yield(.debugTrace("[realtime] StartSession sent voice_tone=\(voiceTone ?? "default")"))
    }

    func sendAudio(data: Data) async {
        guard isOpen, sessionEstablished else { return }
        let frame = RealtimeWireProtocol.encodeAudioOnlyPush(
            sessionID: currentSessionID,
            audioData: data
        )
        do {
            try await webSocket?.send(.data(frame))
        } catch {
            continuation?.yield(.debugTrace("[realtime] audio send error: \(error.localizedDescription)"))
        }
    }

    func sendTextInput(text: String) async {
        if !isOpen {
            continuation?.yield(.debugTrace("[realtime] text_input skipped: isOpen=false"))
            return
        }
        if !sessionEstablished {
            continuation?.yield(.debugTrace("[realtime] text_input skipped: sessionEstablished=false"))
            return
        }
        if text.isEmpty {
            continuation?.yield(.debugTrace("[realtime] text_input skipped: text is empty"))
            return
        }
        let json: [String: Any] = ["text": text]
        guard let payload = try? JSONSerialization.data(withJSONObject: json) else {
            continuation?.yield(.debugTrace("[realtime] text_input skipped: json serialization failed"))
            return
        }
        let frame = RealtimeWireProtocol.encodeJsonPush(
            sessionID: currentSessionID,
            jsonPayload: payload,
            event: 300
        )
        do {
            try await webSocket?.send(.data(frame))
            continuation?.yield(.debugTrace("[realtime] text_input sent len=\(text.utf8.count)"))
        } catch {
            continuation?.yield(.debugTrace("[realtime] text_input error: \(error.localizedDescription)"))
        }
    }

    func sendSayHello(text: String) async {
        if !isOpen {
            continuation?.yield(.debugTrace("[realtime] say_hello skipped: isOpen=false"))
            return
        }
        if !sessionEstablished {
            continuation?.yield(.debugTrace("[realtime] say_hello skipped: sessionEstablished=false"))
            return
        }
        if text.isEmpty {
            continuation?.yield(.debugTrace("[realtime] say_hello skipped: text is empty"))
            return
        }
        let json: [String: Any] = ["content": text]
        guard let payload = try? JSONSerialization.data(withJSONObject: json) else {
            continuation?.yield(.debugTrace("[realtime] say_hello skipped: json serialization failed"))
            return
        }
        let frame = RealtimeWireProtocol.encodeJsonPush(
            sessionID: currentSessionID,
            jsonPayload: payload,
            event: 300
        )
        do {
            try await webSocket?.send(.data(frame))
            continuation?.yield(.debugTrace("[realtime] say_hello sent len=\(text.utf8.count) content=\(text.prefix(30))"))
        } catch {
            continuation?.yield(.debugTrace("[realtime] say_hello error: \(error.localizedDescription)"))
        }
    }

    func disconnect() async {
        let activeConnectID = connectID
        let activeSessionID = currentSessionID
        let hadOpenSocket = isOpen
        let hadEstablishedSession = sessionEstablished

        continuation?.yield(
            .debugTrace(
                "[realtime] disconnect start connect_id=\(activeConnectID) session_id=\(activeSessionID) open=\(hadOpenSocket) established=\(hadEstablishedSession)"
            )
        )

        if hadOpenSocket {
            if hadEstablishedSession {
                do {
                    try await sendFinishSession()
                    continuation?.yield(.debugTrace("[realtime] FinishSession sent session_id=\(activeSessionID)"))
                } catch {
                    continuation?.yield(.debugTrace("[realtime] FinishSession failed session_id=\(activeSessionID) error=\(error.localizedDescription)"))
                }
            }

            do {
                try await sendFinishConnection()
                continuation?.yield(.debugTrace("[realtime] FinishConnection sent connect_id=\(activeConnectID)"))
            } catch {
                continuation?.yield(.debugTrace("[realtime] FinishConnection failed connect_id=\(activeConnectID) error=\(error.localizedDescription)"))
            }
        }

        isOpen = false
        sessionEstablished = false
        connectID = ""
        currentSessionID = ""
        clientSeq = 1

        webSocket?.cancel(with: .goingAway, reason: nil)
        webSocket = nil
        session?.invalidateAndCancel()
        session = nil

        continuation?.yield(.debugTrace("[realtime] disconnect finished connect_id=\(activeConnectID) session_id=\(activeSessionID)"))
        continuation?.finish()
        continuation = nil
    }

    // MARK: - Private: Lifecycle

    private func setContinuation(_ c: AsyncThrowingStream<RealtimeEngineEvent, Error>.Continuation) {
        continuation = c
    }

    private func sendStartConnection() async throws {
        let payload = try JSONSerialization.data(withJSONObject: [:])
        hxDebugLog("[RealtimeWS] StartConnection connect_id=\(connectID) len=\(connectID.utf8.count)")
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: clientSeq,
            event: 1,
            connectID: connectID,
            sessionID: nil,
            jsonPayload: payload
        )
        logFrame("StartConnection", frame: frame)
        clientSeq += 1
        try await webSocket?.send(.data(frame))
    }

    private func sendStartSession(userID: Int, voiceTone: String?, memorySummary: String, systemRole: String?, dialogContext: [[String: Any]]?) async throws {
        let speaker = voiceTone ?? "zh_female_vv_jupiter_bigtts"
        let finalSystemRole: String
        if let systemRole, !systemRole.isEmpty {
            finalSystemRole = systemRole
        } else {
            finalSystemRole = "你是合拍实验室的AI陪伴助手，名叫小合。你的对话风格：温暖、简洁、鼓励性。\(memorySummary)"
        }

        var dialogPayload: [String: Any] = [
            "bot_name": "合拍语音助手",
            "system_role": finalSystemRole,
            "speaking_style": "温暖、简洁、鼓励性的对话风格",
            "extra": [
                "model": "1.2.1.1",
                "input_mod": "default",
                "strict_audit": false,
            ],
        ]
        if let ctx = dialogContext, !ctx.isEmpty {
            dialogPayload["dialog_context"] = ctx
        }

        let payload: [String: Any] = [
            "dialog": dialogPayload,
            "asr": [
                "audio_info": [
                    "format": "pcm",
                    "sample_rate": 16000,
                    "channel": 1,
                ],
            ],
            "tts": [
                "speaker": speaker,
                "audio_config": [
                    "format": "pcm_s16le",
                    "sample_rate": 24000,
                    "channel": 1,
                ],
            ],
            "client": [
                "uid": String(userID),
            ],
        ]

        let payloadData = try JSONSerialization.data(withJSONObject: payload)
        continuation?.yield(.debugTrace("[realtime] local StartSession payload=\(String(decoding: payloadData, as: UTF8.self))"))
        hxDebugLog("[RealtimeWS] StartSession json_len=\(payloadData.count) session_id=\(currentSessionID)")
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: clientSeq,
            event: 100,
            connectID: nil,
            sessionID: currentSessionID,
            jsonPayload: payloadData
        )
        logFrame("StartSession", frame: frame)
        clientSeq += 1
        try await webSocket?.send(.data(frame))
    }

    private func sendFinishSession() async throws {
        guard isOpen else { return }
        let payload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: clientSeq,
            event: 102,
            connectID: nil,
            sessionID: currentSessionID,
            jsonPayload: payload
        )
        clientSeq += 1
        try await webSocket?.send(.data(frame))
    }

    private func sendFinishConnection() async throws {
        guard isOpen else { return }
        let payload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: clientSeq,
            event: 2,
            connectID: connectID,
            sessionID: nil,
            jsonPayload: payload
        )
        clientSeq += 1
        try await webSocket?.send(.data(frame))
    }

    // MARK: - Private: Receive Loop

    private func receiveLoop() async {
        while isOpen {
            let message: URLSessionWebSocketTask.Message
            do {
                message = try await webSocket!.receive()
            } catch {
                guard isOpen else { return }
                continuation?.yield(.debugTrace("[realtime] ws receive error: \(error.localizedDescription)"))
                continuation?.yield(.error(code: -1, message: "WebSocket 接收错误"))
                return
            }

            switch message {
            case .data(let data):
                do {
                    let packet = try RealtimeWireProtocol.decodeResponse(data)
                    await handlePacket(packet)
                } catch {
                    continuation?.yield(.debugTrace("[realtime] decode error: \(error.localizedDescription)"))
                }
            case .string(let text):
                continuation?.yield(.debugTrace("[realtime] unexpected text frame: \(text.prefix(120))"))
            @unknown default:
                continuation?.yield(.debugTrace("[realtime] unknown ws message type"))
            }
        }
    }

    private func handlePacket(_ packet: RealtimeWireProtocol.ResponsePacket) async {
        guard let event = packet.event else {
            if packet.messageType == .error {
                continuation?.yield(.error(code: packet.errorCode ?? 0, message: packet.errorMessage ?? "unknown"))
            }
            return
        }

        switch event {
        case 50:
            continuation?.yield(.connectionStarted)
            continuation?.yield(.debugTrace("[realtime] ConnectionStarted"))

        case 51:
            let msg = parseError(packet.payload) ?? "连接失败"
            continuation?.yield(.connectionFailed(error: msg))
            continuation?.yield(.debugTrace("[realtime] ConnectionFailed msg=\(msg)"))

        case 52:
            continuation?.yield(.connectionFinished)

        case 150:
            let dialogID = parseDialogID(packet.payload)
            sessionEstablished = true
            continuation?.yield(.sessionStarted(dialogID: dialogID))
            continuation?.yield(.debugTrace("[realtime] SessionStarted dialog_id=\(dialogID ?? "none")"))

        case 152:
            sessionEstablished = false
            continuation?.yield(.sessionFinished)

        case 153:
            let msg = parseError(packet.payload) ?? "会话失败"
            continuation?.yield(.sessionFailed(error: msg))

        case 350:
            if let text = parseDict(packet.payload)?["text"] as? String {
                continuation?.yield(.sentenceStart(text: text))
            }

        case 351:
            continuation?.yield(.sentenceEnd)

        case 352:
            continuation?.yield(.audioData(packet.payload))

        case 359:
            continuation?.yield(.audioEnded)

        case 450:
            continuation?.yield(.debugTrace("[realtime] ASRInfo"))

        case 451:
            if let results = parseDict(packet.payload)?["results"] as? [[String: Any]],
               let first = results.first,
               let text = first["text"] as? String {
                let isInterim = first["is_interim"] as? Bool ?? false
                if isInterim {
                    continuation?.yield(.asrPartial(text: text))
                } else {
                    continuation?.yield(.asrFinal(text: text))
                }
            }

        case 459:
            continuation?.yield(.asrEnded)

        case 550:
            if let content = parseDict(packet.payload)?["content"] as? String {
                continuation?.yield(.assistantTextDelta(content: content))
            }

        case 559:
            continuation?.yield(.assistantTextDone)

        case 154:
            if let usage = parseDict(packet.payload)?["usage"] as? [String: Any] {
                continuation?.yield(.usageResponse(
                    inputTextTokens: usage["input_text_tokens"] as? Int ?? 0,
                    inputAudioTokens: usage["input_audio_tokens"] as? Int ?? 0,
                    outputTextTokens: usage["output_text_tokens"] as? Int ?? 0,
                    outputAudioTokens: usage["output_audio_tokens"] as? Int ?? 0
                ))
            }

        case 599:
            let code = parseDict(packet.payload)?["status_code"] as? Int ?? 0
            let msg = parseDict(packet.payload)?["message"] as? String ?? "实时通话错误"
            continuation?.yield(.error(code: code, message: msg))

        default:
            continuation?.yield(.debugTrace("[realtime] unhandled event=\(event)"))
        }
    }

    // MARK: - Helpers

    private func parseDict(_ data: Data) -> [String: Any]? {
        try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    }

    private func parseDialogID(_ data: Data) -> String? {
        parseDict(data)?["dialog_id"] as? String
    }

    private func parseError(_ data: Data) -> String? {
        parseDict(data)?["error"] as? String
    }

    private func describeTopLevelKeys(_ value: JSONValue) -> String {
        guard case let .object(dict) = value else { return "-" }
        return dict.keys.sorted().joined(separator: ",")
    }

    private func compactJSON(_ value: JSONValue) -> String {
        let object = value.foundationObject
        guard JSONSerialization.isValidJSONObject(object),
              let data = try? JSONSerialization.data(withJSONObject: object),
              let text = String(data: data, encoding: .utf8) else {
            return "<non-json>"
        }
        return text
    }

    private func logFrame(_ label: String, frame: Data) {
        let hex = frame.map { String(format: "%02x", $0) }.joined(separator: " ")
        hxDebugLog("[RealtimeWS] \(label) len=\(frame.count) hex=\(hex.prefix(200))")
    }
}
