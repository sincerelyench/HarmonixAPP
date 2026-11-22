import XCTest
@testable import harmonix

@MainActor
final class AppStoreTests: XCTestCase {

    private func makeStore(defaults: UserDefaults) -> AppStore {
        let api = APIClient()
        let auth = AuthService(api: api)
        api.tokenProvider = { auth.getToken() }
        return AppStore(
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

    private func isolatedDefaults(
        _ function: String = #function
    ) -> (UserDefaults, String) {
        let suiteName = "AppStoreTests-\(function)-\(UUID().uuidString)"
        guard let defaults = UserDefaults(suiteName: suiteName) else {
            fatalError("Expected isolated UserDefaults suite")
        }
        return (defaults, suiteName)
    }

    private func profile(
        nickname: String?,
        stage: String
    ) -> harmonix.UserProfileResponse {
        harmonix.UserProfileResponse(
            id: 101,
            nickname: nickname,
            gender: nil,
            age: nil,
            location: nil,
            occupation: nil,
            avatarUrl: nil,
            verificationStatus: nil,
            onboardingStage: stage,
            traits: []
        )
    }

    // MARK: - History clear (existing behavior)

    func testResetOnboardingProgressAfterHistoryClearKeepsIntroButReopensOnboarding() {
        let (defaults, suiteName) = isolatedDefaults()
        defer { defaults.removePersistentDomain(forName: suiteName) }

        defaults.set("1", forKey: "harmonix_intro_seen")
        defaults.set(true, forKey: "harmonix_onboard_done")
        defaults.set(true, forKey: "harmonix_onboard_review_pending")

        let store = makeStore(defaults: defaults)
        store.extractedTraits = [
            harmonix.UserTraitItem(traitKey: "kindness", traitValue: nil, traitText: "真诚", confidence: 0.9)
        ]

        store.resetOnboardingProgressAfterHistoryClear()

        XCTAssertTrue(store.hasCompletedIntro)
        XCTAssertFalse(store.hasCompletedOnboarding)
        XCTAssertFalse(store.needsOnboardingReview)
        XCTAssertTrue(store.extractedTraits.isEmpty)
        XCTAssertNil(defaults.object(forKey: "harmonix_onboard_done"))
        XCTAssertNil(defaults.object(forKey: "harmonix_onboard_review_pending"))
        XCTAssertEqual(defaults.string(forKey: "harmonix_intro_seen"), "1")
    }

    // MARK: - E1: server stage is authoritative

    func testStageClassifierMapsBackendStages() {
        XCTAssertFalse(AppStore.onboardingStageIndicatesTraitsExtracted("init"))
        XCTAssertFalse(AppStore.onboardingStageIndicatesTraitsExtracted(""))
        XCTAssertTrue(AppStore.onboardingStageIndicatesTraitsExtracted("traits_extracted"))
        XCTAssertTrue(AppStore.onboardingStageIndicatesTraitsExtracted("active"))
        XCTAssertTrue(AppStore.onboardingStageIndicatesTraitsExtracted("confirmed"))
        XCTAssertTrue(AppStore.onboardingStageIndicatesTraitsExtracted("  ACTIVE  "))
    }

    func testSyncResetsCorruptedLocalOnboardingWhenServerStageIsInit() {
        let (defaults, suiteName) = isolatedDefaults()
        defer { defaults.removePersistentDomain(forName: suiteName) }

        // Corrupted/stale local cache claims onboarding + review are done.
        defaults.set("1", forKey: "harmonix_intro_seen")
        defaults.set(true, forKey: "harmonix_onboard_done")
        defaults.set(true, forKey: "harmonix_onboard_review_pending")

        let store = makeStore(defaults: defaults)
        XCTAssertTrue(store.hasCompletedOnboarding)

        // Server is authoritative: stage=init, but a nickname exists (intro done).
        store.syncFlowState(from: profile(nickname: "小航", stage: "init"))

        XCTAssertTrue(store.hasCompletedIntro)
        XCTAssertFalse(store.hasCompletedOnboarding)
        XCTAssertFalse(store.needsOnboardingReview)
        XCTAssertTrue(store.hasSyncedServerStage)
    }

    func testSyncMissingNicknameResetsIntroGate() {
        let (defaults, suiteName) = isolatedDefaults()
        defer { defaults.removePersistentDomain(forName: suiteName) }

        defaults.set("1", forKey: "harmonix_intro_seen")
        let store = makeStore(defaults: defaults)
        XCTAssertTrue(store.hasCompletedIntro)

        store.syncFlowState(from: profile(nickname: nil, stage: "init"))

        XCTAssertFalse(store.hasCompletedIntro)
        XCTAssertNil(defaults.object(forKey: "harmonix_intro_seen"))
    }

    func testSyncActiveStageMarksOnboardingDone() {
        let (defaults, suiteName) = isolatedDefaults()
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let store = makeStore(defaults: defaults)
        store.syncFlowState(from: profile(nickname: "小航", stage: "active"))

        XCTAssertTrue(store.hasCompletedIntro)
        XCTAssertTrue(store.hasCompletedOnboarding)
    }

    func testSyncDoesNotForceReviewWhenOnboardingAlreadyDone() {
        let (defaults, suiteName) = isolatedDefaults()
        defer { defaults.removePersistentDomain(forName: suiteName) }

        // A returning, already-reviewed user: review flag is off locally.
        defaults.set("1", forKey: "harmonix_intro_seen")
        defaults.set(true, forKey: "harmonix_onboard_done")
        defaults.set(false, forKey: "harmonix_onboard_review_pending")

        let store = makeStore(defaults: defaults)
        store.syncFlowState(from: profile(nickname: "小航", stage: "active"))

        XCTAssertTrue(store.hasCompletedOnboarding)
        XCTAssertFalse(store.needsOnboardingReview)
        XCTAssertEqual(store.rootRoute, .main)
    }

    // MARK: - E1: centralized routing

    func testRootRouteDerivation() {
        let (defaults, suiteName) = isolatedDefaults()
        defer { defaults.removePersistentDomain(forName: suiteName) }
        let store = makeStore(defaults: defaults)

        store.isBootstrapped = false
        XCTAssertEqual(store.rootRoute, .loading)

        store.isBootstrapped = true
        store.hasCompletedIntro = false
        XCTAssertEqual(store.rootRoute, .intro)

        store.hasCompletedIntro = true
        store.hasCompletedOnboarding = false
        XCTAssertEqual(store.rootRoute, .onboarding)

        store.hasCompletedOnboarding = true
        store.needsOnboardingReview = true
        XCTAssertEqual(store.rootRoute, .onboardingReview)

        store.needsOnboardingReview = false
        XCTAssertEqual(store.rootRoute, .main)
    }

    func testCompleteOnboardingThenReviewRouting() {
        let (defaults, suiteName) = isolatedDefaults()
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let store = makeStore(defaults: defaults)
        store.isBootstrapped = true
        store.hasCompletedIntro = true

        store.completeOnboarding(with: [])
        XCTAssertEqual(store.rootRoute, .onboardingReview)

        store.completeOnboardingReview()
        XCTAssertEqual(store.rootRoute, .main)
    }
}
