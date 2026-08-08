import XCTest
@testable import harmonix

/// E1: unit tests for the pure root-routing logic. These exercise the
/// server-authoritative reconciliation and the centralized route derivation
/// without instantiating `AppStore` (which depends on the full networking stack).
final class RootRoutingTests: XCTestCase {

    // MARK: - Stage classifier

    func testStageClassifierMapsBackendStages() {
        XCTAssertFalse(RootRouting.onboardingStageIndicatesTraitsExtracted("init"))
        XCTAssertFalse(RootRouting.onboardingStageIndicatesTraitsExtracted(""))
        XCTAssertTrue(RootRouting.onboardingStageIndicatesTraitsExtracted("traits_extracted"))
        XCTAssertTrue(RootRouting.onboardingStageIndicatesTraitsExtracted("active"))
        XCTAssertTrue(RootRouting.onboardingStageIndicatesTraitsExtracted("confirmed"))
        XCTAssertTrue(RootRouting.onboardingStageIndicatesTraitsExtracted("  ACTIVE  "))
    }

    func testAITabDefaultModeFollowsArchiveCompleteness() {
        XCTAssertEqual(AITabRouting.defaultMode(archiveComplete: false), .archive)
        XCTAssertEqual(AITabRouting.defaultMode(archiveComplete: true), .companion)
        XCTAssertFalse(AITabRouting.isArchiveComplete(onboardingStage: "init"))
        XCTAssertFalse(AITabRouting.isArchiveComplete(onboardingStage: nil))
        XCTAssertTrue(AITabRouting.isArchiveComplete(onboardingStage: "active"))
        XCTAssertTrue(AITabRouting.isArchiveComplete(onboardingStage: "traits_extracted"))
    }

    // MARK: - Server-authoritative reconcile

    func testReconcileInitStageWithNicknameKeepsIntroResetsOnboarding() {
        // Covers corrupted/stale local state: even if the cache claimed onboarding
        // was done, server stage=init must reset the onboarding gate.
        let gates = RootRouting.reconcile(nickname: "小航", onboardingStage: "init")
        XCTAssertTrue(gates.introCompleted)
        XCTAssertFalse(gates.onboardingCompleted)
        XCTAssertTrue(gates.forceReviewPendingOff)
    }

    func testReconcileMissingNicknameResetsIntroGate() {
        let gates = RootRouting.reconcile(nickname: nil, onboardingStage: "init")
        XCTAssertFalse(gates.introCompleted)
        let blank = RootRouting.reconcile(nickname: "   ", onboardingStage: "init")
        XCTAssertFalse(blank.introCompleted)
    }

    func testReconcileActiveStageMarksOnboardingDoneAndDoesNotForceReview() {
        let gates = RootRouting.reconcile(nickname: "小航", onboardingStage: "active")
        XCTAssertTrue(gates.introCompleted)
        XCTAssertTrue(gates.onboardingCompleted)
        XCTAssertFalse(gates.forceReviewPendingOff)
    }

    // MARK: - Centralized route derivation

    func testRouteLoadingUntilBootstrapped() {
        XCTAssertEqual(
            RootRouting.route(
                isBootstrapped: false,
                hasCompletedIntro: true,
                hasCompletedOnboarding: true,
                needsOnboardingReview: false
            ),
            .loading
        )
    }

    func testRouteProgressionThroughGates() {
        XCTAssertEqual(
            RootRouting.route(
                isBootstrapped: true,
                hasCompletedIntro: false,
                hasCompletedOnboarding: false,
                needsOnboardingReview: false
            ),
            .intro
        )
        XCTAssertEqual(
            RootRouting.route(
                isBootstrapped: true,
                hasCompletedIntro: true,
                hasCompletedOnboarding: false,
                needsOnboardingReview: false
            ),
            .onboarding
        )
        XCTAssertEqual(
            RootRouting.route(
                isBootstrapped: true,
                hasCompletedIntro: true,
                hasCompletedOnboarding: true,
                needsOnboardingReview: true
            ),
            .onboardingReview
        )
        XCTAssertEqual(
            RootRouting.route(
                isBootstrapped: true,
                hasCompletedIntro: true,
                hasCompletedOnboarding: true,
                needsOnboardingReview: false
            ),
            .main
        )
    }

    /// Corrupted local state (e.g. review pending while onboarding not done) can no
    /// longer route to an impossible screen: the onboarding gate takes precedence,
    /// and reconcile() would force the review flag off on the next server sync.
    func testRouteOnboardingGateTakesPrecedenceOverStaleReviewFlag() {
        XCTAssertEqual(
            RootRouting.route(
                isBootstrapped: true,
                hasCompletedIntro: true,
                hasCompletedOnboarding: false,
                needsOnboardingReview: true
            ),
            .onboarding
        )
    }
}
