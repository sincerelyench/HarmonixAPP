import Foundation

enum VoiceModePolicy {
    static func usesStreamingASR(mode: VoiceChatView.Mode) -> Bool {
        switch mode {
        case .companion, .onboarding:
            return false
        case .listeningRecord:
            return true
        }
    }

    static func usesPulsingUserOrb(mode: VoiceChatView.Mode) -> Bool {
        mode == .onboarding
    }

    static func assistantOpeningMessage(mode: VoiceChatView.Mode, onboardingOpeningMessage: String) -> String? {
        switch mode {
        case .companion:
            return "我在，你可以从任何想聊的事开始说。"
        case .onboarding:
            let opening = onboardingOpeningMessage.trimmingCharacters(in: .whitespacesAndNewlines)
            return opening.isEmpty ? "你好，我们开始建立你的档案吧" : opening
        case .listeningRecord:
            return nil
        }
    }
}
