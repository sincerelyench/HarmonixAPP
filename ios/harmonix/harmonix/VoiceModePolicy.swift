import Foundation

enum VoiceModePolicy {
    static func usesStreamingASR(mode: VoiceChatView.Mode) -> Bool {
        switch mode {
        case .companion:
            return false
        case .listeningRecord, .onboarding:
            return true
        }
    }

    static func usesPulsingUserOrb(mode: VoiceChatView.Mode) -> Bool {
        mode == .onboarding
    }
}
