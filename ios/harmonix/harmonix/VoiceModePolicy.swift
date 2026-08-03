import Foundation

enum VoiceModePolicy {
    enum Transport: Equatable {
        case realtime
        case segmented
    }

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

    static func supportsSegmentedFallback(mode: VoiceChatView.Mode) -> Bool {
        mode == .companion || mode == .onboarding
    }

    static func segmentedFallbackCopy(mode: VoiceChatView.Mode) -> String {
        switch mode {
        case .companion, .onboarding:
            return "实时语音暂时不可用。你可以切换到分段语音：录完一段后转成文字，再由 AI 文字回复。"
        case .listeningRecord:
            return "倾听记录暂不支持分段回复模式。"
        }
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
