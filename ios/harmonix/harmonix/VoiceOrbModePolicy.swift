import Foundation

enum VoiceOrbMode: Equatable {
    case idle
    case userActive
    case assistantActive
    case error
}

enum VoiceOrbEvent {
    case engineStarted
    case userListening
    case userSpeaking
    case assistantPlaybackStarted
    case assistantPlaybackFinished
    case error
    case reset
}

enum VoiceOrbModePolicy {
    static func reduce(current: VoiceOrbMode, event: VoiceOrbEvent) -> VoiceOrbMode {
        switch event {
        case .engineStarted, .userListening, .userSpeaking:
            return .userActive
        case .assistantPlaybackStarted:
            return .assistantActive
        case .assistantPlaybackFinished:
            return .userActive
        case .error:
            return .error
        case .reset:
            return .idle
        }
    }
}
