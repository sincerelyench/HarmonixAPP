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

<<<<<<< Updated upstream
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
=======
    /// AI 倾听 / 倾听记录：等用户点「我说完了」再回复，避免短暂停顿就被抢话。
    static func waitsForUserToFinishBeforeAssistantSpeech(mode: VoiceChatView.Mode) -> Bool {
        mode == .onboarding || mode == .listeningRecord
    }

    /// Continuous always-on capture — no push-to-talk mic affordance in the composer.
    static func showsComposerMicButton(mode: VoiceChatView.Mode) -> Bool {
>>>>>>> Stashed changes
        switch mode {
        case .companion:
            return true
        case .onboarding, .listeningRecord:
            return false
        }
    }

    /// 「我说完了」 ends the current user utterance so AI can continue guiding;
    /// it must not dismiss the voice session.
    static func showsFinishedSpeakingControl(mode: VoiceChatView.Mode) -> Bool {
        waitsForUserToFinishBeforeAssistantSpeech(mode: mode)
    }

    /// Doubao ASR end-pointing silence window (ms). Higher = wait longer after pauses.
    static func endSmoothWindowMs(mode: VoiceChatView.Mode) -> Int {
        switch mode {
        case .onboarding:
            return 1800
        case .companion:
            return 1200
        case .listeningRecord:
            return 800
        }
    }

    /// - Parameter archiveCollectionPending: when true, companion/listening open with
    ///   婚恋-directed prompts (matching archive / 画像 not yet established).
    static func assistantOpeningMessage(
        mode: VoiceChatView.Mode,
        onboardingOpeningMessage: String,
        archiveCollectionPending: Bool = false
    ) -> String? {
        switch mode {
        case .companion:
            if archiveCollectionPending {
                return "我在。想先从你对一段关系的期待，或者最近感情里最在意的事聊起——我来带着问。"
            }
            return "我在。想先听听你最近在感情或关系里，哪一件事最牵动情绪？"
        case .onboarding:
            let opening = onboardingOpeningMessage.trimmingCharacters(in: .whitespacesAndNewlines)
            return opening.isEmpty ? "你好，我们开始建立你的档案吧" : opening
        case .listeningRecord:
            if archiveCollectionPending {
                return "我在听。你可以慢慢说说对关系的期待、择偶或感情里的事；说完点「我说完了」，我会帮你整理并反馈。"
            }
            return "我在听。你可以慢慢说，说完点「我说完了」，我会帮你整理并反馈。"
        }
    }
}
