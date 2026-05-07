import Foundation
import Observation

enum VoiceSyncStatus: Equatable {
    case idle
    case syncing
    case succeeded
    case failed(String)
}

@MainActor
@Observable
final class AppStore {
    var isBootstrapped = false
    var isBusy = false
    var errorMessage: String?

    var currentUserID: Int?
    var hasCompletedIntro: Bool
    var hasCompletedOnboarding: Bool
    var needsOnboardingReview: Bool
    var hasHeartbeat: Bool
    var extractedTraits: [UserTraitItem] = []
    var voiceSyncStatus: VoiceSyncStatus = .idle
    var pendingSessionID: String?

    let authService: AuthService
    let userService: UserService
    let onboardService: OnboardService
    let companionService: CompanionService
    let conversationService: ConversationService
    let speechService: SpeechService
    let voiceControlPlaneClient: VoiceControlPlaneClient
    let matchService: MatchService
    let decisionService: DecisionService
    let verifyService: VerifyService

    private let defaults: UserDefaults
    private let introKey = "harmonix_intro_seen"
    private let onboardKey = "harmonix_onboard_done"
    private let onboardReviewPendingKey = "harmonix_onboard_review_pending"
    private let heartbeatKey = "harmonix_has_heartbeat"

    init() {
        self.defaults = .standard
        let api = APIClient()
        let auth = AuthService(api: api)
        api.tokenProvider = { auth.getToken() }

        self.authService = auth
        self.userService = UserService(api: api)
        self.onboardService = OnboardService(api: api)
        self.companionService = CompanionService(api: api)
        self.conversationService = ConversationService(api: api)
        self.speechService = SpeechService(api: api)
        self.voiceControlPlaneClient = VoiceControlPlaneClient(api: api)
        self.matchService = MatchService(api: api)
        self.decisionService = DecisionService(api: api)
        self.verifyService = VerifyService(api: api)

        hasCompletedIntro = defaults.string(forKey: introKey) == "1"
        hasCompletedOnboarding = defaults.bool(forKey: onboardKey)
        needsOnboardingReview = defaults.bool(forKey: onboardReviewPendingKey)
        hasHeartbeat = defaults.bool(forKey: heartbeatKey)
        currentUserID = auth.getUserID()
    }

    convenience init(defaults: UserDefaults) {
        let api = APIClient()
        let auth = AuthService(api: api)
        api.tokenProvider = { auth.getToken() }

        self.init(
            defaults: defaults,
            authService: auth,
            userService: UserService(api: api),
            onboardService: OnboardService(api: api),
            companionService: CompanionService(api: api),
            conversationService: ConversationService(api: api),
            speechService: SpeechService(api: api),
            voiceControlPlaneClient: VoiceControlPlaneClient(api: api),
            matchService: MatchService(api: api),
            decisionService: DecisionService(api: api),
            verifyService: VerifyService(api: api)
        )
    }

    init(
        defaults: UserDefaults,
        authService: AuthService,
        userService: UserService,
        onboardService: OnboardService,
        companionService: CompanionService,
        conversationService: ConversationService,
        speechService: SpeechService,
        voiceControlPlaneClient: VoiceControlPlaneClient,
        matchService: MatchService,
        decisionService: DecisionService,
        verifyService: VerifyService
    ) {
        self.defaults = defaults
        self.authService = authService
        self.userService = userService
        self.onboardService = onboardService
        self.companionService = companionService
        self.conversationService = conversationService
        self.speechService = speechService
        self.voiceControlPlaneClient = voiceControlPlaneClient
        self.matchService = matchService
        self.decisionService = decisionService
        self.verifyService = verifyService

        hasCompletedIntro = defaults.string(forKey: introKey) == "1"
        hasCompletedOnboarding = defaults.bool(forKey: onboardKey)
        needsOnboardingReview = defaults.bool(forKey: onboardReviewPendingKey)
        hasHeartbeat = defaults.bool(forKey: heartbeatKey)
        currentUserID = authService.getUserID()
    }

    func bootstrap() async {
        guard !isBootstrapped else { return }
        isBusy = true
        defer {
            isBusy = false
            isBootstrapped = true
        }

        if authService.getToken() == nil {
            do {
                let resp = try await authService.loginDev()
                currentUserID = resp.userId
            } catch {
                errorMessage = error.localizedDescription
            }
        }

        Task { await refreshHeartbeatState() }
    }

    func completeIntro(nickname: String, age: Int?, gender: String?) async {
        do {
            _ = try await userService.patchMe(
                UserProfilePatch(nickname: nickname, gender: gender, age: age, location: nil)
            )
        } catch {
            errorMessage = error.localizedDescription
        }
        defaults.set("1", forKey: introKey)
        hasCompletedIntro = true
    }

    func completeOnboarding(with traits: [UserTraitItem]) {
        extractedTraits = traits
        defaults.set(true, forKey: onboardKey)
        defaults.set(true, forKey: onboardReviewPendingKey)
        hasCompletedOnboarding = true
        needsOnboardingReview = true
    }

    func completeOnboardingReview() {
        defaults.set(false, forKey: onboardReviewPendingKey)
        needsOnboardingReview = false
    }

    func resetOnboardingProgressAfterHistoryClear() {
        defaults.removeObject(forKey: onboardKey)
        defaults.removeObject(forKey: onboardReviewPendingKey)
        hasCompletedOnboarding = false
        needsOnboardingReview = false
        extractedTraits = []
    }

    #if DEBUG
    func skipOnboardingForDebug() {
        defaults.set(true, forKey: onboardKey)
        defaults.set(false, forKey: onboardReviewPendingKey)
        hasCompletedOnboarding = true
        needsOnboardingReview = false
    }
    #endif

    func setHasHeartbeat(_ value: Bool) {
        defaults.set(value, forKey: heartbeatKey)
        hasHeartbeat = value
    }

    func refreshHeartbeatState() async {
        guard authService.getToken() != nil else {
            setHasHeartbeat(false)
            return
        }

        do {
            let response = try await matchService.getMatches()
            let has = response.matches.contains { $0.status == "heartbeat" }
            setHasHeartbeat(has)
        } catch {
            // Keep last known state when refresh fails.
        }
    }
}
