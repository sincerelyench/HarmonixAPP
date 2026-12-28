import Foundation
import Security
import AVFoundation
import os

enum SpeechServiceError: LocalizedError {
    case recorderSetupFailed(reason: String)
    case recordingStartFailed(reason: String)
    case missingRecordingFile
    case emptyRecordingFile
    case emptyTranscription

    var errorDescription: String? {
        switch self {
        case let .recorderSetupFailed(reason):
            return "录音准备失败，请重试（\(reason)）"
        case let .recordingStartFailed(reason):
            return "录音没有成功开始，请检查麦克风后重试（\(reason)）"
        case .missingRecordingFile:
            return "没有录到可用音频，请重新录一次"
        case .emptyRecordingFile:
            return "录到的音频为空，请重新录一次"
        case .emptyTranscription:
            return "没有识别到清晰语音，请重试或改用文字输入"
        }
    }
}

final class KeychainStore {
    static let shared = KeychainStore()
    private let service = "com.harmonix.ios"

    @discardableResult
    func set(_ value: String, for key: String) -> Bool {
        let data = Data(value.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
        ]
        SecItemDelete(query as CFDictionary)
        var insert = query
        insert[kSecValueData as String] = data
        let status = SecItemAdd(insert as CFDictionary, nil)
        if status == errSecSuccess {
            return true
        }
        // Simulator/keychain races: retry once after delete.
        SecItemDelete(query as CFDictionary)
        return SecItemAdd(insert as CFDictionary, nil) == errSecSuccess
    }

    func get(_ key: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        guard status == errSecSuccess,
              let data = item as? Data,
              let value = String(data: data, encoding: .utf8) else {
            return nil
        }
        return value
    }

    func remove(_ key: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
        ]
        SecItemDelete(query as CFDictionary)
    }
}

struct AnyEncodable: Encodable {
    private let encodeFunc: (Encoder) throws -> Void

    init<T: Encodable>(_ wrapped: T) {
        encodeFunc = wrapped.encode
    }

    func encode(to encoder: Encoder) throws {
        try encodeFunc(encoder)
    }
}

final class APIClient {
    private let baseURL: URL
    private let session: URLSession
    private let logger = Logger(subsystem: "com.harmonix.ios", category: "APIClient")
    var tokenProvider: () -> String?

    init(
        baseURL: URL = BuildConfig.apiBaseURL,
        session: URLSession = .shared,
        tokenProvider: @escaping () -> String? = { nil }
    ) {
        self.baseURL = baseURL
        self.session = session
        self.tokenProvider = tokenProvider
    }

    func makeRequest(
        path: String,
        method: String,
        body: (any Encodable)? = nil,
        requiresAuth: Bool = true,
        queryItems: [URLQueryItem] = [],
        timeoutInterval: TimeInterval = 60
    ) throws -> URLRequest {
        let endpoint = path.hasPrefix("/") ? String(path.dropFirst()) : path
        let fullURL = baseURL.appendingPathComponent(endpoint)
        var components = URLComponents(url: fullURL, resolvingAgainstBaseURL: false)
        if !queryItems.isEmpty {
            components?.queryItems = queryItems
        }
        guard let url = components?.url else {
            throw APIError.invalidResponse
        }

        var request = URLRequest(url: url, timeoutInterval: timeoutInterval)
        request.httpMethod = method
        if body != nil {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }

        if requiresAuth {
            guard let token = tokenProvider(), !token.isEmpty else {
                throw APIError.unauthorized
            }
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        if let body {
            request.httpBody = try JSONEncoder().encode(AnyEncodable(body))
        }
        return request
    }

    func uploadFile<T: Decodable>(
        path: String,
        fileURL: URL,
        fieldName: String = "file",
        mimeType: String = "audio/m4a",
        fileName: String = "audio.m4a"
    ) async throws -> T {
        let endpoint = path.hasPrefix("/") ? String(path.dropFirst()) : path
        let url = baseURL.appendingPathComponent(endpoint)
        var request = URLRequest(url: url)
        request.httpMethod = "POST"

        guard let token = tokenProvider(), !token.isEmpty else {
            throw APIError.unauthorized
        }
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")

        let boundary = "Boundary-\(UUID().uuidString)"
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")

        let fileData = try Data(contentsOf: fileURL)
        var body = Data()
        body.append("--\(boundary)\r\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\"\(fieldName)\"; filename=\"\(fileName)\"\r\n".data(using: .utf8)!)
        body.append("Content-Type: \(mimeType)\r\n\r\n".data(using: .utf8)!)
        body.append(fileData)
        body.append("\r\n--\(boundary)--\r\n".data(using: .utf8)!)
        request.httpBody = body

        return try await send(request)
    }

    func uploadData<T: Decodable>(
        path: String,
        data: Data,
        fieldName: String = "file",
        mimeType: String,
        fileName: String
    ) async throws -> T {
        let endpoint = path.hasPrefix("/") ? String(path.dropFirst()) : path
        let url = baseURL.appendingPathComponent(endpoint)
        var request = URLRequest(url: url)
        request.httpMethod = "POST"

        guard let token = tokenProvider(), !token.isEmpty else {
            throw APIError.unauthorized
        }
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")

        let boundary = "Boundary-\(UUID().uuidString)"
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")

        var body = Data()
        body.append("--\(boundary)\r\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\"\(fieldName)\"; filename=\"\(fileName)\"\r\n".data(using: .utf8)!)
        body.append("Content-Type: \(mimeType)\r\n\r\n".data(using: .utf8)!)
        body.append(data)
        body.append("\r\n--\(boundary)--\r\n".data(using: .utf8)!)
        request.httpBody = body

        return try await send(request)
    }

    func send<T: Decodable>(_ request: URLRequest) async throws -> T {
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw APIError.classify(error)
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }
        if http.statusCode == 401 {
            throw APIError.unauthorized
        }
        guard (200 ... 299).contains(http.statusCode) else {
            let message = String(data: data, encoding: .utf8) ?? ""
            throw APIError.httpStatus(http.statusCode, message)
        }
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw APIError.decodingFailed
        }
    }

    /// Sends a request that returns no decodable body (e.g. 204 No Content).
    func sendNoContent(_ request: URLRequest) async throws {
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw APIError.classify(error)
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }
        if http.statusCode == 401 {
            throw APIError.unauthorized
        }
        guard (200 ... 299).contains(http.statusCode) else {
            let message = String(data: data, encoding: .utf8) ?? ""
            throw APIError.httpStatus(http.statusCode, message)
        }
    }

    func streamTokens(_ request: URLRequest) -> AsyncThrowingStream<String, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    let (bytes, response) = try await session.bytes(for: request)
                    guard let http = response as? HTTPURLResponse else {
                        throw APIError.invalidResponse
                    }
                    if http.statusCode == 401 {
                        throw APIError.unauthorized
                    }
                    guard (200 ... 299).contains(http.statusCode) else {
                        throw APIError.httpStatus(http.statusCode, "")
                    }
                    for try await line in bytes.lines {
                        if line.hasPrefix("data:") {
                            let payload = line.dropFirst(5).trimmingCharacters(in: .whitespaces)
                            if payload.isEmpty { continue }
                            if payload == "[DONE]" {
                                continuation.finish()
                                return
                            }
                            continuation.yield(payload)
                        } else if line.hasPrefix("event:") {
                            let event = line.dropFirst(6).trimmingCharacters(in: .whitespaces)
                            if event == "done" || event == "error" {
                                continuation.finish()
                                return
                            }
                        }
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    func stream(_ request: URLRequest) -> AsyncThrowingStream<StreamEnvelope, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    let path = request.url?.path(percentEncoded: false) ?? "unknown"
                    let (bytes, response) = try await session.bytes(for: request)
                    guard let http = response as? HTTPURLResponse else {
                        throw APIError.invalidResponse
                    }
                    if http.statusCode == 401 {
                        throw APIError.unauthorized
                    }
                    guard (200 ... 299).contains(http.statusCode) else {
                        throw APIError.httpStatus(http.statusCode, "")
                    }
                    logger.debug("stream opened path=\(path, privacy: .public) status=\(http.statusCode)")

                    var eventCount = 0
                    for try await line in bytes.lines {
                        if line.isEmpty {
                            continue
                        }
                        if line.hasPrefix("data:") {
                            let payload = line.dropFirst(5).trimmingCharacters(in: .whitespaces)
                            if payload.isEmpty { continue }
                            guard let data = payload.data(using: .utf8) else { continue }
                            if let event = try? JSONDecoder().decode(StreamEnvelope.self, from: data) {
                                eventCount += 1
                                if eventCount == 1 || event.type == "meta" || event.type == "error" || event.type == "done" {
                                    logger.debug(
                                        "stream event path=\(path, privacy: .public) count=\(eventCount) type=\(event.type, privacy: .public) text_len=\((event.text ?? "").count)"
                                    )
                                }
                                continuation.yield(event)
                            } else {
                                logger.error(
                                    "stream decode failed path=\(path, privacy: .public) payload_len=\(payload.count)"
                                )
                            }
                        }
                    }
                    logger.debug("stream finished path=\(path, privacy: .public) events=\(eventCount)")
                    continuation.finish()
                } catch {
                    let path = request.url?.path(percentEncoded: false) ?? "unknown"
                    logger.error("stream failed path=\(path, privacy: .public) error=\(error.localizedDescription, privacy: .public)")
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}

@MainActor
final class SpeechService: NSObject {
    private let logger = Logger(subsystem: "com.harmonix.ios", category: "SpeechService")
    private let api: APIClient
    private var recorder: AVAudioRecorder?
    private(set) var isRecording = false
    private var currentFileURL: URL?

    init(api: APIClient) {
        self.api = api
    }

    func requestPermission() async -> Bool {
        await withCheckedContinuation { continuation in
            if #available(iOS 17.0, *) {
                AVAudioApplication.requestRecordPermission { granted in
                    continuation.resume(returning: granted)
                }
            } else {
                AVAudioSession.sharedInstance().requestRecordPermission { granted in
                    continuation.resume(returning: granted)
                }
            }
        }
    }

    func startRecording() throws {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothHFP])
        try session.setActive(true)

        let fileURL = FileManager.default.temporaryDirectory
            .appendingPathComponent("harmonix-\(UUID().uuidString)")
            .appendingPathExtension("m4a")

        let preferredSettings: [String: Any] = [
            AVFormatIDKey: kAudioFormatMPEG4AAC,
            AVSampleRateKey: 16000,
            AVNumberOfChannelsKey: 1,
            AVEncoderBitRateKey: 64000,
            AVEncoderAudioQualityKey: AVAudioQuality.medium.rawValue,
        ]
        let fallbackSampleRate = session.sampleRate > 0 ? session.sampleRate : 44100
        let fallbackSettings: [String: Any] = [
            AVFormatIDKey: kAudioFormatMPEG4AAC,
            AVSampleRateKey: fallbackSampleRate,
            AVNumberOfChannelsKey: 1,
            AVEncoderBitRateKey: 96000,
            AVEncoderAudioQualityKey: AVAudioQuality.high.rawValue,
        ]

        logger.debug("startRecording begin sampleRate=\(session.sampleRate, format: .fixed(precision: 0))")

        guard let prepared = prepareRecorder(
            fileURL: fileURL,
            settingsCandidates: [preferredSettings, fallbackSettings]
        ) else {
            recorder = nil
            currentFileURL = nil
            throw SpeechServiceError.recorderSetupFailed(reason: "prepare_to_record_failed")
        }
        let preparedRecorder = prepared.recorder
        logger.debug("startRecording using settings=\(prepared.summary, privacy: .public)")
        recorder = preparedRecorder

        guard preparedRecorder.record() == true else {
            recorder = nil
            currentFileURL = nil
            try? FileManager.default.removeItem(at: fileURL)
            throw SpeechServiceError.recordingStartFailed(reason: "record_returned_false")
        }
        currentFileURL = fileURL
        isRecording = true
    }

    private func prepareRecorder(fileURL: URL, settingsCandidates: [[String: Any]]) -> (recorder: AVAudioRecorder, summary: String)? {
        var failureSummaries: [String] = []
        for settings in settingsCandidates {
            do {
                let candidate = try AVAudioRecorder(url: fileURL, settings: settings)
                candidate.isMeteringEnabled = true
                if candidate.prepareToRecord() {
                    return (candidate, summarizeRecorderSettings(settings))
                }
                failureSummaries.append("prepare=false@\(summarizeRecorderSettings(settings))")
                candidate.stop()
            } catch let error as NSError {
                failureSummaries.append("\(error.domain)(\(error.code))@\(summarizeRecorderSettings(settings))")
                continue
            }
        }
        if !failureSummaries.isEmpty {
            logger.error("prepareRecorder failed reasons=\(failureSummaries.joined(separator: " | "), privacy: .public)")
        }
        return nil
    }

    private func summarizeRecorderSettings(_ settings: [String: Any]) -> String {
        let format = settings[AVFormatIDKey] ?? "?"
        let sampleRate = settings[AVSampleRateKey] ?? "?"
        let channels = settings[AVNumberOfChannelsKey] ?? "?"
        let bitrate = settings[AVEncoderBitRateKey] ?? "?"
        return "fmt=\(format),sr=\(sampleRate),ch=\(channels),br=\(bitrate)"
    }

    func currentAveragePower() -> Float {
        guard let recorder else { return -160 }
        recorder.updateMeters()
        return recorder.averagePower(forChannel: 0)
    }

    func stopAndTranscribe() async throws -> String {
        let (fileURL, _) = try stopRecordingFile()
        guard let fileURL else {
            throw SpeechServiceError.missingRecordingFile
        }
        let attributes = try FileManager.default.attributesOfItem(atPath: fileURL.path)
        let fileSize = (attributes[.size] as? NSNumber)?.intValue ?? 0
        guard fileSize > 0 else {
            try? FileManager.default.removeItem(at: fileURL)
            throw SpeechServiceError.emptyRecordingFile
        }

        let response: SpeechToTextResponse = try await api.uploadFile(
            path: "ai/speech-to-text",
            fileURL: fileURL,
            fieldName: "file",
            mimeType: "audio/m4a",
            fileName: "speech.m4a"
        )

        try? FileManager.default.removeItem(at: fileURL)
        let text = response.text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else {
            throw SpeechServiceError.emptyTranscription
        }
        return text
    }

    func stopRecordingData() throws -> (data: Data, fileExtension: String) {
        let (fileURL, fileExtension) = try stopRecordingFile()
        guard let fileURL else { return (Data(), "m4a") }
        let data = try Data(contentsOf: fileURL)
        try? FileManager.default.removeItem(at: fileURL)
        return (data, fileExtension)
    }

    func cancelRecording() {
        recorder?.stop()
        isRecording = false
        if let fileURL = currentFileURL {
            try? FileManager.default.removeItem(at: fileURL)
        }
        currentFileURL = nil
    }

    private func stopRecordingFile() throws -> (URL?, String) {
        recorder?.stop()
        recorder = nil
        isRecording = false
        guard let fileURL = currentFileURL else {
            return (nil, "m4a")
        }
        currentFileURL = nil
        let ext = fileURL.pathExtension.isEmpty ? "m4a" : fileURL.pathExtension
        return (fileURL, ext)
    }
}

final class AuthService {
    private let api: APIClient
    private let keychain = KeychainStore.shared
    private let tokenKey = "access_token"
    private let userIDKey = "current_user_id"

    init(api: APIClient) {
        self.api = api
    }

    /// Dev login with a stable openid (reused across launches). Demo personas
    /// 101–115 were removed (HX-19); do not default to those ids.
    func loginDev(code: String? = nil) async throws -> WxLoginResponse {
        let resolved = code
            ?? UserDefaults.standard.string(forKey: Self.demoOpenIDKey)
            ?? {
                let generated = "ios_\(UUID().uuidString)"
                UserDefaults.standard.set(generated, forKey: Self.demoOpenIDKey)
                return generated
            }()
        let req = try api.makeRequest(
            path: "auth/wx_login",
            method: "POST",
            body: WxLoginRequest(code: resolved),
            requiresAuth: false
        )
        let resp: WxLoginResponse = try await api.send(req)
        UserDefaults.standard.set(resolved, forKey: Self.demoOpenIDKey)
        let tokenSaved = keychain.set(resp.accessToken, for: tokenKey)
        let userSaved = keychain.set(String(resp.userId), for: userIDKey)
        guard tokenSaved, userSaved, getToken() == resp.accessToken else {
            clear()
            throw APIError.unauthorized
        }
        return resp
    }

    static let demoOpenIDKey = "harmonix_demo_openid"

    func getToken() -> String? {
        keychain.get(tokenKey)
    }

    func getUserID() -> Int? {
        guard let raw = keychain.get(userIDKey) else { return nil }
        return Int(raw)
    }

    func clear() {
        keychain.remove(tokenKey)
        keychain.remove(userIDKey)
    }
}

final class UserService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func patchMe(_ patch: UserProfilePatch) async throws -> UserProfileResponse {
        let req = try api.makeRequest(path: "user/me", method: "PATCH", body: patch)
        return try await api.send(req)
    }

    func me() async throws -> UserProfileResponse {
        let req = try api.makeRequest(path: "user/me", method: "GET")
        return try await api.send(req)
    }

    func uploadAvatar(data: Data, mimeType: String, fileName: String) async throws -> AvatarUploadResponse {
        try await api.uploadData(
            path: "user/avatar",
            data: data,
            mimeType: mimeType,
            fileName: fileName
        )
    }

    func relationshipProfile() async throws -> RelationshipProfileResponse {
        let req = try api.makeRequest(path: "user/relationship-profile", method: "GET")
        return try await api.send(req)
    }

    func patchRelationshipProfile(_ patch: RelationshipProfilePatch) async throws -> RelationshipProfileResponse {
        let req = try api.makeRequest(path: "user/relationship-profile", method: "PATCH", body: patch)
        return try await api.send(req)
    }

    func settings() async throws -> UserSettingsResponse {
        let req = try api.makeRequest(path: "user/settings", method: "GET")
        return try await api.send(req)
    }

    func patchSettings(_ patch: UserSettingsPatch) async throws -> UserSettingsResponse {
        let req = try api.makeRequest(path: "user/settings", method: "PATCH", body: patch)
        return try await api.send(req)
    }

    func deleteAccount() async throws {
        let req = try api.makeRequest(path: "user/me", method: "DELETE")
        try await api.sendNoContent(req)
    }

    /// C2: recent AI-detected cognitive updates (trait-refresh candidates).
    func traitRefreshCandidates(status: String? = nil, limit: Int = 20) async throws -> TraitRefreshCandidateListResponse {
        var queryItems = [URLQueryItem(name: "limit", value: "\(limit)")]
        if let status, !status.isEmpty {
            queryItems.append(URLQueryItem(name: "status", value: status))
        }
        let req = try api.makeRequest(path: "user/trait-refresh-candidates", method: "GET", queryItems: queryItems)
        return try await api.send(req)
    }

    /// Confirm an AI-detected cognitive update (moves candidate to `confirmed`).
    func confirmTraitRefresh(candidateID: Int) async throws -> TraitRefreshActionResponse {
        let req = try api.makeRequest(path: "user/trait-refresh-candidates/\(candidateID)/confirm", method: "POST")
        return try await api.send(req)
    }

    /// Reject an AI-detected cognitive update.
    func rejectTraitRefresh(candidateID: Int) async throws -> TraitRefreshActionResponse {
        let req = try api.makeRequest(path: "user/trait-refresh-candidates/\(candidateID)/reject", method: "POST")
        return try await api.send(req)
    }

    /// Apply a previously confirmed cognitive update into the user's profile.
    func applyTraitRefresh(candidateID: Int) async throws -> TraitRefreshActionResponse {
        let req = try api.makeRequest(path: "user/trait-refresh-candidates/\(candidateID)/apply", method: "POST")
        return try await api.send(req)
    }

    /// Phone data portrait: consent-gated device summary + generated portrait.
    func deviceProfile() async throws -> DeviceProfileGetResponse {
        let req = try api.makeRequest(path: "user/device-profile", method: "GET")
        return try await api.send(req)
    }

    func putDeviceProfile(_ payload: DeviceProfilePutRequest) async throws -> DeviceProfileResponse {
        let req = try api.makeRequest(path: "user/device-profile", method: "PUT", body: payload)
        return try await api.send(req)
    }

    func deleteDeviceProfile() async throws {
        let req = try api.makeRequest(path: "user/device-profile", method: "DELETE")
        try await api.sendNoContent(req)
    }

    /// List the user's own extracted memories (relationship / user / private layers).
    func memories(userID: Int, layer: String? = nil, memoryType: String? = nil) async throws -> MemoryListResponse {
        var queryItems: [URLQueryItem] = []
        if let layer, !layer.isEmpty { queryItems.append(URLQueryItem(name: "layer", value: layer)) }
        if let memoryType, !memoryType.isEmpty { queryItems.append(URLQueryItem(name: "memory_type", value: memoryType)) }
        let req = try api.makeRequest(path: "memory/\(userID)", method: "GET", queryItems: queryItems)
        return try await api.send(req)
    }

    /// Soft-delete one of the user's own memory records.
    func deleteMemory(userID: Int, memoryID: Int) async throws {
        let req = try api.makeRequest(path: "memory/\(userID)/\(memoryID)", method: "DELETE")
        try await api.sendNoContent(req)
    }
}

final class OnboardService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func getSession() async throws -> OnboardSessionResponse {
        let req = try api.makeRequest(path: "user/onboard-session", method: "GET")
        return try await api.send(req)
    }

    func streamChat(message: String, sessionID: String?) throws -> AsyncThrowingStream<StreamEvent, Error> {
        let body = OnboardChatRequest(message: message, sessionId: sessionID)
        let req = try api.makeRequest(path: "user/onboard-chat", method: "POST", body: body)
        return mapStream(api.stream(req))
    }

    func extract(sessionID: String?) async throws -> UserOnboardResponse {
        // Trait extraction can take 40–90s; keep above nginx/proxy read timeout.
        let req = try api.makeRequest(
            path: "user/onboard",
            method: "POST",
            body: UserOnboardRequest(chatHistory: "（使用对话记录提炼）", sessionId: sessionID),
            timeoutInterval: 120
        )
        return try await api.send(req)
    }

    private func mapStream(_ source: AsyncThrowingStream<StreamEnvelope, Error>) -> AsyncThrowingStream<StreamEvent, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    for try await envelope in source {
                        switch envelope.type {
                        case "delta":
                            continuation.yield(.delta(envelope.text ?? ""))
                        case "meta":
                            continuation.yield(.meta(
                                StreamMeta(
                                    coveredTopics: envelope.coveredTopics,
                                    insights: envelope.insights,
                                    canExtract: envelope.canExtract,
                                    phase: envelope.phase,
                                    messageCount: envelope.messageCount,
                                    sessionId: envelope.sessionId
                                )
                            ))
                        case "done":
                            continuation.yield(.done)
                        case "error":
                            continuation.yield(.error(envelope.message ?? "助手暂时不可用"))
                        default:
                            break
                        }
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}

final class CompanionService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func streamChat(message: String, sessionID: String?, matchID: Int? = nil) throws -> AsyncThrowingStream<StreamEvent, Error> {
        let req = try api.makeRequest(
            path: "companion/chat",
            method: "POST",
            body: CompanionChatRequest(message: message, sessionId: sessionID, matchId: matchID)
        )
        return mapStream(api.stream(req))
    }

    func streamCoaching(matchID: Int, prompt: String) throws -> AsyncThrowingStream<String, Error> {
        let req = try api.makeRequest(
            path: "chat/stream",
            method: "POST",
            body: ChatCoachingRequest(matchId: matchID, prompt: prompt)
        )
        return api.streamTokens(req)
    }

    private func mapStream(_ source: AsyncThrowingStream<StreamEnvelope, Error>) -> AsyncThrowingStream<StreamEvent, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    for try await envelope in source {
                        switch envelope.type {
                        case "delta":
                            continuation.yield(.delta(envelope.text ?? ""))
                        case "meta":
                            continuation.yield(.meta(
                                StreamMeta(
                                    coveredTopics: envelope.coveredTopics,
                                    insights: envelope.insights,
                                    canExtract: envelope.canExtract,
                                    phase: envelope.phase,
                                    messageCount: envelope.messageCount,
                                    sessionId: envelope.sessionId
                                )
                            ))
                        case "done":
                            continuation.yield(.done)
                        case "error":
                            continuation.yield(.error(envelope.message ?? "助手暂时不可用"))
                        default:
                            break
                        }
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}

final class IdealGirlfriendService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func getProfile() async throws -> IdealGirlfriendProfileResponse {
        let req = try api.makeRequest(path: "ideal-girlfriend/profile", method: "GET")
        return try await api.send(req)
    }

    func putProfile(
        description: String,
        personalityTags: [String],
        personalityText: String,
        photoURL: String?,
        applyPortrait: Bool = false
    ) async throws -> IdealGirlfriendProfileResponse {
        let req = try api.makeRequest(
            path: "ideal-girlfriend/profile",
            method: "PUT",
            body: IdealGirlfriendProfilePut(
                description: description,
                personalityTags: personalityTags,
                personalityText: personalityText,
                photoUrl: photoURL,
                applyPortrait: applyPortrait
            )
        )
        return try await api.send(req)
    }

    func uploadPhoto(data: Data, mimeType: String, fileName: String) async throws -> IdealGirlfriendPhotoUploadResponse {
        try await api.uploadData(
            path: "ideal-girlfriend/photo",
            data: data,
            mimeType: mimeType,
            fileName: fileName
        )
    }

    func deletePhoto() async throws -> IdealGirlfriendProfileResponse {
        let req = try api.makeRequest(path: "ideal-girlfriend/photo", method: "DELETE")
        return try await api.send(req)
    }

    func getSession(sessionID: String? = nil) async throws -> IdealGirlfriendSessionResponse {
        var queryItems: [URLQueryItem] = []
        if let sessionID, !sessionID.isEmpty {
            queryItems.append(URLQueryItem(name: "session_id", value: sessionID))
        }
        let req = try api.makeRequest(
            path: "ideal-girlfriend/session",
            method: "GET",
            queryItems: queryItems
        )
        return try await api.send(req)
    }

    func streamChat(message: String, sessionID: String?) throws -> AsyncThrowingStream<StreamEvent, Error> {
        let req = try api.makeRequest(
            path: "ideal-girlfriend/chat",
            method: "POST",
            body: IdealGirlfriendChatRequest(message: message, sessionId: sessionID)
        )
        return mapStream(api.stream(req))
    }

    private func mapStream(_ source: AsyncThrowingStream<StreamEnvelope, Error>) -> AsyncThrowingStream<StreamEvent, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    for try await envelope in source {
                        switch envelope.type {
                        case "delta":
                            continuation.yield(.delta(envelope.text ?? ""))
                        case "meta":
                            continuation.yield(.meta(
                                StreamMeta(
                                    coveredTopics: envelope.coveredTopics,
                                    insights: envelope.insights,
                                    canExtract: envelope.canExtract,
                                    phase: envelope.phase,
                                    messageCount: envelope.messageCount,
                                    sessionId: envelope.sessionId
                                )
                            ))
                        case "done":
                            continuation.yield(.done)
                        case "error":
                            continuation.yield(.error(envelope.message ?? "助手暂时不可用"))
                        default:
                            break
                        }
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}

final class ImprovementService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func getSession(sessionID: String? = nil) async throws -> ImprovementSessionResponse {
        var queryItems: [URLQueryItem] = []
        if let sessionID, !sessionID.isEmpty {
            queryItems.append(URLQueryItem(name: "session_id", value: sessionID))
        }
        let req = try api.makeRequest(
            path: "improvement/session",
            method: "GET",
            queryItems: queryItems
        )
        return try await api.send(req)
    }

    func confirm(sessionID: String, selectedKeys: [String]?) async throws -> ImprovementConfirmResponse {
        let req = try api.makeRequest(
            path: "improvement/confirm",
            method: "POST",
            body: ImprovementConfirmRequest(sessionId: sessionID, selectedKeys: selectedKeys)
        )
        return try await api.send(req)
    }

    func draft(
        sessionID: String,
        selectedKeys: [String]?,
        force: Bool = false,
        userFocus: String? = nil
    ) async throws -> ImprovementSessionResponse {
        let req = try api.makeRequest(
            path: "improvement/draft",
            method: "POST",
            body: ImprovementDraftRequest(
                sessionId: sessionID,
                selectedKeys: selectedKeys,
                force: force,
                userFocus: userFocus
            )
        )
        return try await api.send(req)
    }

    func updateTask(
        taskID: String,
        sessionID: String,
        status: String?,
        feedback: String?
    ) async throws -> ImprovementTaskUpdateResponse {
        let req = try api.makeRequest(
            path: "improvement/tasks/\(taskID)",
            method: "PATCH",
            body: ImprovementTaskUpdateRequest(sessionId: sessionID, status: status, feedback: feedback)
        )
        return try await api.send(req)
    }
}

final class ConversationService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func listSessions(mode: String? = nil, limit: Int = 20) async throws -> [ConversationSessionItem] {
        var queryItems = [URLQueryItem(name: "limit", value: String(limit))]
        if let mode, !mode.isEmpty {
            queryItems.append(URLQueryItem(name: "mode", value: mode))
        }
        let req = try api.makeRequest(
            path: "conversation/sessions",
            method: "GET",
            queryItems: queryItems
        )
        return try await api.send(req)
    }

    func getSession(_ sessionID: String) async throws -> ConversationSessionDetailResponse {
        let req = try api.makeRequest(path: "conversation/sessions/\(sessionID)", method: "GET")
        return try await api.send(req)
    }

    func deleteSession(_ sessionID: String) async throws -> ConversationSessionDeleteResponse {
        let req = try api.makeRequest(path: "conversation/sessions/\(sessionID)", method: "DELETE")
        return try await api.send(req)
    }

    func checkDeleteRisk(for sessionID: String) async throws -> ConversationSessionDeleteResponse {
        let req = try api.makeRequest(path: "conversation/sessions/\(sessionID)/delete-risk", method: "GET")
        return try await api.send(req)
    }

    func getClearStats() async throws -> ConversationClearSessionsResponse {
        let req = try api.makeRequest(path: "conversation/sessions/clear-stats", method: "GET")
        return try await api.send(req)
    }

    func clearAllSessions() async throws -> ConversationClearSessionsResponse {
        let req = try api.makeRequest(path: "conversation/sessions/clear", method: "POST")
        return try await api.send(req)
    }
}

private struct DeclineReasonBody: Encodable {
    let reason: String
}

final class MatchService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func requestHarmonyChat(matchID: Int) async throws -> HarmonyChatStateResponse {
        let req = try api.makeRequest(path: "match/\(matchID)/chat-request", method: "POST")
        return try await api.send(req)
    }

    func listHarmonyMessages(matchID: Int) async throws -> HarmonyChatMessageListResponse {
        let req = try api.makeRequest(path: "match/\(matchID)/harmony-messages", method: "GET")
        return try await api.send(req)
    }

    func sendHarmonyMessage(matchID: Int, content: String) async throws -> HarmonyChatMessageItem {
        let req = try api.makeRequest(
            path: "match/\(matchID)/harmony-messages",
            method: "POST",
            body: HarmonyChatSendRequest(content: content)
        )
        return try await api.send(req)
    }

    func getMatches() async throws -> MatchesResponse {
        let req = try api.makeRequest(path: "match/", method: "GET")
        return try await api.send(req)
    }

    func getReceivedInterests() async throws -> ReceivedInterestsResponse {
        let req = try api.makeRequest(path: "match/received-interests", method: "GET")
        return try await api.send(req)
    }

    func getExpressedInterests() async throws -> ExpressedInterestsResponse {
        let req = try api.makeRequest(path: "match/expressed-interests", method: "GET")
        return try await api.send(req)
    }

    func feedbackTags() async throws -> FeedbackTagsResponse {
        let req = try api.makeRequest(path: "match/feedback-tags", method: "GET")
        return try await api.send(req)
    }

    func confirmMatch(matchID: Int) async throws -> ConfirmMatchResponse {
        let req = try api.makeRequest(path: "match/\(matchID)/confirm", method: "POST")
        return try await api.send(req)
    }

    func declineMatch(matchID: Int, reason: String? = nil) async throws -> ConfirmMatchResponse {
        let trimmed = reason?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let body: DeclineReasonBody? = trimmed.isEmpty ? nil : DeclineReasonBody(reason: trimmed)
        let req = try api.makeRequest(path: "match/\(matchID)/decline", method: "POST", body: body)
        return try await api.send(req)
    }

    func updatePriority(matchID: Int, priority: Int) async throws -> MatchPriorityUpdateResponse {
        let req = try api.makeRequest(
            path: "match/\(matchID)/priority",
            method: "PATCH",
            body: MatchPriorityUpdateRequest(priority: priority)
        )
        return try await api.send(req)
    }

    func submitFeedback(matchID: Int, text: String?, tags: [String]?) async throws -> MatchFeedbackResponse {
        let req = try api.makeRequest(
            path: "match/\(matchID)/feedback",
            method: "POST",
            body: MatchFeedbackRequest(feedbackText: text, feedbackTags: tags)
        )
        return try await api.send(req)
    }

    func preferences() async throws -> MatchPreferencesResponse {
        let req = try api.makeRequest(path: "match/preferences", method: "GET")
        return try await api.send(req)
    }

    func patchPreferences(_ patch: MatchPreferencesPatch) async throws -> MatchPreferencesResponse {
        let req = try api.makeRequest(path: "match/preferences", method: "PATCH", body: patch)
        return try await api.send(req)
    }

    func billingCatalog() async throws -> MatchBillingCatalogResponse {
        let req = try api.makeRequest(path: "match/billing/catalog", method: "GET")
        return try await api.send(req)
    }

    func billingStatus() async throws -> MatchBillingStatusResponse {
        let req = try api.makeRequest(path: "match/billing/status", method: "GET")
        return try await api.send(req)
    }

    func purchasePlan(planCode: String) async throws -> MatchBillingPurchasePlanResponse {
        let req = try api.makeRequest(
            path: "match/billing/purchase-plan",
            method: "POST",
            body: MatchBillingPurchasePlanRequest(planCode: planCode, confirm: true)
        )
        return try await api.send(req)
    }

    func purchaseAction(action: String, candidateUserId: Int?) async throws -> MatchBillingPurchaseActionResponse {
        let req = try api.makeRequest(
            path: "match/billing/purchase-action",
            method: "POST",
            body: MatchBillingPurchaseActionRequest(
                action: action,
                confirm: true,
                candidateUserId: candidateUserId
            )
        )
        return try await api.send(req)
    }
}

final class HeartbeatService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func listMatches() async throws -> HeartbeatMatchListResponse {
        let req = try api.makeRequest(path: "heartbeat/matches", method: "GET")
        return try await api.send(req)
    }

    func listMessages(matchID: Int) async throws -> HeartbeatMessageListResponse {
        let req = try api.makeRequest(path: "heartbeat/\(matchID)/messages", method: "GET")
        return try await api.send(req)
    }

    func endHeartbeat(matchID: Int, reason: String) async throws -> HeartbeatEndResponse {
        let req = try api.makeRequest(
            path: "heartbeat/\(matchID)/end",
            method: "POST",
            body: HeartbeatEndRequest(reason: reason)
        )
        return try await api.send(req)
    }

    func sendMessage(matchID: Int, content: String) async throws -> HeartbeatMessageResponse {
        let req = try api.makeRequest(
            path: "heartbeat/\(matchID)/messages",
            method: "POST",
            body: HeartbeatMessageRequest(content: content)
        )
        return try await api.send(req)
    }

    func suggestReply(matchID: Int, intent: String, draft: String?) async throws -> HeartbeatAISuggestionResponse {
        let req = try api.makeRequest(
            path: "heartbeat/\(matchID)/ai-suggestions",
            method: "POST",
            body: HeartbeatAISuggestionRequest(intent: intent, draft: draft)
        )
        return try await api.send(req)
    }
}

final class DecisionService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func getDecision(matchID: Int) async throws -> MatchDecisionResponse {
        let req = try api.makeRequest(path: "decision/\(matchID)", method: "GET")
        return try await api.send(req)
    }

    func confirmHeartbeat(matchID: Int) async throws -> HeartbeatConfirmResponse {
        let req = try api.makeRequest(path: "decision/\(matchID)/heartbeat", method: "POST")
        return try await api.send(req)
    }
}

/// AI auxiliary surfaces: daily reflection question + discover topic suggestions.
final class AIService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func dailyQuestion() async throws -> DailyQuestionResponse {
        let req = try api.makeRequest(path: "ai/daily-question", method: "GET")
        return try await api.send(req)
    }

    func answerDailyQuestion(_ answer: String) async throws -> DailyQuestionAnswerResponse {
        struct Body: Encodable { let answer: String }
        let req = try api.makeRequest(path: "ai/daily-question/answer", method: "POST", body: Body(answer: answer))
        return try await api.send(req)
    }

    func discoverTopics() async throws -> DiscoverTopicsResponse {
        let req = try api.makeRequest(path: "ai/discover-topics", method: "GET")
        return try await api.send(req)
    }

    /// Coaching: refine the user's current draft reply using conversation context.
    /// Returns a suggestion only — the caller writes it to the draft, never auto-sends.
    func suggestReply(matchID: Int, userMessage: String) async throws -> ChatSuggestResponse {
        struct Body: Encodable {
            let match_id: Int
            let user_message: String
        }
        let req = try api.makeRequest(
            path: "chat/suggest",
            method: "POST",
            body: Body(match_id: matchID, user_message: userMessage)
        )
        return try await api.send(req)
    }
}

final class VerifyService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func getStatus() async throws -> VerifyStatusResponse {
        let req = try api.makeRequest(path: "verify/status", method: "GET")
        return try await api.send(req)
    }

    func getCatalog() async throws -> AuthenticityCatalogResponse {
        let req = try api.makeRequest(path: "verify/catalog", method: "GET")
        return try await api.send(req)
    }

    func documentURL(docId: String) async throws -> URL {
        let req = try api.makeRequest(path: "verify/doc/\(docId)/url", method: "GET")
        struct Body: Decodable { let url: String }
        let body: Body = try await api.send(req)
        guard let url = URL(string: body.url) else { throw APIError.invalidResponse }
        return url
    }

    func uploadDocument(docType: String, fileURL: URL, mimeType: String, fileName: String) async throws -> VerifyUploadResponse {
        let encoded = docType.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? docType
        return try await api.uploadFile(
            path: "verify/upload?doc_type=\(encoded)",
            fileURL: fileURL,
            fieldName: "file",
            mimeType: mimeType,
            fileName: fileName
        )
    }
}
