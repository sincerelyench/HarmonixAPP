import Foundation

/// DEBUG-only logging. Compiles to a no-op in release builds, so verbose
/// realtime/ASR frame dumps (which may include headers or raw payloads) never
/// run in production. The `@autoclosure` avoids building the string in release.
@inline(__always)
func hxDebugLog(_ message: @autoclosure () -> String) {
    #if DEBUG
    print(message())
    #endif
}

enum BuildConfig {
    /// Canonical Harmonix FastAPI (Tokyo nginx :80 → :18000). ATS allows this HTTP host.
    private static let canonicalAPIBaseURL = "http://8.216.53.29/ha/api/v1"
    private static let deviceDefaultBaseURL = canonicalAPIBaseURL
    private static let simulatorDefaultBaseURL = canonicalAPIBaseURL

    private static var isRunningOnSimulator: Bool {
#if targetEnvironment(simulator)
        true
#else
        false
#endif
    }

    private static var fallbackBaseURL: String {
        isRunningOnSimulator ? simulatorDefaultBaseURL : deviceDefaultBaseURL
    }

    private static func normalizeBaseURL(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let components = URLComponents(string: trimmed),
              let host = components.host?.lowercased()
        else {
            return trimmed
        }

        // Old public host (ICP intercepts HTTPS). Keep one FastAPI origin.
        if host == "yqchen.blog" || host == "www.yqchen.blog" {
            return canonicalAPIBaseURL
        }

        guard !isRunningOnSimulator else {
            return trimmed
        }

        if host == "127.0.0.1" || host == "localhost" {
            return deviceDefaultBaseURL
        }
        return trimmed
    }

    static var apiBaseURL: URL {
        let configured = ProcessInfo.processInfo.environment["HARMONIX_API_BASE_URL"] ?? fallbackBaseURL
        let normalized = normalizeBaseURL(configured)
        return URL(string: normalized) ?? URL(string: fallbackBaseURL)!
    }
}

enum APIError: LocalizedError {
    case invalidResponse
    case httpStatus(Int, String)
    case decodingFailed
    case unauthorized
    case network(String)

    var errorDescription: String? {
        switch self {
        case .invalidResponse:
            return "服务器返回异常，请稍后重试"
        case let .httpStatus(code, message):
            if let parsed = tryDecodeAPIErrorBody(message) {
                return parsed
            }
            if (500 ... 599).contains(code) {
                return "服务暂时不可用，请稍后重试"
            }
            return "请求失败（\(code)）：\(message)"
        case .decodingFailed:
            return "返回数据解析失败"
        case .unauthorized:
            return "登录状态失效，请重新登录"
        case let .network(message):
            return message
        }
    }

    /// Whether retrying the same request might succeed (transient failures).
    var isRetriable: Bool {
        switch self {
        case .network:
            return true
        case let .httpStatus(code, _):
            return code >= 500 || code == 408 || code == 429
        case .invalidResponse, .decodingFailed:
            return true
        case .unauthorized:
            return false
        }
    }

    /// Normalizes any thrown error into an `APIError`, mapping connectivity
    /// failures (offline / timeout) to a friendly `.network` case.
    static func classify(_ error: Error) -> APIError {
        if let apiError = error as? APIError {
            return apiError
        }
        if let urlError = error as? URLError {
            switch urlError.code {
            case .notConnectedToInternet, .networkConnectionLost, .dataNotAllowed:
                return .network("网络连接已断开，请检查网络后重试")
            case .timedOut:
                return .network("请求超时，请稍后重试")
            case .cannotConnectToHost, .cannotFindHost, .dnsLookupFailed:
                return .network("无法连接服务器，请稍后重试")
            default:
                return .network("网络异常，请稍后重试")
            }
        }
        return .invalidResponse
    }

    private func tryDecodeAPIErrorBody(_ raw: String) -> String? {
        guard let data = raw.data(using: .utf8),
              let envelope = try? JSONDecoder().decode(APIErrorEnvelope.self, from: data)
        else { return nil }
        // Keep machine code in the string so call sites can branch on it.
        return "\(envelope.detail.code): \(envelope.detail.message)"
    }
}

struct VoiceControlPlaneError: LocalizedError {
    let code: String
    let message: String

    var errorDescription: String? {
        "\(code): \(message)"
    }
}
