import XCTest
@testable import harmonix

@MainActor
final class AppStoreTests: XCTestCase {
    func testResetOnboardingProgressAfterHistoryClearKeepsIntroButReopensOnboarding() {
        let suiteName = "AppStoreTests-\(UUID().uuidString)"
        guard let defaults = UserDefaults(suiteName: suiteName) else {
            XCTFail("Expected isolated UserDefaults suite")
            return
        }
        defer { defaults.removePersistentDomain(forName: suiteName) }

        defaults.set("1", forKey: "harmonix_intro_seen")
        defaults.set(true, forKey: "harmonix_onboard_done")
        defaults.set(true, forKey: "harmonix_onboard_review_pending")

        let api = APIClient()
        let auth = AuthService(api: api)
        api.tokenProvider = { auth.getToken() }
        let store = AppStore(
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

        store.extractedTraits = [
            UserTraitItem(category: "优势", key: "kindness", value: "真诚", confidence: 0.9)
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
}
