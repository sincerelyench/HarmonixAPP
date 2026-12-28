import Foundation

enum StreamingASRHandshakeRequestBuilder {
    enum BuildError: Error {
        case invalidURL(String)
    }

    static func makeRequest(wsURL: String, apiKey: String, resourceID: String, requestID: String) throws -> URLRequest {
        guard let url = URL(string: wsURL) else {
            throw BuildError.invalidURL(wsURL)
        }

        var request = URLRequest(url: url)
        request.timeoutInterval = 15
        request.setValue(apiKey, forHTTPHeaderField: "X-Api-Key")
        request.setValue(resourceID, forHTTPHeaderField: "X-Api-Resource-Id")
        request.setValue(requestID, forHTTPHeaderField: "X-Api-Request-Id")
        request.setValue("-1", forHTTPHeaderField: "X-Api-Sequence")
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
    let occupation: String?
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
    let occupation: String?
    let avatarUrl: String?
    let verificationStatus: String?
    let onboardingStage: String
    let traits: [UserTraitItem]
    /// 建档原话写成的人格画像。缺省为空，旧接口也能解码。
    let personalityPortrait: String? = nil

    enum CodingKeys: String, CodingKey {
        case id
        case nickname
        case gender
        case age
        case location
        case occupation
        case avatarUrl = "avatar_url"
        case verificationStatus = "verification_status"
        case onboardingStage = "onboarding_stage"
        case traits
        case personalityPortrait = "personality_portrait"
    }
}

struct AvatarUploadResponse: Decodable {
    let avatarUrl: String

    enum CodingKeys: String, CodingKey {
        case avatarUrl = "avatar_url"
    }
}

struct FeedbackTagsResponse: Decodable {
    let tags: [String]
}

struct RelationshipProfilePatch: Encodable {
    let selfProfile: [String]?
    let idealPartnerProfile: [String]?
    let relationshipPriorities: [String]?
    let growthPlan: [String]?

    enum CodingKeys: String, CodingKey {
        case selfProfile = "self_profile"
        case idealPartnerProfile = "ideal_partner_profile"
        case relationshipPriorities = "relationship_priorities"
        case growthPlan = "growth_plan"
    }
}

struct RelationshipProfileResponse: Decodable {
    let userId: Int
    let selfProfile: [String]
    let idealPartnerProfile: [String]
    let relationshipPriorities: [String]
    let growthPlan: [String]
    let source: String
    let updatedAt: String?

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case selfProfile = "self_profile"
        case idealPartnerProfile = "ideal_partner_profile"
        case relationshipPriorities = "relationship_priorities"
        case growthPlan = "growth_plan"
        case source
        case updatedAt = "updated_at"
    }
}

/// Account-level notification + privacy toggles (我的 → 设置).
struct UserSettingsResponse: Decodable {
    let userId: Int
    let notifyNewMatch: Bool
    let notifyMessage: Bool
    let notifySystem: Bool
    let privacyDiscoverable: Bool
    let privacyShowAvatarToUnmatched: Bool
    let privacyShowOnlineStatus: Bool
    let updatedAt: String?

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case notifyNewMatch = "notify_new_match"
        case notifyMessage = "notify_message"
        case notifySystem = "notify_system"
        case privacyDiscoverable = "privacy_discoverable"
        case privacyShowAvatarToUnmatched = "privacy_show_avatar_to_unmatched"
        case privacyShowOnlineStatus = "privacy_show_online_status"
        case updatedAt = "updated_at"
    }
}

struct UserSettingsPatch: Encodable {
    var notifyNewMatch: Bool?
    var notifyMessage: Bool?
    var notifySystem: Bool?
    var privacyDiscoverable: Bool?
    var privacyShowAvatarToUnmatched: Bool?
    var privacyShowOnlineStatus: Bool?

    enum CodingKeys: String, CodingKey {
        case notifyNewMatch = "notify_new_match"
        case notifyMessage = "notify_message"
        case notifySystem = "notify_system"
        case privacyDiscoverable = "privacy_discoverable"
        case privacyShowAvatarToUnmatched = "privacy_show_avatar_to_unmatched"
        case privacyShowOnlineStatus = "privacy_show_online_status"
    }
}

/// C2: a recent AI-detected cognitive update (trait-refresh candidate) surfaced
/// in the AI Tab so the user can see how the system's understanding is evolving.
struct TraitRefreshCandidateItem: Decodable, Identifiable {
    let id: Int
    let sessionId: String
    let sourceMode: String
    let traitKey: String
    let proposedValueText: String?
    let proposedValueNumber: Double?
    let confidence: Double
    let evidenceSnippet: String
    let status: String
    let firstSeenAt: String
    let lastSeenAt: String
    let updatedAt: String

    enum CodingKeys: String, CodingKey {
        case id
        case sessionId = "session_id"
        case sourceMode = "source_mode"
        case traitKey = "trait_key"
        case proposedValueText = "proposed_value_text"
        case proposedValueNumber = "proposed_value_number"
        case confidence
        case evidenceSnippet = "evidence_snippet"
        case status
        case firstSeenAt = "first_seen_at"
        case lastSeenAt = "last_seen_at"
        case updatedAt = "updated_at"
    }
}

struct TraitRefreshCandidateListResponse: Decodable {
    let userId: Int
    let total: Int
    let candidates: [TraitRefreshCandidateItem]

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case total
        case candidates
    }
}

struct TraitRefreshActionResponse: Decodable {
    let id: Int
    let status: String
}

// MARK: - AI auxiliary (daily question + discover topics)

struct DailyQuestionResponse: Decodable {
    let question: String
    let questionId: String
    let answered: Bool
    let userAnswer: String?

    enum CodingKeys: String, CodingKey {
        case question
        case questionId = "question_id"
        case answered
        case userAnswer = "user_answer"
    }
}

struct DailyQuestionAnswerResponse: Decodable {
    let questionId: String
    let reflection: String

    enum CodingKeys: String, CodingKey {
        case questionId = "question_id"
        case reflection
    }
}

struct DiscoverTopic: Decodable, Identifiable {
    let id: String
    let text: String
    let category: String
    let prompt: String
}

struct DiscoverTopicsResponse: Decodable {
    let topics: [DiscoverTopic]
    let timeSlot: String

    enum CodingKeys: String, CodingKey {
        case topics
        case timeSlot = "time_slot"
    }
}

// MARK: - Memory insights

struct MemoryRecord: Decodable, Identifiable {
    let id: Int
    let userId: Int
    let matchId: Int?
    let layer: String
    let memoryType: String
    let name: String
    let description: String
    let source: String
    let confidence: Double
    let createdAt: String
    let updatedAt: String
    let lastValidatedAt: String?
    let expiresAt: String?

    enum CodingKeys: String, CodingKey {
        case id
        case userId = "user_id"
        case matchId = "match_id"
        case layer
        case memoryType = "memory_type"
        case name
        case description
        case source
        case confidence
        case createdAt = "created_at"
        case updatedAt = "updated_at"
        case lastValidatedAt = "last_validated_at"
        case expiresAt = "expires_at"
    }
}

struct MemoryListResponse: Decodable {
    let userId: Int
    let total: Int
    let memories: [MemoryRecord]

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case total
        case memories
    }
}

// MARK: - Chat coaching

struct ChatSuggestResponse: Decodable {
    let suggestion: String
    let contextMessageCount: Int

    enum CodingKeys: String, CodingKey {
        case suggestion
        case contextMessageCount = "context_message_count"
    }
}

struct OnboardInsight: Decodable, Equatable, Identifiable {
    let topic: String
    let dimension: String
    let text: String

    var id: String { "\(topic):\(text)" }
}

enum FlexibleOnboardInsights {
    static func decode<C: CodingKey>(
        from container: KeyedDecodingContainer<C>,
        forKey key: C
    ) -> [OnboardInsight] {
        if let objects = try? container.decode([OnboardInsight].self, forKey: key) {
            return objects
        }
        if let strings = try? container.decode([String].self, forKey: key) {
            return strings.compactMap { raw in
                let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                guard !trimmed.isEmpty else { return nil }
                return OnboardInsight(topic: "", dimension: trimmed, text: trimmed)
            }
        }
        return []
    }

    static func decodeIfPresent<C: CodingKey>(
        from container: KeyedDecodingContainer<C>,
        forKey key: C
    ) -> [OnboardInsight]? {
        guard container.contains(key) else { return nil }
        if (try? container.decodeNil(forKey: key)) == true { return nil }
        return decode(from: container, forKey: key)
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
    let insights: [OnboardInsight]
    let canExtract: Bool
    let phase: String
    let messageCount: Int
    let history: [HistoryItem]

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case openingMessage = "opening_message"
        case coveredTopics = "covered_topics"
        case insights
        case canExtract = "can_extract"
        case phase
        case messageCount = "message_count"
        case history
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        sessionId = try container.decode(String.self, forKey: .sessionId)
        openingMessage = try container.decode(String.self, forKey: .openingMessage)
        coveredTopics = try container.decode([String].self, forKey: .coveredTopics)
        insights = FlexibleOnboardInsights.decode(from: container, forKey: .insights)
        canExtract = try container.decode(Bool.self, forKey: .canExtract)
        phase = try container.decode(String.self, forKey: .phase)
        messageCount = try container.decode(Int.self, forKey: .messageCount)
        history = try container.decode([HistoryItem].self, forKey: .history)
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
    let insights: [OnboardInsight]?
    let canExtract: Bool
    let phase: String
    let messageCount: Int

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case openingMessage = "opening_message"
        case coveredTopics = "covered_topics"
        case insights
        case canExtract = "can_extract"
        case phase
        case messageCount = "message_count"
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        sessionID = try container.decode(String.self, forKey: .sessionID)
        openingMessage = try container.decode(String.self, forKey: .openingMessage)
        coveredTopics = try container.decode([String].self, forKey: .coveredTopics)
        insights = FlexibleOnboardInsights.decodeIfPresent(from: container, forKey: .insights)
        canExtract = try container.decode(Bool.self, forKey: .canExtract)
        phase = try container.decode(String.self, forKey: .phase)
        messageCount = try container.decode(Int.self, forKey: .messageCount)
    }
}

struct VoiceOnboardingMetaPayload: Decodable {
    let coveredTopics: [String]?
    let insights: [OnboardInsight]?
    let canExtract: Bool?
    let phase: String?
    let messageCount: Int?

    enum CodingKeys: String, CodingKey {
        case coveredTopics = "covered_topics"
        case insights
        case canExtract = "can_extract"
        case phase
        case messageCount = "message_count"
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        coveredTopics = try container.decodeIfPresent([String].self, forKey: .coveredTopics)
        insights = FlexibleOnboardInsights.decodeIfPresent(from: container, forKey: .insights)
        canExtract = try container.decodeIfPresent(Bool.self, forKey: .canExtract)
        phase = try container.decodeIfPresent(String.self, forKey: .phase)
        messageCount = try container.decodeIfPresent(Int.self, forKey: .messageCount)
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
    let coveredTopics: [String]?
    let canExtract: Bool?

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case turnID = "turn_id"
        case accepted
        case extractionStatus = "extraction_status"
        case memoryVersion = "memory_version"
        case coveredTopics = "covered_topics"
        case canExtract = "can_extract"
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
    let conversationContext: VoiceConversationContextPayload?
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
        case conversationContext = "conversation_context"
        case turns
    }
}

struct VoiceTextTurnRequest: Encodable {
    let sessionID: String
    let text: String
    let turnID: String

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case text
        case turnID = "turn_id"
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
    let insights: [OnboardInsight]?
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
    let insights: [OnboardInsight]?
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
        case insights
        case canExtract = "can_extract"
        case phase
        case messageCount = "message_count"
        case sessionId = "session_id"
        case turnId = "turn_id"
        case assistantMessage = "assistant_message"
        case memoryVersion = "memory_version"
        case onboardingMeta = "onboarding_meta"
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        type = try container.decode(String.self, forKey: .type)
        text = try container.decodeIfPresent(String.self, forKey: .text)
        message = try container.decodeIfPresent(String.self, forKey: .message)
        coveredTopics = try container.decodeIfPresent([String].self, forKey: .coveredTopics)
        insights = FlexibleOnboardInsights.decodeIfPresent(from: container, forKey: .insights)
        canExtract = try container.decodeIfPresent(Bool.self, forKey: .canExtract)
        phase = try container.decodeIfPresent(String.self, forKey: .phase)
        messageCount = try container.decodeIfPresent(Int.self, forKey: .messageCount)
        sessionId = try container.decodeIfPresent(String.self, forKey: .sessionId)
        turnId = try container.decodeIfPresent(String.self, forKey: .turnId)
        assistantMessage = try container.decodeIfPresent(String.self, forKey: .assistantMessage)
        memoryVersion = try container.decodeIfPresent(Int.self, forKey: .memoryVersion)
        onboardingMeta = try container.decodeIfPresent(VoiceOnboardingMetaPayload.self, forKey: .onboardingMeta)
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

struct CandidateProfile: Decodable {
    let nickname: String?
    let age: Int?
    let occupation: String?
    let location: String?
    let photoURL: String?
    let photoPresentationLabel: String?
    let distanceLabel: String?
    let verificationStatus: String
    let matchedPreferences: [String]
    let riskFlags: [String]

    var isVerified: Bool { verificationStatus == "verified" }

    enum CodingKeys: String, CodingKey {
        case nickname
        case age
        case occupation
        case location
        case photoURL = "photo_url"
        case photoPresentationLabel = "photo_presentation_label"
        case distanceLabel = "distance_label"
        case verificationStatus = "verification_status"
        case matchedPreferences = "matched_preferences"
        case riskFlags = "risk_flags"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        nickname = try c.decodeIfPresent(String.self, forKey: .nickname)
        age = try c.decodeIfPresent(Int.self, forKey: .age)
        occupation = try c.decodeIfPresent(String.self, forKey: .occupation)
        location = try c.decodeIfPresent(String.self, forKey: .location)
        photoURL = try c.decodeIfPresent(String.self, forKey: .photoURL)
        photoPresentationLabel = try c.decodeIfPresent(String.self, forKey: .photoPresentationLabel)
        distanceLabel = try c.decodeIfPresent(String.self, forKey: .distanceLabel)
        verificationStatus = try c.decodeIfPresent(String.self, forKey: .verificationStatus) ?? "unverified"
        matchedPreferences = try c.decodeIfPresent([String].self, forKey: .matchedPreferences) ?? []
        riskFlags = try c.decodeIfPresent([String].self, forKey: .riskFlags) ?? []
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
    let profile: CandidateProfile?
    let confirmedByMe: Bool
    let declinedByMe: Bool
    let photoUnlocked: Bool
    let chatRequestedByMe: Bool

    enum CodingKeys: String, CodingKey {
        case id
        case candidateUserId = "candidate_user_id"
        case score
        case status
        case scoreBreakdown = "score_breakdown"
        case aiReasonText = "ai_reason_text"
        case interestPriority = "interest_priority"
        case waitDeadline = "wait_deadline"
        case profile
        case confirmedByMe = "confirmed_by_me"
        case declinedByMe = "declined_by_me"
        case photoUnlocked = "photo_unlocked"
        case chatRequestedByMe = "chat_requested_by_me"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(Int.self, forKey: .id)
        candidateUserId = try c.decode(Int.self, forKey: .candidateUserId)
        score = try c.decode(Double.self, forKey: .score)
        status = try c.decode(String.self, forKey: .status)
        scoreBreakdown = try c.decodeIfPresent([String: Double].self, forKey: .scoreBreakdown) ?? [:]
        aiReasonText = try c.decodeIfPresent(String.self, forKey: .aiReasonText)
        interestPriority = try c.decodeIfPresent(Int.self, forKey: .interestPriority)
        waitDeadline = try c.decodeIfPresent(String.self, forKey: .waitDeadline)
        profile = try c.decodeIfPresent(CandidateProfile.self, forKey: .profile)
        confirmedByMe = try c.decodeIfPresent(Bool.self, forKey: .confirmedByMe) ?? false
        declinedByMe = try c.decodeIfPresent(Bool.self, forKey: .declinedByMe) ?? false
        photoUnlocked = try c.decodeIfPresent(Bool.self, forKey: .photoUnlocked) ?? false
        chatRequestedByMe = try c.decodeIfPresent(Bool.self, forKey: .chatRequestedByMe) ?? false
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
    let profile: CandidateProfile?

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case requesterUserId = "requester_user_id"
        case score
        case aiReasonText = "ai_reason_text"
        case status
        case waitDeadline = "wait_deadline"
        case profile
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

struct ExpressedInterestItem: Decodable, Identifiable {
    var id: Int { matchId }

    let matchId: Int
    let targetUserId: Int
    let score: Double?
    let aiReasonText: String?
    let status: String
    let waitDeadline: String?
    let otherConfirmed: Bool
    let otherDeclined: Bool
    let seenByOther: Bool
    let rejectionReason: String?
    let profile: CandidateProfile?

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case targetUserId = "target_user_id"
        case score
        case aiReasonText = "ai_reason_text"
        case status
        case waitDeadline = "wait_deadline"
        case otherConfirmed = "other_confirmed"
        case otherDeclined = "other_declined"
        case seenByOther = "seen_by_other"
        case rejectionReason = "rejection_reason"
        case profile
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        matchId = try c.decode(Int.self, forKey: .matchId)
        targetUserId = try c.decode(Int.self, forKey: .targetUserId)
        score = try c.decodeIfPresent(Double.self, forKey: .score)
        aiReasonText = try c.decodeIfPresent(String.self, forKey: .aiReasonText)
        status = try c.decode(String.self, forKey: .status)
        waitDeadline = try c.decodeIfPresent(String.self, forKey: .waitDeadline)
        otherConfirmed = try c.decodeIfPresent(Bool.self, forKey: .otherConfirmed) ?? false
        otherDeclined = try c.decodeIfPresent(Bool.self, forKey: .otherDeclined) ?? false
        seenByOther = try c.decodeIfPresent(Bool.self, forKey: .seenByOther) ?? false
        rejectionReason = try c.decodeIfPresent(String.self, forKey: .rejectionReason)
        profile = try c.decodeIfPresent(CandidateProfile.self, forKey: .profile)
    }
}

struct ExpressedInterestsResponse: Decodable {
    let userId: Int
    let expressed: [ExpressedInterestItem]

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case expressed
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

struct MatchBillingPlanInfo: Decodable, Identifiable {
    var id: String { code }
    let code: String
    let priceYuan: Double
    let title: String
    let subtitle: String
    let refundPromise: Bool
    let coversMatchUse: Bool

    enum CodingKeys: String, CodingKey {
        case code
        case priceYuan = "price_yuan"
        case title
        case subtitle
        case refundPromise = "refund_promise"
        case coversMatchUse = "covers_match_use"
    }
}

struct MatchBillingCatalogResponse: Decodable {
    let currency: String
    let paymentMode: String
    let paymentLabel: String
    let plans: [MatchBillingPlanInfo]
    let perActionPriceYuan: Double

    enum CodingKeys: String, CodingKey {
        case currency
        case paymentMode = "payment_mode"
        case paymentLabel = "payment_label"
        case plans
        case perActionPriceYuan = "per_action_price_yuan"
    }
}

struct MatchBillingStatusResponse: Decodable {
    let hasActiveCoverage: Bool
    let activePlan: String?
    let activePlanTitle: String?
    let refundPromise: Bool
    let refundStatus: String
    let perActionPriceYuan: Double
    let paymentLabel: String?
    let notice: String?
    let unlockedCandidateIds: [Int]
    let extraMatchSlots: Int

    enum CodingKeys: String, CodingKey {
        case hasActiveCoverage = "has_active_coverage"
        case activePlan = "active_plan"
        case activePlanTitle = "active_plan_title"
        case refundPromise = "refund_promise"
        case refundStatus = "refund_status"
        case perActionPriceYuan = "per_action_price_yuan"
        case paymentLabel = "payment_label"
        case notice
        case unlockedCandidateIds = "unlocked_candidate_ids"
        case extraMatchSlots = "extra_match_slots"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        hasActiveCoverage = try c.decodeIfPresent(Bool.self, forKey: .hasActiveCoverage) ?? false
        activePlan = try c.decodeIfPresent(String.self, forKey: .activePlan)
        activePlanTitle = try c.decodeIfPresent(String.self, forKey: .activePlanTitle)
        refundPromise = try c.decodeIfPresent(Bool.self, forKey: .refundPromise) ?? false
        refundStatus = try c.decodeIfPresent(String.self, forKey: .refundStatus) ?? "none"
        perActionPriceYuan = try c.decodeIfPresent(Double.self, forKey: .perActionPriceYuan) ?? 10
        paymentLabel = try c.decodeIfPresent(String.self, forKey: .paymentLabel)
        notice = try c.decodeIfPresent(String.self, forKey: .notice)
        unlockedCandidateIds = try c.decodeIfPresent([Int].self, forKey: .unlockedCandidateIds) ?? []
        extraMatchSlots = try c.decodeIfPresent(Int.self, forKey: .extraMatchSlots) ?? 0
    }
}

struct MatchBillingPurchasePlanRequest: Encodable {
    let planCode: String
    let confirm: Bool

    enum CodingKeys: String, CodingKey {
        case planCode = "plan_code"
        case confirm
    }
}

struct MatchBillingPurchaseActionRequest: Encodable {
    let action: String
    let confirm: Bool
    let candidateUserId: Int?

    enum CodingKeys: String, CodingKey {
        case action
        case confirm
        case candidateUserId = "candidate_user_id"
    }
}

struct MatchBillingPurchasePlanResponse: Decodable {
    let ok: Bool
    let notice: String
    let status: MatchBillingStatusResponse
}

struct MatchBillingPurchaseActionResponse: Decodable {
    let ok: Bool
    let notice: String
    let photoUnlocked: Bool?
    let status: MatchBillingStatusResponse

    enum CodingKeys: String, CodingKey {
        case ok
        case notice
        case photoUnlocked = "photo_unlocked"
        case status
    }
}

struct MatchPreferencesPatch: Encodable {
    let minAge: Int?
    let maxAge: Int?
    let preferredGender: String?
    let preferredLocations: [String]?
    let dealbreakers: [String]?
    let priorityTags: [String]?

    enum CodingKeys: String, CodingKey {
        case minAge = "min_age"
        case maxAge = "max_age"
        case preferredGender = "preferred_gender"
        case preferredLocations = "preferred_locations"
        case dealbreakers
        case priorityTags = "priority_tags"
    }
}

struct MatchPreferencesResponse: Decodable {
    let userId: Int
    let minAge: Int?
    let maxAge: Int?
    let preferredGender: String?
    let preferredLocations: [String]
    let dealbreakers: [String]
    let priorityTags: [String]
    let updatedAt: String?

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case minAge = "min_age"
        case maxAge = "max_age"
        case preferredGender = "preferred_gender"
        case preferredLocations = "preferred_locations"
        case dealbreakers
        case priorityTags = "priority_tags"
        case updatedAt = "updated_at"
    }
}

struct HeartbeatMatchItem: Decodable, Identifiable {
    var id: Int { matchId }

    let matchId: Int
    let peerUserId: Int
    let peerNickname: String?
    let status: String
    let lastMessage: String?
    let lastMessageAt: String?

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case peerUserId = "peer_user_id"
        case peerNickname = "peer_nickname"
        case status
        case lastMessage = "last_message"
        case lastMessageAt = "last_message_at"
    }
}

struct HeartbeatMatchListResponse: Decodable {
    let userId: Int
    let matches: [HeartbeatMatchItem]

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case matches
    }
}

struct HeartbeatMessageItem: Decodable, Identifiable {
    let id: Int
    let matchId: Int
    let senderUserId: Int
    let content: String
    let createdAt: String
    let readAt: String?

    enum CodingKeys: String, CodingKey {
        case id
        case matchId = "match_id"
        case senderUserId = "sender_user_id"
        case content
        case createdAt = "created_at"
        case readAt = "read_at"
    }
}

struct HeartbeatMessageListResponse: Decodable {
    let matchId: Int
    let messages: [HeartbeatMessageItem]

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case messages
    }
}

struct HeartbeatEndRequest: Encodable {
    let reason: String
}

struct HeartbeatEndResponse: Decodable {
    let matchId: Int
    let status: String
    let closeReason: String
    let harmonyTabVisible: Bool

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case status
        case closeReason = "close_reason"
        case harmonyTabVisible = "harmony_tab_visible"
    }
}

struct HarmonyChatStateResponse: Decodable {
    let matchId: Int
    let status: String
    let chatOpen: Bool
    let notice: String

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case status
        case chatOpen = "chat_open"
        case notice
    }
}

struct HarmonyChatMessageItem: Decodable, Identifiable {
    let id: Int
    let matchId: Int
    let senderUserId: Int
    let content: String

    enum CodingKeys: String, CodingKey {
        case id
        case matchId = "match_id"
        case senderUserId = "sender_user_id"
        case content
    }
}

struct HarmonyChatMessageListResponse: Decodable {
    let matchId: Int
    let messages: [HarmonyChatMessageItem]
    let notice: String

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case messages
        case notice
    }
}

struct HarmonyChatSendRequest: Encodable {
    let content: String
}

struct HeartbeatMessageRequest: Encodable {
    let content: String
}

struct HeartbeatMessageResponse: Decodable {
    let message: HeartbeatMessageItem
}

struct HeartbeatAISuggestionRequest: Encodable {
    let intent: String
    let draft: String?
}

struct HeartbeatAISuggestionResponse: Decodable {
    let matchId: Int
    let intent: String?
    let suggestion: String
    let source: String

    enum CodingKeys: String, CodingKey {
        case matchId = "match_id"
        case intent
        case suggestion
        case source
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

struct AuthStoredFile: Decodable, Identifiable {
    let id: String
    let name: String
    let kind: String?
}

struct AuthenticitySlot: Decodable, Identifiable {
    var id: String { key }
    let key: String
    let label: String
    let accept: String
    let docType: String
    let present: Bool
    let fileName: String
    let action: String
    let guide: String
    let files: [AuthStoredFile]?

    enum CodingKeys: String, CodingKey {
        case key, label, accept, present, action, guide, files
        case docType = "doc_type"
        case fileName = "file_name"
    }
}

struct AuthenticitySection: Decodable, Identifiable {
    let id: String
    let title: String
    let summary: String
    let status: String
    let steps: [String]
    let submit: [String]
    let exampleTitle: String
    let exampleLines: [String]
    let exampleNote: String
    let photoCount: Int?
    let photoMax: Int?
    let slots: [AuthenticitySlot]

    enum CodingKeys: String, CodingKey {
        case id, title, summary, status, steps, submit, slots
        case exampleTitle = "example_title"
        case exampleLines = "example_lines"
        case exampleNote = "example_note"
        case photoCount = "photo_count"
        case photoMax = "photo_max"
    }
}

struct AuthenticityCatalogResponse: Decodable {
    let sections: [AuthenticitySection]
}

struct VerifyUploadResponse: Decodable {
    let docType: String?
    let status: String?

    enum CodingKeys: String, CodingKey {
        case docType = "doc_type"
        case status
    }
}

// MARK: - Ideal girlfriend + improvement tasks

struct IdealGirlfriendPortraitGrounding: Decodable {
    let selfProfile: [String]
    let idealPartnerProfile: [String]
    let relationshipPriorities: [String]
    let traitHighlights: [String]
    let source: String?

    enum CodingKeys: String, CodingKey {
        case selfProfile = "self_profile"
        case idealPartnerProfile = "ideal_partner_profile"
        case relationshipPriorities = "relationship_priorities"
        case traitHighlights = "trait_highlights"
        case source
    }

    init(
        selfProfile: [String] = [],
        idealPartnerProfile: [String] = [],
        relationshipPriorities: [String] = [],
        traitHighlights: [String] = [],
        source: String? = nil
    ) {
        self.selfProfile = selfProfile
        self.idealPartnerProfile = idealPartnerProfile
        self.relationshipPriorities = relationshipPriorities
        self.traitHighlights = traitHighlights
        self.source = source
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        selfProfile = try c.decodeIfPresent([String].self, forKey: .selfProfile) ?? []
        idealPartnerProfile = try c.decodeIfPresent([String].self, forKey: .idealPartnerProfile) ?? []
        relationshipPriorities = try c.decodeIfPresent([String].self, forKey: .relationshipPriorities) ?? []
        traitHighlights = try c.decodeIfPresent([String].self, forKey: .traitHighlights) ?? []
        source = try c.decodeIfPresent(String.self, forKey: .source)
    }

    var hasPersonalitySource: Bool {
        if !idealPartnerProfile.isEmpty || !relationshipPriorities.isEmpty { return true }
        return !selfProfile.isEmpty && !traitHighlights.isEmpty
    }

    var sourceLine: String {
        var bits: [String] = []
        if !idealPartnerProfile.isEmpty {
            bits.append("理想对象：\(idealPartnerProfile.prefix(4).joined(separator: "、"))")
        }
        if !relationshipPriorities.isEmpty {
            bits.append("优先级：\(relationshipPriorities.prefix(3).joined(separator: "、"))")
        }
        if !selfProfile.isEmpty {
            bits.append("沟通画像：\(selfProfile.prefix(3).joined(separator: "、"))")
        }
        return bits.joined(separator: " · ")
    }
}

struct IdealGirlfriendProfileResponse: Decodable {
    let userId: Int
    let description: String
    let personalityTags: [String]
    let personalityText: String
    let photoUrl: String?
    let ready: Bool
    let portrait: IdealGirlfriendPortraitGrounding
    let suggestedPersonalityTags: [String]
    let suggestedPersonalityText: String
    let suggestedDescription: String
    let effectivePersonalityTags: [String]
    let effectivePersonalityText: String
    let effectiveDescription: String
    let personalityFromPortrait: Bool

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case description
        case personalityTags = "personality_tags"
        case personalityText = "personality_text"
        case photoUrl = "photo_url"
        case ready
        case portrait
        case suggestedPersonalityTags = "suggested_personality_tags"
        case suggestedPersonalityText = "suggested_personality_text"
        case suggestedDescription = "suggested_description"
        case effectivePersonalityTags = "effective_personality_tags"
        case effectivePersonalityText = "effective_personality_text"
        case effectiveDescription = "effective_description"
        case personalityFromPortrait = "personality_from_portrait"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        userId = try c.decode(Int.self, forKey: .userId)
        description = try c.decodeIfPresent(String.self, forKey: .description) ?? ""
        personalityTags = try c.decodeIfPresent([String].self, forKey: .personalityTags) ?? []
        personalityText = try c.decodeIfPresent(String.self, forKey: .personalityText) ?? ""
        photoUrl = try c.decodeIfPresent(String.self, forKey: .photoUrl)
        ready = try c.decodeIfPresent(Bool.self, forKey: .ready) ?? false
        portrait = try c.decodeIfPresent(IdealGirlfriendPortraitGrounding.self, forKey: .portrait)
            ?? IdealGirlfriendPortraitGrounding()
        suggestedPersonalityTags = try c.decodeIfPresent([String].self, forKey: .suggestedPersonalityTags) ?? []
        suggestedPersonalityText = try c.decodeIfPresent(String.self, forKey: .suggestedPersonalityText) ?? ""
        suggestedDescription = try c.decodeIfPresent(String.self, forKey: .suggestedDescription) ?? ""
        effectivePersonalityTags = try c.decodeIfPresent([String].self, forKey: .effectivePersonalityTags) ?? []
        effectivePersonalityText = try c.decodeIfPresent(String.self, forKey: .effectivePersonalityText) ?? ""
        effectiveDescription = try c.decodeIfPresent(String.self, forKey: .effectiveDescription) ?? ""
        personalityFromPortrait = try c.decodeIfPresent(Bool.self, forKey: .personalityFromPortrait) ?? false
    }
}

struct IdealGirlfriendProfilePut: Encodable {
    let description: String
    let personalityTags: [String]
    let personalityText: String
    let photoUrl: String?
    let applyPortrait: Bool

    enum CodingKeys: String, CodingKey {
        case description
        case personalityTags = "personality_tags"
        case personalityText = "personality_text"
        case photoUrl = "photo_url"
        case applyPortrait = "apply_portrait"
    }
}

struct IdealGirlfriendPhotoUploadResponse: Decodable {
    let photoUrl: String
    let profile: IdealGirlfriendProfileResponse

    enum CodingKeys: String, CodingKey {
        case photoUrl = "photo_url"
        case profile
    }
}

struct IdealGirlfriendSessionResponse: Decodable {
    let sessionId: String
    let messageCount: Int
    let history: [IdealGirlfriendHistoryItem]
    let openingMessage: String?
    let profileReady: Bool
    let photoUrl: String?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case messageCount = "message_count"
        case history
        case openingMessage = "opening_message"
        case profileReady = "profile_ready"
        case photoUrl = "photo_url"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        sessionId = try c.decode(String.self, forKey: .sessionId)
        messageCount = try c.decodeIfPresent(Int.self, forKey: .messageCount) ?? 0
        history = try c.decodeIfPresent([IdealGirlfriendHistoryItem].self, forKey: .history) ?? []
        openingMessage = try c.decodeIfPresent(String.self, forKey: .openingMessage)
        profileReady = try c.decodeIfPresent(Bool.self, forKey: .profileReady) ?? false
        photoUrl = try c.decodeIfPresent(String.self, forKey: .photoUrl)
    }
}

struct IdealGirlfriendHistoryItem: Decodable {
    let role: String
    let content: String
}

struct IdealGirlfriendChatRequest: Encodable {
    let message: String
    let sessionId: String?

    enum CodingKeys: String, CodingKey {
        case message
        case sessionId = "session_id"
    }
}

struct ImprovementTaskItem: Decodable, Identifiable, Hashable {
    let id: String
    let title: String
    let detail: String?
    var status: String
    var feedback: String?
    let completedAt: Double?

    enum CodingKeys: String, CodingKey {
        case id, title, detail, status, feedback
        case completedAt = "completed_at"
    }
}

struct ImprovementProgressInfo: Decodable, Hashable {
    let total: Int
    let done: Int
    let pending: Int
    let partial: Int?
    let blocked: Int?
}

struct ImprovementSessionResponse: Decodable {
    let sessionId: String
    let phase: String
    let messageCount: Int
    let proposedFocus: [ImprovementFocusItem]
    let planItems: [String]
    let modules: [JSONValue]?
    let tasks: [ImprovementTaskItem]?
    let rationale: String?
    let howToExecute: String?
    let expectedOutcomes: [String]?
    let progress: ImprovementProgressInfo?
    let history: [IdealGirlfriendHistoryItem]
    let openingMessage: String?
    let todayTasks: [ImprovementTaskItem]?
    let dayIndex: Int?
    let dailyBrief: String?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case phase
        case messageCount = "message_count"
        case proposedFocus = "proposed_focus"
        case planItems = "plan_items"
        case modules
        case tasks
        case rationale
        case howToExecute = "how_to_execute"
        case expectedOutcomes = "expected_outcomes"
        case progress
        case history
        case openingMessage = "opening_message"
        case todayTasks = "today_tasks"
        case dayIndex = "day_index"
        case dailyBrief = "daily_brief"
    }
}

struct ImprovementFocusItem: Decodable, Hashable {
    let key: String
    let title: String
    let reason: String
}

struct ImprovementConfirmRequest: Encodable {
    let sessionId: String
    let selectedKeys: [String]?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case selectedKeys = "selected_keys"
    }
}

struct ImprovementDraftRequest: Encodable {
    let sessionId: String
    let selectedKeys: [String]?
    let force: Bool
    let userFocus: String?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case selectedKeys = "selected_keys"
        case force
        case userFocus = "user_focus"
    }
}

struct ImprovementTaskUpdateRequest: Encodable {
    let sessionId: String
    let status: String?
    let feedback: String?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case status
        case feedback
    }
}

struct ImprovementTaskUpdateResponse: Decodable {
    let sessionId: String
    let phase: String
    let tasks: [ImprovementTaskItem]
    let progress: ImprovementProgressInfo
    let task: ImprovementTaskItem
    let todayTasks: [ImprovementTaskItem]?
    let dayIndex: Int?
    let dailyBrief: String?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case phase
        case tasks
        case progress
        case task
        case todayTasks = "today_tasks"
        case dayIndex = "day_index"
        case dailyBrief = "daily_brief"
    }
}

struct ImprovementConfirmResponse: Decodable {
    let sessionId: String
    let phase: String
    let planItems: [String]?
    let tasks: [ImprovementTaskItem]?
    let rationale: String?
    let howToExecute: String?
    let expectedOutcomes: [String]?
    let progress: ImprovementProgressInfo?
    let openingMessage: String?
    let todayTasks: [ImprovementTaskItem]?
    let dayIndex: Int?
    let dailyBrief: String?

    enum CodingKeys: String, CodingKey {
        case sessionId = "session_id"
        case phase
        case planItems = "plan_items"
        case tasks
        case rationale
        case howToExecute = "how_to_execute"
        case expectedOutcomes = "expected_outcomes"
        case progress
        case openingMessage = "opening_message"
        case todayTasks = "today_tasks"
        case dayIndex = "day_index"
        case dailyBrief = "daily_brief"
    }
}
