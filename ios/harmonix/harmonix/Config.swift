import Foundation

enum BuildConfig {
    private static let deviceDefaultBaseURL = "https://api.harmonix.app/api/v1"
    private static let simulatorDefaultBaseURL = "http://127.0.0.1:8000/api/v1"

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
        guard !isRunningOnSimulator,
              let components = URLComponents(string: raw),
              let host = components.host?.lowercased()
        else {
            return raw
        }

        if host == "127.0.0.1" || host == "localhost" {
            return deviceDefaultBaseURL
        }
        return raw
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

    var errorDescription: String? {
        switch self {
        case .invalidResponse:
            return "服务器返回异常，请稍后重试"
        case let .httpStatus(code, message):
            if let parsed = tryDecodeAPIErrorBody(message) {
                return parsed
            }
            return "请求失败（\(code)）：\(message)"
        case .decodingFailed:
            return "返回数据解析失败"
        case .unauthorized:
            return "登录状态失效，请重新登录"
        }
    }

    private func tryDecodeAPIErrorBody(_ raw: String) -> String? {
        guard let data = raw.data(using: .utf8),
              let envelope = try? JSONDecoder().decode(APIErrorEnvelope.self, from: data)
        else { return nil }
        return envelope.detail.message
    }
}

struct VoiceControlPlaneError: LocalizedError {
    let code: String
    let message: String

    var errorDescription: String? {
        "\(code): \(message)"
    }
}
