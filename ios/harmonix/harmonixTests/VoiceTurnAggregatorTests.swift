import XCTest

@MainActor
final class VoiceTurnAggregatorTests: XCTestCase {
    func testCompleteTurnReturnsNilWhenUserFinalMissing() {
        let aggregator = VoiceTurnAggregator()

        aggregator.beginIfNeeded()
        aggregator.onAssistantDelta("你好")

        XCTAssertNil(aggregator.completeTurn())
    }

    func testSequenceNumberIncrementsPerCompletedTurn() {
        let aggregator = VoiceTurnAggregator()

        aggregator.onUserFinal("我有点紧张")
        let first = aggregator.completeTurn()

        aggregator.onUserFinal("我还是有点紧张")
        let second = aggregator.completeTurn()

        XCTAssertEqual(first?.sequenceNo, 1)
        XCTAssertEqual(second?.sequenceNo, 2)
    }

    func testAssistantDoneOverridesAccumulatedDeltaText() {
        let aggregator = VoiceTurnAggregator()

        aggregator.onUserFinal("你好")
        aggregator.onAssistantDelta("先")
        aggregator.onAssistantDelta("慢一点")
        aggregator.onAssistantDone("我们先慢一点。")

        let turn = aggregator.completeTurn()

        XCTAssertEqual(turn?.assistantResponseFinal, "我们先慢一点。")
    }

    func testInterruptedFlagIsIncludedInCommitPayload() throws {
        let aggregator = VoiceTurnAggregator()

        aggregator.onUserFinal("你好")
        aggregator.markInterrupted()

        let turn = try XCTUnwrap(aggregator.completeTurn())
        let payload = aggregator.makeCommitPayload(sessionID: "vs_test_1", turn: turn)

        XCTAssertTrue(payload.interrupted)
        XCTAssertEqual(payload.sequenceNo, 1)
    }

    func testLatencyIsPresentOnlyAfterAssistantDeltaArrives() throws {
        let aggregator = VoiceTurnAggregator()

        aggregator.onUserFinal("你好")
        let noAssistantTurn = try XCTUnwrap(aggregator.completeTurn())
        XCTAssertNil(noAssistantTurn.latencyMs)

        aggregator.onUserFinal("再次你好")
        aggregator.onAssistantDelta("收到")
        let withAssistantTurn = try XCTUnwrap(aggregator.completeTurn())
        XCTAssertNotNil(withAssistantTurn.latencyMs)
        XCTAssertGreaterThanOrEqual(withAssistantTurn.latencyMs ?? -1, 0)
    }
}
