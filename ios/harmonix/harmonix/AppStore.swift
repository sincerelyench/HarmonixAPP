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
    var toast: HXToastData?

    var currentUserID: Int?
    /// From `GET /user/me` (`users.gender`); drives ideal-partner copy.
    var currentUserGender: String?
    /// 本次启动里已经确认过常住城市。进程内有效，下次打开再确认一次。
    var cityConfirmedThisLaunch = false
    var knownLocation: String?
    var hasCompletedIntro: Bool
    var hasCompletedOnboarding: Bool
    var needsOnboardingReview: Bool
    var hasHeartbeat: Bool
    /// Selected bottom tab (temporary 4-tab: AI | 合拍 | 心动 | 我的).
    var selectedMainTab: MainTab = .ai
    var extractedTraits: [UserTraitItem] = []
    var voiceSyncStatus: VoiceSyncStatus = .idle
    var pendingSessionID: String?

    let authService: AuthService
    let userService: UserService
    let onboardService: OnboardService
    let companionService: CompanionService
    let idealGirlfriendService: IdealGirlfriendService
    let improvementService: ImprovementService
    let conversationService: ConversationService
    let speechService: SpeechService
    let voiceControlPlaneClient: VoiceControlPlaneClient
    let matchService: MatchService
    let heartbeatService: HeartbeatService
    let decisionService: DecisionService
    let verifyService: VerifyService
    let aiService: AIService

    private let defaults: UserDefaults
    private let introKey = "harmonix_intro_seen"
    private let onboardKey = "harmonix_onboard_done"
    private let onboardReviewPendingKey = "harmonix_onboard_review_pending"
    private let heartbeatKey = "harmonix_has_heartbeat"
    /// Serializes stale-token recovery so concurrent 401s only re-login once.
    private var authRecoveryTask: Task<Bool, Never>?

    init() {
        self.defaults = .standard
        let api = APIClient()
        let auth = AuthService(api: api)
        api.tokenProvider = { auth.getToken() }

        self.authService = auth
        self.userService = UserService(api: api)
        self.onboardService = OnboardService(api: api)
        self.companionService = CompanionService(api: api)
        self.idealGirlfriendService = IdealGirlfriendService(api: api)
        self.improvementService = ImprovementService(api: api)
        self.conversationService = ConversationService(api: api)
        self.speechService = SpeechService(api: api)
        self.voiceControlPlaneClient = VoiceControlPlaneClient(api: api)
        self.matchService = MatchService(api: api)
        self.heartbeatService = HeartbeatService(api: api)
        self.decisionService = DecisionService(api: api)
        self.verifyService = VerifyService(api: api)
        self.aiService = AIService(api: api)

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
            idealGirlfriendService: IdealGirlfriendService(api: api),
            improvementService: ImprovementService(api: api),
            conversationService: ConversationService(api: api),
            speechService: SpeechService(api: api),
            voiceControlPlaneClient: VoiceControlPlaneClient(api: api),
            matchService: MatchService(api: api),
            heartbeatService: HeartbeatService(api: api),
            decisionService: DecisionService(api: api),
            verifyService: VerifyService(api: api),
            aiService: AIService(api: api)
        )
    }

    init(
        defaults: UserDefaults,
        authService: AuthService,
        userService: UserService,
        onboardService: OnboardService,
        companionService: CompanionService,
        idealGirlfriendService: IdealGirlfriendService,
        improvementService: ImprovementService,
        conversationService: ConversationService,
        speechService: SpeechService,
        voiceControlPlaneClient: VoiceControlPlaneClient,
        matchService: MatchService,
        heartbeatService: HeartbeatService,
        decisionService: DecisionService,
        verifyService: VerifyService,
        aiService: AIService
    ) {
        self.defaults = defaults
        self.authService = authService
        self.userService = userService
        self.onboardService = onboardService
        self.companionService = companionService
        self.idealGirlfriendService = idealGirlfriendService
        self.improvementService = improvementService
        self.conversationService = conversationService
        self.speechService = speechService
        self.voiceControlPlaneClient = voiceControlPlaneClient
        self.matchService = matchService
        self.heartbeatService = heartbeatService
        self.decisionService = decisionService
        self.verifyService = verifyService
        self.aiService = aiService

        hasCompletedIntro = defaults.string(forKey: introKey) == "1"
        hasCompletedOnboarding = defaults.bool(forKey: onboardKey)
        needsOnboardingReview = defaults.bool(forKey: onboardReviewPendingKey)
        hasHeartbeat = defaults.bool(forKey: heartbeatKey)
        currentUserID = authService.getUserID()
    }

    /// Presents a transient toast. Use for non-blocking success / error feedback.
    func showToast(_ message: String, style: HXToastStyle = .success) {
        toast = HXToastData(message: message, style: style)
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

        await refreshProfileState()
        Task { await refreshHeartbeatState() }
    }

    func refreshProfileState() async {
        guard authService.getToken() != nil else { return }

        do {
            let profile = try await userService.me()
            syncFlowState(from: profile)
        } catch APIError.unauthorized {
            let recovered = await recoverAuthSession()
            guard recovered else { return }
            do {
                let profile = try await userService.me()
                syncFlowState(from: profile)
            } catch {
                errorMessage = error.localizedDescription
            }
        } catch {
            // Keep local fallback state when profile sync fails.
        }
    }

    /// Ensures a token exists (dev login if missing). Does not validate it remotely.
    func ensureAuthenticated() async throws {
        if authService.getToken() != nil { return }
        let recovered = await recoverAuthSession()
        guard recovered else { throw APIError.unauthorized }
    }

    /// Runs an authenticated call; on `401`, clears keychain, re-logins once, retries once.
    func withAuthRetry<T>(_ operation: () async throws -> T) async throws -> T {
        try await ensureAuthenticated()
        do {
            return try await operation()
        } catch APIError.unauthorized {
            let recovered = await recoverAuthSession()
            guard recovered else { throw APIError.unauthorized }
            return try await operation()
        }
    }

    /// Clears a stale keychain token and mints a fresh demo session. Concurrent callers share one attempt.
    @discardableResult
    func recoverAuthSession() async -> Bool {
        if let existing = authRecoveryTask {
            return await existing.value
        }

        let task = Task { @MainActor in
            authService.clear()
            currentUserID = nil
            currentUserGender = nil
            do {
                let resp = try await authService.loginDev()
                currentUserID = resp.userId
                return true
            } catch {
                errorMessage = error.localizedDescription
                return false
            }
        }
        authRecoveryTask = task
        let ok = await task.value
        authRecoveryTask = nil
        return ok
    }

    func confirmCity(_ city: String) async {
        do {
            let profile = try await userService.patchMe(
                UserProfilePatch(nickname: nil, gender: nil, age: nil, location: city, occupation: nil)
            )
            cityConfirmedThisLaunch = true
            syncFlowState(from: profile)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func completeIntro(nickname: String, age: Int?, gender: String?, location: String) async {
        do {
            let profile = try await userService.patchMe(
                UserProfilePatch(nickname: nickname, gender: gender, age: age, location: location, occupation: nil)
            )
            cityConfirmedThisLaunch = true
            syncFlowState(from: profile)
        } catch {
            errorMessage = error.localizedDescription
        }
        // Advance locally even if the server patch failed (offline resilience);
        // the next authoritative sync will reconcile against the real profile.
        setIntroCompleted(true)
    }

    func completeOnboarding(with traits: [UserTraitItem]) {
        extractedTraits = traits
        setOnboardingCompleted(true)
        setReviewPending(true)
    }

    func completeOnboardingReview() {
        setReviewPending(false)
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
        setOnboardingCompleted(true)
        setReviewPending(false)
    }

    /// Switch to a seeded demo persona (openid == "\(userID)"). Resets local
    /// flow cache and re-bootstraps so 合拍 / 心动 reflect that user's matches.
    func switchDemoUser(_ userID: Int) async {
        resetLocalSession()
        UserDefaults.standard.set(String(userID), forKey: AuthService.demoOpenIDKey)
        await bootstrap()
    }
    #endif

    func setHasHeartbeat(_ value: Bool) {
        defaults.set(value, forKey: heartbeatKey)
        hasHeartbeat = value
    }

    /// Switch to the dedicated 心动 tab (after both sides confirm heartbeat).
    func selectHeartbeatTab() {
        selectedMainTab = .heartbeat
    }

    /// Active heartbeat matches (`GET /heartbeat/matches`, at most one).
    /// When one exists, the 合拍 tab is hidden until the heartbeat ends.
    func refreshHeartbeatState() async {
        guard authService.getToken() != nil else {
            setHasHeartbeat(false)
            return
        }

        do {
            let response = try await heartbeatService.listMatches()
            setHasHeartbeat(!response.matches.isEmpty)
        } catch {
            // Keep last known state when refresh fails.
        }
    }

    // MARK: - Routing (E1: server stage is the source of truth, local is cache)

    /// Centralized root routing decision derived from the flow gates.
    var rootRoute: RootRoute {
        RootRouting.route(
            isBootstrapped: isBootstrapped,
            hasCompletedIntro: hasCompletedIntro,
            hasCompletedOnboarding: hasCompletedOnboarding,
            needsOnboardingReview: needsOnboardingReview
        )
    }

    private func setIntroCompleted(_ value: Bool) {
        if value {
            defaults.set("1", forKey: introKey)
        } else {
            defaults.removeObject(forKey: introKey)
        }
        hasCompletedIntro = value
    }

    private func setOnboardingCompleted(_ value: Bool) {
        defaults.set(value, forKey: onboardKey)
        hasCompletedOnboarding = value
    }

    private func setReviewPending(_ value: Bool) {
        defaults.set(value, forKey: onboardReviewPendingKey)
        needsOnboardingReview = value
    }

    /// Reconcile the local routing cache against the authoritative server profile.
    ///
    /// E1: the server's `onboarding_stage` (plus whether a nickname exists) is the
    /// single source of truth for the Intro and 引导 routing gates. Local
    /// UserDefaults is only a fast-paint cache, so here we overwrite it in BOTH
    /// directions — a stale or corrupted local flag can no longer strand the user
    /// on the wrong screen. This covers cold start, history clear, re-login, and
    /// multi-device conflicts (whichever device syncs last wins, matching server).
    func syncFlowState(from profile: UserProfileResponse) {
        let gates = RootRouting.reconcile(
            nickname: profile.nickname,
            onboardingStage: profile.onboardingStage
        )

        currentUserGender = profile.gender
        knownLocation = profile.location
        setIntroCompleted(gates.introCompleted)
        setOnboardingCompleted(gates.onboardingCompleted)

        // The review screen is a client-only sub-step with no server stage. It can
        // only be pending once onboarding is actually complete; if the server says
        // onboarding is not done (e.g. account reset / history cleared elsewhere),
        // force the flag off so it can never block routing.
        if gates.forceReviewPendingOff {
            setReviewPending(false)
        }
    }

    // MARK: - Account session lifecycle

    /// Clears the local session and routes back to a fresh start.
    ///
    /// Auth is dev-only (no real login screen yet), so logging out drops the
    /// stored token + cached flow flags and re-bootstraps, which mints a fresh
    /// demo identity and lands the user on Intro.
    func logout() async {
        resetLocalSession()
        await bootstrap()
    }

    /// Permanently deletes the account on the server, then resets local session.
    func deleteAccount() async {
        do {
            try await userService.deleteAccount()
        } catch {
            errorMessage = error.localizedDescription
            return
        }
        resetLocalSession()
        await bootstrap()
    }

    private func resetLocalSession() {
        authService.clear()
        currentUserID = nil
        currentUserGender = nil
        knownLocation = nil
        cityConfirmedThisLaunch = false
        extractedTraits = []
        pendingSessionID = nil
        setIntroCompleted(false)
        setOnboardingCompleted(false)
        setReviewPending(false)
        setHasHeartbeat(false)
        isBootstrapped = false
    }
}
