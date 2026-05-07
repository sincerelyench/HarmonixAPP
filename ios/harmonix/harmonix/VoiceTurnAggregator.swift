import Foundation

struct PendingVoiceTurn {
    let turnID: String
    let sequenceNo: Int
    let userTranscriptFinal: String
    let assistantResponseFinal: String?
    let interrupted: Bool
    let startedAt: Date
    let endedAt: Date
    let latencyMs: Int?
}

@MainActor
final class VoiceTurnAggregator {
    private var sequenceNo = 0
    private var turnID: String?
    private var startedAt: Date?
    private var userFinal: String = ""
    private var assistantText: String = ""
    private var interrupted = false
    private var firstAssistantTokenAt: Date?
    private var userFinalAt: Date?

    func resetAll() {
        sequenceNo = 0
        resetCurrentTurn()
    }

    func setSequenceBase(_ value: Int) {
        sequenceNo = max(0, value)
    }

    func beginIfNeeded() {
        if turnID == nil {
            turnID = UUID().uuidString
            startedAt = Date()
            userFinal = ""
            assistantText = ""
            interrupted = false
            firstAssistantTokenAt = nil
            userFinalAt = nil
        }
    }

    func onUserFinal(_ text: String) {
        beginIfNeeded()
        userFinal = text.trimmingCharacters(in: .whitespacesAndNewlines)
        userFinalAt = Date()
    }

    func onAssistantDelta(_ chunk: String) {
        beginIfNeeded()
        if firstAssistantTokenAt == nil, !chunk.isEmpty {
            firstAssistantTokenAt = Date()
        }
        assistantText += chunk
    }

    func onAssistantDone(_ text: String) {
        beginIfNeeded()
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty {
            assistantText = trimmed
        }
    }

    func markInterrupted() {
        beginIfNeeded()
        interrupted = true
    }

    func completeTurn() -> PendingVoiceTurn? {
        guard let turnID, let startedAt else { return nil }
        let userText = userFinal.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !userText.isEmpty else {
            resetCurrentTurn()
            return nil
        }

        sequenceNo += 1
        let assistantFinal = assistantText.trimmingCharacters(in: .whitespacesAndNewlines)
        let latencyMs = computeLatencyMs()
        let pending = PendingVoiceTurn(
            turnID: turnID,
            sequenceNo: sequenceNo,
            userTranscriptFinal: userText,
            assistantResponseFinal: assistantFinal.isEmpty ? nil : assistantFinal,
            interrupted: interrupted,
            startedAt: startedAt,
            endedAt: Date(),
            latencyMs: latencyMs
        )
        resetCurrentTurn()
        return pending
    }

    func makeCommitPayload(sessionID: String, turn: PendingVoiceTurn, providerName: String = "doubao-realtime") -> VoiceTurnCommitRequest {
        let providerMeta: [String: AnyEncodableValue]? = turn.latencyMs.map { [
            "provider": AnyEncodableValue(providerName),
            "latency_ms": AnyEncodableValue($0),
        ] }
        return VoiceTurnCommitRequest(
            sessionID: sessionID,
            turnID: turn.turnID,
            sequenceNo: turn.sequenceNo,
            userTranscriptFinal: turn.userTranscriptFinal,
            assistantResponseFinal: turn.assistantResponseFinal,
            interrupted: turn.interrupted,
            startedAt: Self.iso8601(turn.startedAt),
            endedAt: Self.iso8601(turn.endedAt),
            providerMeta: providerMeta
        )
    }

    private func computeLatencyMs() -> Int? {
        guard let userFinalAt, let firstAssistantTokenAt else { return nil }
        return max(0, Int(firstAssistantTokenAt.timeIntervalSince(userFinalAt) * 1000))
    }

    private func resetCurrentTurn() {
        turnID = nil
        startedAt = nil
        userFinal = ""
        assistantText = ""
        interrupted = false
        firstAssistantTokenAt = nil
        userFinalAt = nil
    }

    private static func iso8601(_ date: Date) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.string(from: date)
    }
}
