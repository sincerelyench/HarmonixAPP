import Foundation

enum RealtimeEngineEvent: Sendable {
    case connectionStarted
    case connectionFailed(error: String)
    case connectionFinished

    case sessionStarted(dialogID: String?)
    case sessionFinished
    case sessionFailed(error: String)

    case asrPartial(text: String)
    case asrFinal(text: String)
    case asrEnded

    case assistantTextDelta(content: String)
    case assistantTextDone

    case sentenceStart(text: String)
    case sentenceEnd
    case audioData(Data)
    case audioEnded

    case usageResponse(inputTextTokens: Int, inputAudioTokens: Int, outputTextTokens: Int, outputAudioTokens: Int)

    case debugTrace(String)
    case error(code: Int, message: String)
}
