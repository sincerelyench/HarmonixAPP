import Foundation
import OSLog

private final class RealtimeSessionDelegate: NSObject, URLSessionWebSocketDelegate, URLSessionTaskDelegate {
    var onHandshakeResponse: ((Int, [String: String]) -> Void)?
    var onSocketOpen: (() -> Void)?
    var onSocketFailed: ((String) -> Void)?
    var connectionLabel: String = "-"

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let httpResponse = task.response as? HTTPURLResponse {
            hxDebugLog("[RealtimeWS][\(connectionLabel)] HTTP \(httpResponse.statusCode)")
            for (key, value) in httpResponse.allHeaderFields {
                hxDebugLog("[RealtimeWS][\(connectionLabel)]   \(key): \(value)")
            }
            onHandshakeResponse?(httpResponse.statusCode, httpResponse.allHeaderFields as? [String: String] ?? [:])
            if !(200 ... 299).contains(httpResponse.statusCode) {
                onSocketFailed?("WebSocket 握手失败 HTTP \(httpResponse.statusCode)")
            }
        } else if let error {
            hxDebugLog("[RealtimeWS][\(connectionLabel)] task failed: \(error.localizedDescription)")
            onSocketFailed?(error.localizedDescription)
        }
    }

    func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask, didOpenWithProtocol protocol: String?) {
        hxDebugLog("[RealtimeWS][\(connectionLabel)] didOpen protocol=\(`protocol` ?? "-")")
        onSocketOpen?()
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
    private var socketOpened = false
    private var clientSeq = 1
    private var sessionEstablished = false

    private var socketOpenWaiter: CheckedContinuation<Void, Error>?
    private var connectionWaiter: CheckedContinuation<Void, Error>?
    private var sessionWaiter: CheckedContinuation<String?, Error>?

    // MARK: - Public

    nonisolated func events() -> AsyncThrowingStream<RealtimeEngineEvent, Error> {
        AsyncThrowingStream { continuation in
            Task { await self.setContinuation(continuation) }
        }
    }

    func start(
        bootstrap: VoiceBootstrapResponse,
        userID: Int,
        voiceTone: String?,
        memorySummary: String,
        systemRole: String? = nil,
        dialogContext: [[String: Any]]? = nil,
        endSmoothWindowMs: Int = 1200
    ) async throws {
        // Ensure a clean socket before every connect /「重新连接」attempt.
        await forceCloseSocket(reason: "restart")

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

        connectID = UUID().uuidString
        currentSessionID = bootstrap.sessionID
        clientSeq = 1
        sessionEstablished = false
        socketOpened = false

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
                let logID = headers["X-Tt-Logid"] ?? headers["x-tt-logid"] ?? "none"
                await self?.continuation?.yield(.debugTrace("[realtime] ws response status=\(statusCode) log_id=\(logID) connect_id=\(delegate.connectionLabel)"))
            }
        }
        delegate.onSocketOpen = { [weak self] in
            Task { await self?.markSocketOpened() }
        }
        delegate.onSocketFailed = { [weak self] message in
            Task { await self?.failHandshake(code: "PROVIDER_WS_FAILED", message: message) }
        }

        session = URLSession(configuration: .default, delegate: delegate, delegateQueue: nil)
        webSocket = session!.webSocketTask(with: request)
        webSocket!.resume()
        isOpen = true

        continuation?.yield(.debugTrace("[realtime] ws connecting url=\(endpoint) connect_id=\(connectID)"))

        Task { await receiveLoop() }

        do {
            try await waitForSocketOpen(timeoutSeconds: 12)
            try await sendStartConnection()
            continuation?.yield(.debugTrace("[realtime] StartConnection sent, waiting for ConnectionStarted"))
            try await waitForConnectionStarted(timeoutSeconds: 12)

            try await sendStartSession(
                bootstrap: bootstrap,
                userID: userID,
                voiceTone: voiceTone,
                memorySummary: memorySummary,
                systemRole: systemRole,
                dialogContext: dialogContext,
                endSmoothWindowMs: endSmoothWindowMs
            )
            continuation?.yield(.debugTrace("[realtime] StartSession sent voice_tone=\(voiceTone ?? "default") end_smooth_ms=\(endSmoothWindowMs)"))

            let dialogID = try await waitForSessionStarted(timeoutSeconds: 20)
            continuation?.yield(.debugTrace("[realtime] handshake complete dialog_id=\(dialogID ?? "none")"))
        } catch {
            await forceCloseSocket(reason: "handshake_failed")
            throw error
        }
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

    /// Force end of current user utterance (Doubao EndASR / event 400) so the
    /// dialog model can generate the next coaching turn without waiting for VAD silence.
    func sendEndASR() async {
        if !isOpen {
            continuation?.yield(.debugTrace("[realtime] end_asr skipped: isOpen=false"))
            return
        }
        if !sessionEstablished {
            continuation?.yield(.debugTrace("[realtime] end_asr skipped: sessionEstablished=false"))
            return
        }
        let payload = Data("{}".utf8)
        let frame = RealtimeWireProtocol.encodeJsonPush(
            sessionID: currentSessionID,
            jsonPayload: payload,
            event: 400
        )
        do {
            try await webSocket?.send(.data(frame))
            continuation?.yield(.debugTrace("[realtime] end_asr sent"))
        } catch {
            continuation?.yield(.debugTrace("[realtime] end_asr error: \(error.localizedDescription)"))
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

        failPendingWaiters(
            VoiceControlPlaneError(code: "PROVIDER_DISCONNECTED", message: "语音连接已断开")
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

        await forceCloseSocket(reason: "disconnect")

        continuation?.yield(.debugTrace("[realtime] disconnect finished connect_id=\(activeConnectID) session_id=\(activeSessionID)"))
        continuation?.finish()
        continuation = nil
    }

    // MARK: - Private: Lifecycle

    private func setContinuation(_ c: AsyncThrowingStream<RealtimeEngineEvent, Error>.Continuation) {
        continuation = c
    }

    private func markSocketOpened() {
        socketOpened = true
        socketOpenWaiter?.resume(returning: ())
        socketOpenWaiter = nil
    }

    private func failHandshake(code: String, message: String) {
        let error = VoiceControlPlaneError(code: code, message: message)
        failPendingWaiters(error)
    }

    private func failPendingWaiters(_ error: Error) {
        socketOpenWaiter?.resume(throwing: error)
        socketOpenWaiter = nil
        connectionWaiter?.resume(throwing: error)
        connectionWaiter = nil
        sessionWaiter?.resume(throwing: error)
        sessionWaiter = nil
    }

    private func forceCloseSocket(reason: String) async {
        continuation?.yield(.debugTrace("[realtime] forceClose reason=\(reason)"))
        isOpen = false
        socketOpened = false
        sessionEstablished = false
        connectID = ""
        currentSessionID = ""
        clientSeq = 1
        failPendingWaiters(
            VoiceControlPlaneError(code: "PROVIDER_DISCONNECTED", message: "语音连接已关闭")
        )
        webSocket?.cancel(with: .goingAway, reason: nil)
        webSocket = nil
        session?.invalidateAndCancel()
        session = nil
    }

    private func waitForSocketOpen(timeoutSeconds: Double) async throws {
        if socketOpened { return }
        try await withTimeout(seconds: timeoutSeconds, code: "PROVIDER_CONNECT_TIMEOUT", message: "语音 WebSocket 打开超时") {
            try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
                if self.socketOpened {
                    cont.resume(returning: ())
                } else {
                    self.socketOpenWaiter = cont
                }
            }
        }
    }

    private func waitForConnectionStarted(timeoutSeconds: Double) async throws {
        try await withTimeout(seconds: timeoutSeconds, code: "PROVIDER_CONNECT_TIMEOUT", message: "语音连接确认超时") {
            try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
                self.connectionWaiter = cont
            }
        }
    }

    private func waitForSessionStarted(timeoutSeconds: Double) async throws -> String? {
        try await withTimeout(seconds: timeoutSeconds, code: "PROVIDER_CONNECT_TIMEOUT", message: "语音会话启动超时") {
            try await withCheckedThrowingContinuation { (cont: CheckedContinuation<String?, Error>) in
                self.sessionWaiter = cont
            }
        }
    }

    private func withTimeout<T>(
        seconds: Double,
        code: String,
        message: String,
        operation: @escaping () async throws -> T
    ) async throws -> T {
        do {
            return try await withThrowingTaskGroup(of: T.self) { group in
                group.addTask {
                    try await operation()
                }
                group.addTask {
                    try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
                    throw VoiceControlPlaneError(code: code, message: message)
                }
                guard let value = try await group.next() else {
                    throw VoiceControlPlaneError(code: code, message: message)
                }
                group.cancelAll()
                return value
            }
        } catch {
            // Resume any still-pending handshake waiter so CheckedContinuation is not abandoned.
            failPendingWaiters(error)
            throw error
        }
    }

    private func sendStartConnection() async throws {
        let payload = try JSONSerialization.data(withJSONObject: [:])
        hxDebugLog("[RealtimeWS] StartConnection connect_id=\(connectID) len=\(connectID.utf8.count)")
        // Match official example: event-only frame, no sequence, no connect_id field.
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 0,
            event: 1,
            connectID: nil,
            sessionID: nil,
            jsonPayload: payload
        )
        logFrame("StartConnection", frame: frame)
        guard let webSocket else {
            throw VoiceControlPlaneError(code: "PROVIDER_WS_FAILED", message: "WebSocket 未就绪")
        }
        try await webSocket.send(.data(frame))
    }

    private func sendStartSession(
        bootstrap: VoiceBootstrapResponse,
        userID: Int,
        voiceTone: String?,
        memorySummary: String,
        systemRole: String?,
        dialogContext: [[String: Any]]?,
        endSmoothWindowMs: Int
    ) async throws {
        let speaker = voiceTone ?? "zh_female_vv_jupiter_bigtts"
        let finalSystemRole: String
        if let systemRole, !systemRole.isEmpty {
            finalSystemRole = systemRole
        } else {
            finalSystemRole = "你是合拍实验室的AI陪伴助手，名叫小合。你的对话风格：温暖、简洁、鼓励性。\(memorySummary)"
        }
        let smoothMs = max(400, min(endSmoothWindowMs, 3000))

        var payload = buildStartSessionPayload(
            bootstrap: bootstrap,
            userID: userID,
            speaker: speaker,
            systemRole: finalSystemRole,
            dialogContext: dialogContext,
            endSmoothWindowMs: smoothMs
        )

        // Ensure required dialog fields for coaching modes.
        var dialog = payload["dialog"] as? [String: Any] ?? [:]
        dialog["bot_name"] = dialog["bot_name"] as? String ?? "合拍语音助手"
        dialog["system_role"] = finalSystemRole
        if dialog["speaking_style"] == nil {
            dialog["speaking_style"] = "温暖、简洁、鼓励性的对话风格"
        }
        var dialogExtra = dialog["extra"] as? [String: Any] ?? [:]
        if dialogExtra["model"] == nil {
            dialogExtra["model"] = "1.2.1.1"
        }
        if dialogExtra["input_mod"] == nil {
            dialogExtra["input_mod"] = "default"
        }
        dialog["extra"] = dialogExtra
        if let ctx = dialogContext, !ctx.isEmpty {
            dialog["dialog_context"] = ctx
        }
        payload["dialog"] = dialog

        var asr = payload["asr"] as? [String: Any] ?? [:]
        var asrExtra = asr["extra"] as? [String: Any] ?? [:]
        asrExtra["end_smooth_window_ms"] = smoothMs
        asrExtra["enable_custom_vad"] = true
        asr["extra"] = asrExtra
        if asr["audio_info"] == nil {
            asr["audio_info"] = [
                "format": "pcm",
                "sample_rate": 16000,
                "channel": 1,
            ]
        }
        payload["asr"] = asr

        var tts = payload["tts"] as? [String: Any] ?? [:]
        tts["speaker"] = speaker
        // Always force pcm_s16le @ 24kHz. Doubao `"pcm"` is float32 (and unset
        // defaults to OGG Opus) — both sound like static when the player expects Int16.
        var audioConfig = tts["audio_config"] as? [String: Any] ?? [:]
        audioConfig["format"] = "pcm_s16le"
        audioConfig["sample_rate"] = 24000
        audioConfig["channel"] = 1
        tts["audio_config"] = audioConfig
        payload["tts"] = tts

        var client = payload["client"] as? [String: Any] ?? [:]
        client["uid"] = String(userID)
        payload["client"] = client

        let payloadData = try JSONSerialization.data(withJSONObject: payload)
        continuation?.yield(.debugTrace("[realtime] StartSession payload=\(String(decoding: payloadData, as: UTF8.self))"))
        hxDebugLog("[RealtimeWS] StartSession json_len=\(payloadData.count) session_id=\(currentSessionID)")
        // Official StartSession example also uses event-only flags (no sequence).
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 0,
            event: 100,
            connectID: nil,
            sessionID: currentSessionID,
            jsonPayload: payloadData
        )
        logFrame("StartSession", frame: frame)
        guard let webSocket else {
            throw VoiceControlPlaneError(code: "PROVIDER_WS_FAILED", message: "WebSocket 未就绪")
        }
        try await webSocket.send(.data(frame))
    }

    private func buildStartSessionPayload(
        bootstrap: VoiceBootstrapResponse,
        userID: Int,
        speaker: String,
        systemRole: String,
        dialogContext: [[String: Any]]?,
        endSmoothWindowMs: Int
    ) -> [String: Any] {
        if let enginePayload = bootstrap.providerSession.startEnginePayload?.foundationObject as? [String: Any] {
            return enginePayload
        }

        var dialogPayload: [String: Any] = [
            "bot_name": "合拍语音助手",
            "system_role": systemRole,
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

        return [
            "dialog": dialogPayload,
            "asr": [
                "audio_info": [
                    "format": "pcm",
                    "sample_rate": 16000,
                    "channel": 1,
                ],
                "extra": [
                    "end_smooth_window_ms": endSmoothWindowMs,
                    "enable_custom_vad": true,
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
    }

    private func sendFinishSession() async throws {
        guard isOpen else { return }
        let payload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 0,
            event: 102,
            connectID: nil,
            sessionID: currentSessionID,
            jsonPayload: payload
        )
        try await webSocket?.send(.data(frame))
    }

    private func sendFinishConnection() async throws {
        guard isOpen else { return }
        let payload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 0,
            event: 2,
            connectID: nil,
            sessionID: nil,
            jsonPayload: payload
        )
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
                failHandshake(code: "PROVIDER_WS_FAILED", message: "WebSocket 接收错误")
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
                let msg = packet.errorMessage ?? "unknown"
                failHandshake(code: "PROVIDER_PROTOCOL_ERROR", message: msg)
                continuation?.yield(.error(code: packet.errorCode ?? 0, message: msg))
            }
            return
        }

        switch event {
        case 50:
            continuation?.yield(.connectionStarted)
            continuation?.yield(.debugTrace("[realtime] ConnectionStarted"))
            connectionWaiter?.resume(returning: ())
            connectionWaiter = nil

        case 51:
            let msg = parseError(packet.payload) ?? "连接失败"
            continuation?.yield(.connectionFailed(error: msg))
            continuation?.yield(.debugTrace("[realtime] ConnectionFailed msg=\(msg)"))
            let error = VoiceControlPlaneError(code: "PROVIDER_CONNECTION_FAILED", message: msg)
            connectionWaiter?.resume(throwing: error)
            connectionWaiter = nil
            sessionWaiter?.resume(throwing: error)
            sessionWaiter = nil

        case 52:
            continuation?.yield(.connectionFinished)

        case 150:
            let dialogID = parseDialogID(packet.payload)
            sessionEstablished = true
            continuation?.yield(.sessionStarted(dialogID: dialogID))
            continuation?.yield(.debugTrace("[realtime] SessionStarted dialog_id=\(dialogID ?? "none")"))
            sessionWaiter?.resume(returning: dialogID)
            sessionWaiter = nil

        case 152:
            sessionEstablished = false
            continuation?.yield(.sessionFinished)

        case 153:
            let msg = parseError(packet.payload) ?? "会话失败"
            continuation?.yield(.sessionFailed(error: msg))
            let error = VoiceControlPlaneError(code: "PROVIDER_SESSION_FAILED", message: msg)
            sessionWaiter?.resume(throwing: error)
            sessionWaiter = nil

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
            failHandshake(code: "PROVIDER_RUNTIME_ERROR", message: msg)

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
