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

    func testCompanionUsesDirectedOpeningWhenArchiveCollectionPending() {
        XCTAssertEqual(
            VoiceModePolicy.assistantOpeningMessage(
                mode: .companion,
                onboardingOpeningMessage: "",
                archiveCollectionPending: true
            ),
            "我在。想先从你最近的生活节奏，或者你对一段关系的期待聊起，都可以。"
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
        XCTAssertEqual(
            VoiceModePolicy.assistantOpeningMessage(mode: .listeningRecord, onboardingOpeningMessage: "任意值"),
            "我在听。停一下我就接，你也可以随时开口。"
        )
    }

    func testOnboardingWaitsForUserToFinishBeforeAssistantSpeech() {
        XCTAssertFalse(VoiceModePolicy.waitsForUserToFinishBeforeAssistantSpeech(mode: .onboarding))
        XCTAssertFalse(VoiceModePolicy.waitsForUserToFinishBeforeAssistantSpeech(mode: .companion))
        XCTAssertFalse(VoiceModePolicy.waitsForUserToFinishBeforeAssistantSpeech(mode: .listeningRecord))
    }

    func testComposerMicHiddenInContinuousListeningModes() {
        XCTAssertFalse(VoiceModePolicy.showsComposerMicButton(mode: .onboarding))
        XCTAssertFalse(VoiceModePolicy.showsComposerMicButton(mode: .listeningRecord))
        XCTAssertTrue(VoiceModePolicy.showsComposerMicButton(mode: .companion))
    }

    func testFinishedSpeakingControlOnlyInOnboardingListeningMode() {
        XCTAssertFalse(VoiceModePolicy.showsFinishedSpeakingControl(mode: .onboarding))
        XCTAssertFalse(VoiceModePolicy.showsFinishedSpeakingControl(mode: .companion))
        XCTAssertFalse(VoiceModePolicy.showsFinishedSpeakingControl(mode: .listeningRecord))
    }

    func testOnboardingUsesLongerEndSmoothWindow() {
        XCTAssertEqual(VoiceModePolicy.endSmoothWindowMs(mode: .onboarding), 700)
        XCTAssertEqual(VoiceModePolicy.endSmoothWindowMs(mode: .companion), 700)
        XCTAssertEqual(VoiceModePolicy.endSmoothWindowMs(mode: .listeningRecord), 700)
    }

}
