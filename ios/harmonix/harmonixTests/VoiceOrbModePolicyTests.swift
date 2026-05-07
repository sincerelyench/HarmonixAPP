import XCTest

final class VoiceOrbModePolicyTests: XCTestCase {
    func testEngineStartEntersUserActiveMode() {
        XCTAssertEqual(
            VoiceOrbModePolicy.reduce(current: .idle, event: .engineStarted),
            .userActive
        )
    }

    func testAssistantPlaybackEntersAssistantMode() {
        XCTAssertEqual(
            VoiceOrbModePolicy.reduce(current: .userActive, event: .assistantPlaybackStarted),
            .assistantActive
        )
    }

    func testUserSpeechOverridesAssistantMode() {
        XCTAssertEqual(
            VoiceOrbModePolicy.reduce(current: .assistantActive, event: .userSpeaking),
            .userActive
        )
    }

    func testAssistantPlaybackFinishedReturnsToUserMode() {
        XCTAssertEqual(
            VoiceOrbModePolicy.reduce(current: .assistantActive, event: .assistantPlaybackFinished),
            .userActive
        )
    }

    func testResetReturnsIdle() {
        XCTAssertEqual(
            VoiceOrbModePolicy.reduce(current: .assistantActive, event: .reset),
            .idle
        )
    }

    func testErrorReturnsErrorMode() {
        XCTAssertEqual(
            VoiceOrbModePolicy.reduce(current: .assistantActive, event: .error),
            .error
        )
    }
}
