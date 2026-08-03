import Foundation

final class VoiceControlPlaneClient {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func bootstrap(sessionID: String? = nil, mode: VoiceSessionMode, matchID: Int? = nil, provider: String = "doubao-realtime") async throws -> VoiceBootstrapResponse {
        let req = try api.makeRequest(
            path: "voice/session/bootstrap",
            method: "POST",
            body: VoiceBootstrapRequest(sessionID: sessionID, mode: mode, matchID: matchID, provider: provider)
        )
        return try await send(req)
    }

    func commitTurn(_ payload: VoiceTurnCommitRequest) async throws -> VoiceTurnCommitResponse {
        let req = try api.makeRequest(path: "voice/turns", method: "POST", body: payload)
        return try await send(req)
    }

    func openSession(mode: VoiceSessionMode, matchID: Int? = nil, provider: String = "doubao-realtime") async throws -> VoiceSessionOpenResponse {
        let req = try api.makeRequest(
            path: "voice/session/open",
            method: "POST",
            body: VoiceSessionOpenRequest(mode: mode, matchID: matchID, provider: provider)
        )
        return try await send(req)
    }

    func openSegmentedSession(
        mode: VoiceSessionMode,
        matchID: Int? = nil
    ) async throws -> VoiceSessionOpenResponse {
        try await openSession(
            mode: mode,
            matchID: matchID,
            provider: "doubao-segmented"
        )
    }

    func finalize(sessionID: String, reason: String = "user_ended") async throws -> VoiceSessionFinalizeResponse {
        let req = try api.makeRequest(
            path: "voice/session/finalize",
            method: "POST",
            body: VoiceSessionFinalizeRequest(sessionID: sessionID, reason: reason)
        )
        return try await send(req)
    }

    func getSession(sessionID: String) async throws -> VoiceSessionDetailResponse {
        let req = try api.makeRequest(path: "voice/session/\(sessionID)", method: "GET")
        return try await send(req)
    }

    func textTurn(
        sessionID: String,
        text: String,
        turnID: String
    ) -> AsyncThrowingStream<StreamEnvelope, Error> {
        guard let req = try? api.makeRequest(
            path: "voice/text-turn",
            method: "POST",
            body: VoiceTextTurnRequest(
                sessionID: sessionID,
                text: text,
                turnID: turnID
            )
        ) else {
            return AsyncThrowingStream { continuation in
                continuation.finish(throwing: VoiceControlPlaneError(code: "REQUEST_BUILD_FAILED", message: "无法构建请求"))
            }
        }
        return api.stream(req)
    }

    private func send<T: Decodable>(_ request: URLRequest) async throws -> T {
        do {
            return try await api.send(request)
        } catch let apiError as APIError {
            throw mapAPIError(apiError)
        }
    }

    private func mapAPIError(_ error: APIError) -> Error {
        switch error {
        case let .httpStatus(_, body):
            if let data = body.data(using: .utf8),
               let envelope = try? JSONDecoder().decode(APIErrorEnvelope.self, from: data) {
                return VoiceControlPlaneError(code: envelope.detail.code, message: envelope.detail.message)
            }
            return error
        default:
            return error
        }
    }
}
