import XCTest

@testable import harmonix

final class VoiceModePolicyTests: XCTestCase {
    func testOnboardingUsesStreamingASR() {
        XCTAssertTrue(VoiceModePolicy.usesStreamingASR(mode: .onboarding))
    }

    func testListeningRecordUsesStreamingASR() {
        XCTAssertTrue(VoiceModePolicy.usesStreamingASR(mode: .listeningRecord))
    }

    func testCompanionDoesNotUseStreamingASR() {
        XCTAssertFalse(VoiceModePolicy.usesStreamingASR(mode: .companion))
    }

    func testOnlyOnboardingUsesPulsingUserOrb() {
        XCTAssertTrue(VoiceModePolicy.usesPulsingUserOrb(mode: .onboarding))
        XCTAssertFalse(VoiceModePolicy.usesPulsingUserOrb(mode: .companion))
        XCTAssertFalse(VoiceModePolicy.usesPulsingUserOrb(mode: .listeningRecord))
    }
}
