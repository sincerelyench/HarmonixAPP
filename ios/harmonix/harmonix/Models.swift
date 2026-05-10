import Foundation

enum StreamingASRHandshakeRequestBuilder {
    enum BuildError: Error {
        case invalidURL(String)
    }

    static func makeRequest(wsURL: String, apiKey: String, appKey: String, resourceID: String, requestID: String) throws -> URLRequest {
        guard let url = URL(string: wsURL) else {
            throw BuildError.invalidURL(wsURL)
        }

        var request = URLRequest(url: url)
        request.timeoutInterval = 15
        request.setValue(apiKey, forHTTPHeaderField: "X-Api-Access-Key")
        request.setValue(appKey, forHTTPHeaderField: "X-Api-App-Key")
        request.setValue(resourceID, forHTTPHeaderField: "X-Api-Resource-Id")
        request.setValue(requestID, forHTTPHeaderField: "X-Api-Request-Id")
        request.setValue("1", forHTTPHeaderField: "X-Api-Sequence")
        return request
    }
}

struct WxLoginRequest: Encodable {
    let code: String
}

struct WxLoginResponse: Decodable {
    let accessToken: String
    let tokenType: String
    let userId: Int
    let isNewUser: Bool

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case tokenType = "token_type"
        case userId = "user_id"
        case isNewUser = "is_new_user"
    }
}

struct UserProfilePatch: Encodable {
    let nickname: String?
    let gender: String?
    let age: Int?
    let location: String?
}

struct UserTraitItem: Decodable, Identifiable, Hashable {
    var id: String { traitKey + "-" + (traitText ?? "") }
    let traitKey: String
    let traitValue: Double?
    let traitText: String?
    let confidence: Double?

    enum CodingKeys: String, CodingKey {
        case traitKey = "trait_key"
        case traitValue = "trait_value"
        case traitText = "trait_text"
        case confidence
    }
}

struct UserProfileResponse: Decodable {
    let id: Int
    let nickname: String?
    let gender: String?
    let age: Int?
    let location: String?
    let onboardingStage: String
    let traits: [UserTraitItem]

    enum CodingKeys: String, CodingKey {
        case id
        case nickname
        case gender
        case age
        case location
        case onboardingStage = "onboarding_stage"
        case traits
    }
}

struct OnboardSessionResponse: Decodable {
    struct HistoryItem: Decodable {
        let role: String
        let content: String
    }

    let sessionId: String
    let openingMessage: String
    let coveredTopics: [String]
    let canExtract: Bool
    let phase: String
    let messageCount: Int
    let history: [HistoryItem]

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case openingMessage = "opening_message"
        case coveredTopics = "covered_topics"
        case canExtract = "can_extract"
        case phase
        case messageCount = "message_count"
        case history
    }
}

struct OnboardChatRequest: Encodable {
    let message: String
    let sessionId: String?

    enum CodingKeys: String, CodingKey {
        case message
        case sessionId = "session_id"
    }
}

struct UserOnboardRequest: Encodable {
    let chatHistory: String
    let sessionId: String?

    enum CodingKeys: String, CodingKey {
        case chatHistory = "chat_history"
        case sessionId = "session_id"
    }
}

struct UserOnboardResponse: Decodable {
    let userId: Int
    let onboardingStage: String
    let traits: [UserTraitItem]

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case onboardingStage = "onboarding_stage"
        case traits
    }
}

struct ChatCoachingRequest: Encodable {
    let matchId: Int
    let prompt: String

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case prompt
    }
}

struct CompanionChatRequest: Encodable {
    let message: String
    let sessionId: String?
    let matchId: Int?

    enum CodingKeys: String, CodingKey {
        case message
        case sessionId = "session_id"
        case matchId = "match_id"
    }
}

struct ConversationSessionItem: Decodable, Identifiable {
    var id: String { sessionId }

    let sessionId: String
    let userId: Int
    let mode: String
    let status: String
    let title: String?
    let matchId: Int?
    let metadata: [String: JSONValue]?
    let createdAt: String
    let updatedAt: String
    let finalizedAt: String?
    let lastTurnSeq: Int
    let lastTurnAt: String?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case userId = "user_id"
        case mode
        case status
        case title
        case matchId = "match_id"
        case metadata
        case createdAt = "created_at"
        case updatedAt = "updated_at"
        case finalizedAt = "finalized_at"
        case lastTurnSeq = "last_turn_seq"
        case lastTurnAt = "last_turn_at"
    }
}

struct ConversationTurnItem: Decodable, Identifiable {
    var id: String { turnId }

    let turnId: String
    let sequenceNo: Int
    let role: String
    let content: String
    let inputChannel: String
    let interrupted: Bool
    let startedAt: String
    let endedAt: String
    let createdAt: String

    enum CodingKeys: String, CodingKey {
        case turnId = "turn_id"
        case sequenceNo = "sequence_no"
        case role
        case content
        case inputChannel = "input_channel"
        case interrupted
        case startedAt = "started_at"
        case endedAt = "ended_at"
        case createdAt = "created_at"
    }
}

struct ConversationSessionDetailResponse: Decodable {
    let sessionId: String
    let userId: Int
    let mode: String
    let status: String
    let title: String?
    let matchId: Int?
    let metadata: [String: JSONValue]?
    let createdAt: String
    let updatedAt: String
    let finalizedAt: String?
    let lastTurnSeq: Int
    let lastTurnAt: String?
    let turns: [ConversationTurnItem]

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case userId = "user_id"
        case mode
        case status
        case title
        case matchId = "match_id"
        case metadata
        case createdAt = "created_at"
        case updatedAt = "updated_at"
        case finalizedAt = "finalized_at"
        case lastTurnSeq = "last_turn_seq"
        case lastTurnAt = "last_turn_at"
        case turns
    }
}

struct ConversationSessionDeleteResponse: Decodable {
    let sessionId: String
    let archived: Bool
    let hasOnboardingRisk: Bool
    let hasMemoryRisk: Bool
    let warningMessage: String?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case archived
        case hasOnboardingRisk = "has_onboarding_risk"
        case hasMemoryRisk = "has_memory_risk"
        case warningMessage = "warning_message"
    }
}

struct ConversationClearSessionsResponse: Decodable {
    let totalSessions: Int
    let archivedCount: Int
    let onboardingRiskCount: Int
    let memoryRiskCount: Int
    let warningMessage: String

    enum CodingKeys: String, CodingKey {
        case totalSessions = "total_sessions"
        case archivedCount = "archived_count"
        case onboardingRiskCount = "onboarding_risk_count"
        case memoryRiskCount = "memory_risk_count"
        case warningMessage = "warning_message"
    }
}

struct SpeechToTextResponse: Decodable {
    let text: String
}

enum VoiceSessionMode: String, Codable {
    case companion
    case listeningRecord = "listening_record"
    case onboarding
}

struct VoiceBootstrapRequest: Encodable {
    let sessionID: String?
    let mode: VoiceSessionMode
    let matchID: Int?
    let provider: String

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case mode
        case matchID = "match_id"
        case provider
    }
}

struct VoiceSessionOpenRequest: Encodable {
    let mode: VoiceSessionMode
    let matchID: Int?
    let provider: String

    enum CodingKeys: String, CodingKey {
        case mode
        case matchID = "match_id"
        case provider
    }
}

struct ProviderSessionPayload: Decodable {
    let provider: String
    let connectionMode: String
    let wsURL: String?
    let wsURI: String?
    let apiKey: String?
    let appID: String?
    let appKey: String?
    let accessToken: String?
    let resourceID: String?
    let sessionToken: String?
    let expiresAt: String?
    let providerSessionID: String?
    let startEnginePayload: JSONValue?

    enum CodingKeys: String, CodingKey {
        case provider
        case connectionMode = "connection_mode"
        case wsURL = "ws_url"
        case wsURI = "ws_uri"
        case apiKey = "api_key"
        case appID = "app_id"
        case appKey = "app_key"
        case accessToken = "access_token"
        case resourceID = "resource_id"
        case sessionToken = "session_token"
        case expiresAt = "expires_at"
        case providerSessionID = "provider_session_id"
        case startEnginePayload = "start_engine_payload"
    }
}

enum JSONValue: Decodable {
    case string(String)
    case number(Double)
    case bool(Bool)
    case object([String: JSONValue])
    case array([JSONValue])
    case null

    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if container.decodeNil() {
            self = .null
        } else if let value = try? container.decode(Bool.self) {
            self = .bool(value)
        } else if let value = try? container.decode(Double.self) {
            self = .number(value)
        } else if let value = try? container.decode(String.self) {
            self = .string(value)
        } else if let value = try? container.decode([String: JSONValue].self) {
            self = .object(value)
        } else if let value = try? container.decode([JSONValue].self) {
            self = .array(value)
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Unsupported JSON value")
        }
    }

    var foundationObject: Any {
        switch self {
        case let .string(value):
            return value
        case let .number(value):
            return value
        case let .bool(value):
            return value
        case let .object(value):
            return value.mapValues { $0.foundationObject }
        case let .array(value):
            return value.map { $0.foundationObject }
        case .null:
            return NSNull()
        }
    }
}

struct VoiceMemoryContextPayload: Decodable {
    let summaryText: String
    let memoryVersion: Int
    let traitFreshness: String

    enum CodingKeys: String, CodingKey {
        case summaryText = "summary_text"
        case memoryVersion = "memory_version"
        case traitFreshness = "trait_freshness"
    }
}

struct VoiceSystemPolicyPayload: Decodable {
    let replyStyle: String
    let interruptible: Bool
    let noScoring: Bool

    enum CodingKeys: String, CodingKey {
        case replyStyle = "reply_style"
        case interruptible
        case noScoring = "no_scoring"
    }
}

struct VoiceConversationContextPayload: Decodable {
    let sessionID: String
    let openingMessage: String
    let coveredTopics: [String]
    let canExtract: Bool
    let phase: String
    let messageCount: Int

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case openingMessage = "opening_message"
        case coveredTopics = "covered_topics"
        case canExtract = "can_extract"
        case phase
        case messageCount = "message_count"
    }
}

struct VoiceOnboardingMetaPayload: Decodable {
    let coveredTopics: [String]?
    let canExtract: Bool?
    let phase: String?
    let messageCount: Int?

    enum CodingKeys: String, CodingKey {
        case coveredTopics = "covered_topics"
        case canExtract = "can_extract"
        case phase
        case messageCount = "message_count"
    }
}

struct VoiceBootstrapResponse: Decodable {
    let sessionID: String
    let mode: String
    let providerSession: ProviderSessionPayload
    let memoryContext: VoiceMemoryContextPayload
    let systemPolicy: VoiceSystemPolicyPayload
    let conversationContext: VoiceConversationContextPayload?

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case mode
        case providerSession = "provider_session"
        case memoryContext = "memory_context"
        case systemPolicy = "system_policy"
        case conversationContext = "conversation_context"
    }
}

struct VoiceSessionOpenResponse: Decodable {
    let sessionID: String
    let mode: String
    let conversationContext: VoiceConversationContextPayload?

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case mode
        case conversationContext = "conversation_context"
    }
}

struct VoiceTurnCommitRequest: Encodable {
    let sessionID: String
    let turnID: String
    let sequenceNo: Int
    let userTranscriptFinal: String
    let assistantResponseFinal: String?
    let interrupted: Bool
    let startedAt: String
    let endedAt: String
    let providerMeta: [String: AnyEncodableValue]?

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case turnID = "turn_id"
        case sequenceNo = "sequence_no"
        case userTranscriptFinal = "user_transcript_final"
        case assistantResponseFinal = "assistant_response_final"
        case interrupted
        case startedAt = "started_at"
        case endedAt = "ended_at"
        case providerMeta = "provider_meta"
    }
}

struct VoiceTurnCommitResponse: Decodable {
    let sessionID: String
    let turnID: String
    let accepted: Bool
    let extractionStatus: String
    let memoryVersion: Int

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case turnID = "turn_id"
        case accepted
        case extractionStatus = "extraction_status"
        case memoryVersion = "memory_version"
    }
}

struct VoiceSessionFinalizeRequest: Encodable {
    let sessionID: String
    let reason: String

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case reason
    }
}

struct VoiceSessionFinalizeResponse: Decodable {
    let sessionID: String
    let status: String
    let memoryVersion: Int
    let summaryText: String

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case status
        case memoryVersion = "memory_version"
        case summaryText = "summary_text"
    }
}

struct VoiceSessionTurnItem: Decodable {
    let turnID: String
    let sequenceNo: Int
    let userTranscriptFinal: String
    let assistantResponseFinal: String?
    let interrupted: Bool
    let endedAt: String

    enum CodingKeys: String, CodingKey {
        case turnID = "turn_id"
        case sequenceNo = "sequence_no"
        case userTranscriptFinal = "user_transcript_final"
        case assistantResponseFinal = "assistant_response_final"
        case interrupted
        case endedAt = "ended_at"
    }
}

struct VoiceSessionDetailResponse: Decodable {
    let sessionID: String
    let userID: Int
    let mode: String
    let provider: String
    let status: String
    let matchID: Int?
    let startedAt: String
    let finalizedAt: String?
    let memoryVersion: Int
    let summaryText: String
    let latestDiscovery: String?
    let discoveryCount: Int
    let turns: [VoiceSessionTurnItem]

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case userID = "user_id"
        case mode
        case provider
        case status
        case matchID = "match_id"
        case startedAt = "started_at"
        case finalizedAt = "finalized_at"
        case memoryVersion = "memory_version"
        case summaryText = "summary_text"
        case latestDiscovery = "latest_discovery"
        case discoveryCount = "discovery_count"
        case turns
    }
}

struct VoiceTextTurnRequest: Encodable {
    let sessionID: String
    let text: String

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case text
    }
}

struct VoiceTextTurnResponse: Decodable {
    let sessionID: String
    let turnID: String
    let userMessage: String
    let assistantMessage: String
    let memoryVersion: Int
    let onboardingMeta: VoiceOnboardingMetaPayload?

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case turnID = "turn_id"
        case userMessage = "user_message"
        case assistantMessage = "assistant_message"
        case memoryVersion = "memory_version"
        case onboardingMeta = "onboarding_meta"
    }
}

struct APIErrorEnvelope: Decodable, Sendable {
    struct Detail: Decodable {
        let code: String
        let message: String
    }

    let detail: Detail
}

struct AnyEncodableValue: Encodable {
    private let _encode: (Encoder) throws -> Void

    init<T: Encodable>(_ value: T) {
        _encode = value.encode
    }

    func encode(to encoder: Encoder) throws {
        try _encode(encoder)
    }
}

enum StreamEvent {
    case delta(String)
    case meta(StreamMeta)
    case done
    case error(String)
}

struct StreamMeta {
    let coveredTopics: [String]?
    let canExtract: Bool?
    let phase: String?
    let messageCount: Int?
    let sessionId: String?
}

struct StreamEnvelope: Decodable {
    let type: String
    let text: String?
    let message: String?
    let coveredTopics: [String]?
    let canExtract: Bool?
    let phase: String?
    let messageCount: Int?
    let sessionId: String?
    let turnId: String?
    let assistantMessage: String?
    let memoryVersion: Int?
    let onboardingMeta: VoiceOnboardingMetaPayload?

    enum CodingKeys: String, CodingKey {
        case type
        case text
        case message
        case coveredTopics = "covered_topics"
        case canExtract = "can_extract"
        case phase
        case messageCount = "message_count"
        case sessionId = "session_id"
        case turnId = "turn_id"
        case assistantMessage = "assistant_message"
        case memoryVersion = "memory_version"
        case onboardingMeta = "onboarding_meta"
    }
}

struct ChatMessage: Identifiable, Hashable {
    var id: String
    let role: String
    var content: String
    var streaming: Bool = false
    let createdAt: Date

    init(id: String = UUID().uuidString, role: String, content: String, streaming: Bool = false, createdAt: Date = Date()) {
        self.id = id
        self.role = role
        self.content = content
        self.streaming = streaming
        self.createdAt = createdAt
    }
}

struct MatchItem: Decodable, Identifiable {
    let id: Int
    let candidateUserId: Int
    let score: Double
    let status: String
    let scoreBreakdown: [String: Double]
    let aiReasonText: String?
    let interestPriority: Int?
    let waitDeadline: String?

    enum CodingKeys: String, CodingKey {
        case id
        case candidateUserId = "candidate_user_id"
        case score
        case status
        case scoreBreakdown = "score_breakdown"
        case aiReasonText = "ai_reason_text"
        case interestPriority = "interest_priority"
        case waitDeadline = "wait_deadline"
    }
}

struct MatchesResponse: Decodable {
    let userId: Int
    let matches: [MatchItem]

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case matches
    }
}

struct ReceivedInterestItem: Decodable, Identifiable {
    var id: Int { matchId }

    let matchId: Int
    let requesterUserId: Int
    let score: Double?
    let aiReasonText: String?
    let status: String
    let waitDeadline: String?

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case requesterUserId = "requester_user_id"
        case score
        case aiReasonText = "ai_reason_text"
        case status
        case waitDeadline = "wait_deadline"
    }
}

struct ReceivedInterestsResponse: Decodable {
    let userId: Int
    let received: [ReceivedInterestItem]

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case received
    }
}

struct ConfirmMatchResponse: Decodable {
    let matchId: Int
    let status: String

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case status
    }
}

struct MatchPriorityUpdateRequest: Encodable {
    let priority: Int
}

struct MatchPriorityUpdateResponse: Decodable {
    let matchId: Int
    let interestPriority: Int

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case interestPriority = "interest_priority"
    }
}

struct MatchFeedbackRequest: Encodable {
    let feedbackText: String?
    let feedbackTags: [String]?

    enum CodingKeys: String, CodingKey {
        case feedbackText = "feedback_text"
        case feedbackTags = "feedback_tags"
    }
}

struct MatchFeedbackResponse: Decodable {
    let matchId: Int
    let feedbackSaved: Bool

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case feedbackSaved = "feedback_saved"
    }
}

struct DecisionExplanation: Decodable {
    let whyCompatible: String
    let growthAreas: [String]
    let riskFlags: [String]

    enum CodingKeys: String, CodingKey {
        case whyCompatible = "why_compatible"
        case growthAreas = "growth_areas"
        case riskFlags = "risk_flags"
    }
}

struct MatchDecisionResponse: Decodable {
    let matchId: Int
    let status: String
    let eligibleForHeartbeat: Bool
    let ruleChecks: [String: Bool]
    let score: Double?
    let scoreBreakdown: [String: Double]?
    let explanation: DecisionExplanation

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case status
        case eligibleForHeartbeat = "eligible_for_heartbeat"
        case ruleChecks = "rule_checks"
        case score
        case scoreBreakdown = "score_breakdown"
        case explanation
    }
}

struct HeartbeatConfirmResponse: Decodable {
    let matchId: Int
    let status: String
    let confirmedUserIds: [Int]

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case status
        case confirmedUserIds = "confirmed_user_ids"
    }
}

struct VerifyDocumentItem: Decodable {
    let docType: String
    let status: String
    let reviewerNote: String?

    enum CodingKeys: String, CodingKey {
        case docType = "doc_type"
        case status
        case reviewerNote = "reviewer_note"
    }
}

struct VerifyStatusResponse: Decodable {
    let userId: Int
    let documents: [VerifyDocumentItem]

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case documents
    }
}

struct VerifyUploadResponse: Decodable {
    let docType: String?
    let status: String?

    enum CodingKeys: String, CodingKey {
        case docType = "doc_type"
        case status
    }
}
