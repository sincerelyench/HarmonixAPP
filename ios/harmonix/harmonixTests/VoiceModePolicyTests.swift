import XCTest

@testable import harmonix

final class VoiceModePolicyTests: XCTestCase {
    func testOnboardingDoesNotUseStreamingASR() {
        XCTAssertFalse(VoiceModePolicy.usesStreamingASR(mode: .onboarding))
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

    func testSegmentedFallbackOnlySupportsReplyModes() {
        XCTAssertTrue(VoiceModePolicy.supportsSegmentedFallback(mode: .companion))
        XCTAssertTrue(VoiceModePolicy.supportsSegmentedFallback(mode: .onboarding))
        XCTAssertFalse(VoiceModePolicy.supportsSegmentedFallback(mode: .listeningRecord))
    }

    func testSegmentedFallbackCopyExplainsNonRealtimeBehavior() {
        let copy = VoiceModePolicy.segmentedFallbackCopy(mode: .companion)
        XCTAssertTrue(copy.contains("分段语音"))
        XCTAssertTrue(copy.contains("文字回复"))
    }

    func testCompanionUsesAssistantOpeningInsteadOfFakeUserText() {
        XCTAssertEqual(
            VoiceModePolicy.assistantOpeningMessage(mode: .companion, onboardingOpeningMessage: ""),
            "我在，你可以从任何想聊的事开始说。"
        )
    }

    func testOnboardingUsesBackendOpeningWhenPresent() {
        XCTAssertEqual(
            VoiceModePolicy.assistantOpeningMessage(mode: .onboarding, onboardingOpeningMessage: "  我们从最近的状态开始聊吧。  "),
            "我们从最近的状态开始聊吧。"
        )
    }

    func testOnboardingFallsBackToDefaultOpeningWhenBackendOpeningMissing() {
        XCTAssertEqual(
            VoiceModePolicy.assistantOpeningMessage(mode: .onboarding, onboardingOpeningMessage: "   "),
            "你好，我们开始建立你的档案吧"
        )
    }

    func testListeningRecordDoesNotAutoSpeakOpening() {
        XCTAssertNil(VoiceModePolicy.assistantOpeningMessage(mode: .listeningRecord, onboardingOpeningMessage: "任意值"))
    }

}
