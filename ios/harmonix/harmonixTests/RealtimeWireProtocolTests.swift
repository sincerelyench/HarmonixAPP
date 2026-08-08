import XCTest
@testable import harmonix

private extension FixedWidthInteger {
    var testBigEndianData: Data {
        var value = self.bigEndian
        return Data(bytes: &value, count: MemoryLayout<Self>.size)
    }
}

private extension Data {
    func testInt32BE(at offset: Int) -> Int32 {
        var value: Int32 = 0
        (self as NSData).getBytes(&value, range: NSRange(location: offset, length: 4))
        return Int32(bigEndian: value)
    }

    func testUInt32BE(at offset: Int) -> UInt32 {
        var value: UInt32 = 0
        (self as NSData).getBytes(&value, range: NSRange(location: offset, length: 4))
        return UInt32(bigEndian: value)
    }
}

final class RealtimeWireProtocolTests: XCTestCase {

    func testStreamingASRHandshakeUsesConsoleHeaders() throws {
        let request = try StreamingASRHandshakeRequestBuilder.makeRequest(
            wsURL: "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_async",
            apiKey: "sauc-key",
            resourceID: "volc.seedasr.sauc.duration",
            requestID: "req-123"
        )

        XCTAssertEqual(request.value(forHTTPHeaderField: "X-Api-Key"), "sauc-key")
        XCTAssertNil(request.value(forHTTPHeaderField: "X-Api-Access-Key"))
        XCTAssertNil(request.value(forHTTPHeaderField: "X-Api-App-Key"))
        XCTAssertEqual(request.value(forHTTPHeaderField: "X-Api-Resource-Id"), "volc.seedasr.sauc.duration")
        XCTAssertEqual(request.value(forHTTPHeaderField: "X-Api-Request-Id"), "req-123")
        XCTAssertEqual(request.value(forHTTPHeaderField: "X-Api-Sequence"), "-1")
    }

    // MARK: - Header

    func testFullClientRequestHeaderBytes() throws {
        let jsonPayload = try JSONSerialization.data(withJSONObject: ["dialog": ["bot_name": "test"]])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 1,
            event: 100,
            connectID: nil,
            sessionID: "test-session",
            jsonPayload: jsonPayload
        )

        XCTAssertEqual(frame[0], 0x11, "version=1 header_size=1")
        XCTAssertEqual(frame[1], 0x15, "msg_type=0x1 flags=0x5 (seq+event)")
        XCTAssertEqual(frame[2], 0x10, "ser=0x1(JSON) comp=0x0")
        XCTAssertEqual(frame[3], 0x00, "reserved")
    }

    func testAudioOnlyRequestHeaderBytes() {
        let audio = Data(repeating: 0xAB, count: 640)
        let frame = RealtimeWireProtocol.encodeAudioOnlyRequest(
            sequence: 5,
            sessionID: "audio-session",
            audioData: audio
        )

        XCTAssertEqual(frame[0], 0x11)
        XCTAssertEqual(frame[1], 0x25, "msg_type=0x2 flags=0x5")
        XCTAssertEqual(frame[2], 0x00, "ser=0x0(raw) comp=0x0")
    }

    // MARK: - Sequence Field

    func testFullClientRequestEncodesPositiveSequence() throws {
        let jsonPayload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 42,
            event: 100,
            connectID: nil,
            sessionID: "s",
            jsonPayload: jsonPayload
        )

        let seq = frame.testInt32BE(at: 4)
        XCTAssertEqual(seq, 42)
    }

    func testAudioOnlyRequestEncodesSequence() {
        let frame = RealtimeWireProtocol.encodeAudioOnlyRequest(
            sequence: 7,
            sessionID: "s",
            audioData: Data([0x01, 0x02])
        )

        let seq = frame.testInt32BE(at: 4)
        XCTAssertEqual(seq, 7)
    }

    func testNegativeSequenceFlagEncoding() {
        var data = Data()
        let flags: RealtimeWireProtocol.FrameFlags = .lastNegativeSequence
        let headerByte1 = (RealtimeWireProtocol.MessageType.audioOnlyRequest.rawValue << 4) | flags.rawValue
        data.append(contentsOf: [0x11, headerByte1, 0x00, 0x00])

        XCTAssertEqual(data[1] & 0x0F, 0x03, "flags=lastNegativeSequence (0x03)")
    }

    // MARK: - Event Field

    func testStartSessionEncodesEvent100() throws {
        let jsonPayload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 1,
            event: 100,
            connectID: nil,
            sessionID: "s",
            jsonPayload: jsonPayload
        )

        let event = frame.testInt32BE(at: 8)
        XCTAssertEqual(event, 100)
    }

    func testTaskRequestEncodesEvent200() {
        let frame = RealtimeWireProtocol.encodeAudioOnlyRequest(
            sequence: 1,
            sessionID: "s",
            audioData: Data([0x01])
        )

        let event = frame.testInt32BE(at: 8)
        XCTAssertEqual(event, 200)
    }

    // MARK: - Session ID

    func testSessionIDEncodedAtCorrectOffset() throws {
        let sessionID = "3c791a7d-227a-4446-993b-24f9e302cc98"
        let jsonPayload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 1,
            event: 100,
            connectID: nil,
            sessionID: sessionID,
            jsonPayload: jsonPayload
        )

        let idSizeOffset = 12
        let idSize = frame.testUInt32BE(at: idSizeOffset)
        XCTAssertEqual(idSize, UInt32(sessionID.utf8.count))

        let idStart = idSizeOffset + 4
        let decoded = String(data: frame[idStart..<idStart + Int(idSize)], encoding: .utf8)
        XCTAssertEqual(decoded, sessionID)
    }

    // MARK: - Payload

    func testFullClientRequestPayloadSizeAndContent() throws {
        let payloadText = #"{"dialog":{"bot_name":"合拍语音助手"}}"#
        let jsonPayload = Data(payloadText.utf8)
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 1,
            event: 100,
            connectID: nil,
            sessionID: "s",
            jsonPayload: jsonPayload
        )

        let payloadSizeOffset = frame.count - jsonPayload.count - 4
        let payloadSize = frame.testUInt32BE(at: payloadSizeOffset)
        XCTAssertEqual(Int(payloadSize), jsonPayload.count)

        let payloadEnd = frame.suffix(jsonPayload.count)
        XCTAssertEqual(String(data: payloadEnd, encoding: .utf8), payloadText)
    }

    func testAudioOnlyRequestPayloadPreserved() {
        let audio = Data((0..<640).map { UInt8($0 % 256) })
        let frame = RealtimeWireProtocol.encodeAudioOnlyRequest(
            sequence: 1,
            sessionID: "s",
            audioData: audio
        )

        let recovered = frame.suffix(audio.count)
        XCTAssertEqual(recovered, audio)

        let silent = Data(repeating: 0, count: 320)
        let quiet = pcm16Frame(repeating: 1500, sampleCount: 160)
        let loud = pcm16Frame(repeating: 12000, sampleCount: 160)

        XCTAssertEqual(PlaybackAudioLevel.rawPeak(fromPCM16: silent), 0, accuracy: 0.0001)
        XCTAssertGreaterThan(
            PlaybackAudioLevel.rawPeak(fromPCM16: loud),
            PlaybackAudioLevel.rawPeak(fromPCM16: quiet)
        )

        XCTAssertEqual(OrbEnergyMapping.mapped(0), 0, accuracy: 0.0001)
        XCTAssertGreaterThan(OrbEnergyMapping.mapped(0.08), OrbEnergyMapping.mapped(0.04))
        XCTAssertTrue(OrbEnergyMapping.mapped(0.15) >= 0.99)

        XCTAssertFalse(InterruptDetector.evaluate(frames: 5, threshold: 0.5, minFrames: 15))
        XCTAssertTrue(InterruptDetector.evaluate(frames: 15, threshold: 0.5, minFrames: 15))
    }

    // MARK: - Connect ID (StartConnection event=1)

    func testStartConnectionMatchesOfficialEventOnlyFrame() throws {
        let jsonPayload = Data("{}".utf8)
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 0,
            event: 1,
            connectID: nil,
            sessionID: nil,
            jsonPayload: jsonPayload
        )

        // Official docs: [17 20 16 0 0 0 0 1 0 0 0 2 123 125]
        let official: [UInt8] = [17, 20, 16, 0, 0, 0, 0, 1, 0, 0, 0, 2, 123, 125]
        XCTAssertEqual(Array(frame), official)
        XCTAssertEqual(frame[1], 0x14, "msg_type=0x1 flags=0x04 (event only, no sequence)")
    }

    func testStartConnectionOptionalConnectIDField() throws {
        let connectID = "d1dcd999-9a9e-4ed6-b227-8649e946f6c4"
        let jsonPayload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 0,
            event: 1,
            connectID: connectID,
            sessionID: nil,
            jsonPayload: jsonPayload
        )

        XCTAssertEqual(frame[1] & 0x0F, 0x04, "event-only flags")
        let idSize = frame.testUInt32BE(at: 8)
        XCTAssertEqual(idSize, UInt32(connectID.utf8.count))
        let idStart = 12
        let decodedID = String(data: frame[idStart..<idStart + Int(idSize)], encoding: .utf8)
        XCTAssertEqual(decodedID, connectID)
    }

    // MARK: - Decoding

    func testDecodeFullClientRequestRoundTrip() throws {
        let sessionID = "roundtrip-session"
        let jsonPayload = try JSONSerialization.data(withJSONObject: ["key": "value"])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 3,
            event: 501,
            connectID: nil,
            sessionID: sessionID,
            jsonPayload: jsonPayload
        )

        let packet = try RealtimeWireProtocol.decodeResponse(frame)

        XCTAssertEqual(packet.messageType, .fullClientRequest)
        XCTAssertEqual(packet.sequence, 3)
        XCTAssertEqual(packet.event, 501)
        XCTAssertEqual(packet.sessionID, sessionID)
        XCTAssertNil(packet.connectID)
        XCTAssertEqual(packet.payload, jsonPayload)
    }

    func testDecodeAudioOnlyRequestRoundTrip() throws {
        let sessionID = "audio-session"
        let audio = Data(repeating: 0x42, count: 200)
        let frame = RealtimeWireProtocol.encodeAudioOnlyRequest(
            sequence: 8,
            sessionID: sessionID,
            audioData: audio
        )

        let packet = try RealtimeWireProtocol.decodeResponse(frame)

        XCTAssertEqual(packet.messageType, .audioOnlyRequest)
        XCTAssertEqual(packet.sequence, 8)
        XCTAssertEqual(packet.event, 200)
        XCTAssertEqual(packet.sessionID, sessionID)
        XCTAssertEqual(packet.payload, audio)
    }

    func testDecodeStartConnectionRoundTrip() throws {
        let jsonPayload = try JSONSerialization.data(withJSONObject: [:])
        let frame = RealtimeWireProtocol.encodeFullClientRequest(
            sequence: 0,
            event: 1,
            connectID: "conn-abc-123",
            sessionID: nil,
            jsonPayload: jsonPayload
        )

        let packet = try RealtimeWireProtocol.decodeResponse(frame)
        XCTAssertEqual(packet.event, 1)
        XCTAssertEqual(packet.connectID, "conn-abc-123")
        XCTAssertEqual(packet.payload, jsonPayload)
    }

    func testDecodeOfficialStartConnectionExample() throws {
        let official = Data([17, 20, 16, 0, 0, 0, 0, 1, 0, 0, 0, 2, 123, 125])
        let packet = try RealtimeWireProtocol.decodeResponse(official)
        XCTAssertEqual(packet.event, 1)
        XCTAssertNil(packet.connectID)
        XCTAssertEqual(String(data: packet.payload, encoding: .utf8), "{}")
    }

    // MARK: - Decode Server-like Packets

    func testDecodeTTSSentenceStartResponse() throws {
        var frame = Data()
        frame.append(contentsOf: [0x11, 0x95, 0x10, 0x00])
        let sessionID = "session-abc"
        let sessionBytes = Data(sessionID.utf8)
        let jsonText = #"{"tts_type":"chat_tts_text","text":"你好吗","question_id":"q1","reply_id":"r1"}"#
        let payloadData = Data(jsonText.utf8)

        frame.append(Int32(1).testBigEndianData)
        frame.append(Int32(350).testBigEndianData)
        frame.append(UInt32(sessionBytes.count).testBigEndianData)
        frame.append(sessionBytes)
        frame.append(UInt32(payloadData.count).testBigEndianData)
        frame.append(payloadData)

        let packet = try RealtimeWireProtocol.decodeResponse(frame)

        XCTAssertEqual(packet.messageType, .fullServerResponse)
        XCTAssertEqual(packet.event, 350)
        XCTAssertEqual(packet.sessionID, sessionID)
        XCTAssertEqual(String(data: packet.payload, encoding: .utf8), jsonText)
    }

    func testDecodeASRResponseInterim() throws {
        var frame = Data()
        frame.append(contentsOf: [0x11, 0x95, 0x10, 0x00])
        let sessionID = "asr-session"
        let sessionBytes = Data(sessionID.utf8)
        let jsonText = #"{"results":[{"text":"我今天","is_interim":true}]}"#
        let payloadData = Data(jsonText.utf8)

        frame.append(Int32(1).testBigEndianData)
        frame.append(Int32(451).testBigEndianData)
        frame.append(UInt32(sessionBytes.count).testBigEndianData)
        frame.append(sessionBytes)
        frame.append(UInt32(payloadData.count).testBigEndianData)
        frame.append(payloadData)

        let packet = try RealtimeWireProtocol.decodeResponse(frame)

        XCTAssertEqual(packet.messageType, .fullServerResponse)
        XCTAssertEqual(packet.event, 451)
        XCTAssertEqual(packet.sessionID, sessionID)
        XCTAssertTrue(String(data: packet.payload, encoding: .utf8)!.contains("is_interim"))
    }

    func testDecodeTTSResponseAudioPayload() throws {
        var frame = Data()
        frame.append(contentsOf: [0x11, 0xB4, 0x00, 0x00])
        let sessionID = "3c791a7d-227a-4446-993b-24f9e302cc98"
        let sessionBytes = Data(sessionID.utf8)
        let audioPayload = Data(repeating: 0xAA, count: 2044)

        frame.append(Int32(352).testBigEndianData)
        frame.append(UInt32(sessionBytes.count).testBigEndianData)
        frame.append(sessionBytes)
        frame.append(UInt32(audioPayload.count).testBigEndianData)
        frame.append(audioPayload)

        let packet = try RealtimeWireProtocol.decodeResponse(frame)

        XCTAssertEqual(packet.messageType, .audioOnlyResponse)
        XCTAssertEqual(packet.event, 352)
        XCTAssertEqual(packet.sessionID, sessionID)
        XCTAssertEqual(packet.payload.count, 2044)
        XCTAssertEqual(packet.payload, audioPayload)
    }

    // MARK: - Error Frame

    func testDecodeErrorFrame() throws {
        var frame = Data()
        frame.append(contentsOf: [0x11, 0xF4, 0x00, 0x00])
        let errorCode: Int32 = 45000003
        let sessionID = "err-session"
        let sessionBytes = Data(sessionID.utf8)
        let jsonText = #"{"error":"tts extra is null"}"#
        let payloadData = Data(jsonText.utf8)

        frame.append(errorCode.testBigEndianData)
        frame.append(Int32(153).testBigEndianData)
        frame.append(UInt32(sessionBytes.count).testBigEndianData)
        frame.append(sessionBytes)
        frame.append(UInt32(payloadData.count).testBigEndianData)
        frame.append(payloadData)

        let packet = try RealtimeWireProtocol.decodeResponse(frame)

        XCTAssertEqual(packet.messageType, .error)
        XCTAssertEqual(packet.errorCode, 45000003)
        XCTAssertEqual(packet.event, 153)
        XCTAssertEqual(packet.sessionID, sessionID)
        XCTAssertEqual(packet.errorMessage, "tts extra is null")
    }

    // MARK: - JSON Push (no sequence, event-only) — client-triggered TTS

    func testJsonPushSayHelloEncodesEvent300WithContentPayload() throws {
        let sessionID = "say-hello-session"
        let payloadText = #"{"content":"你好阿星"}"#
        let jsonPayload = Data(payloadText.utf8)
        let frame = RealtimeWireProtocol.encodeJsonPush(
            sessionID: sessionID,
            jsonPayload: jsonPayload,
            event: 300
        )

        XCTAssertEqual(frame[0], 0x11, "version=1 header_size=1")
        XCTAssertEqual(frame[1], 0x14, "msg_type=0x1 flags=0x04 (event only, no seq)")
        XCTAssertEqual(frame[2], 0x10, "ser=0x1(JSON) comp=0x0")
        XCTAssertEqual(frame[3], 0x00, "reserved")

        let event = frame.testInt32BE(at: 4)
        XCTAssertEqual(event, 300)

        let idSizeOffset = 8
        let idSize = frame.testUInt32BE(at: idSizeOffset)
        XCTAssertEqual(idSize, UInt32(sessionID.utf8.count))
        let idStart = idSizeOffset + 4
        let decodedSessionID = String(data: frame[idStart..<idStart + Int(idSize)], encoding: .utf8)
        XCTAssertEqual(decodedSessionID, sessionID)

        let payloadSizeOffset = idStart + Int(idSize)
        let payloadSize = frame.testUInt32BE(at: payloadSizeOffset)
        XCTAssertEqual(Int(payloadSize), jsonPayload.count)

        let decodedPayload = String(data: frame.suffix(jsonPayload.count), encoding: .utf8)
        XCTAssertEqual(decodedPayload, payloadText)
    }

    func testJsonPushSayHelloEmptyPayloadAllowed() throws {
        let sessionID = "empty-session"
        let jsonPayload = Data(#"{"content":""}"#.utf8)
        let frame = RealtimeWireProtocol.encodeJsonPush(
            sessionID: sessionID,
            jsonPayload: jsonPayload,
            event: 300
        )

        let event = frame.testInt32BE(at: 4)
        XCTAssertEqual(event, 300)

        let idSizeOffset = 8
        let idSize = frame.testUInt32BE(at: idSizeOffset)
        XCTAssertEqual(idSize, UInt32(sessionID.utf8.count))
    }

    // MARK: - Decode Guard

    func testDecodeRefusesIncompleteHeader() {
        let short = Data([0x11])
        XCTAssertThrowsError(try RealtimeWireProtocol.decodeResponse(short))
    }

    func testDecodeRefusesUnknownMessageType() {
        var frame = Data()
        frame.append(contentsOf: [0x11, 0x35, 0x00, 0x00])
        let sessionID = "s"
        let sessionBytes = Data(sessionID.utf8)
        let payloadData = Data([0x00, 0x01])
        frame.append(Int32(0).testBigEndianData)
        frame.append(Int32(200).testBigEndianData)
        frame.append(UInt32(sessionBytes.count).testBigEndianData)
        frame.append(sessionBytes)
        frame.append(UInt32(payloadData.count).testBigEndianData)
        frame.append(payloadData)

        XCTAssertThrowsError(try RealtimeWireProtocol.decodeResponse(frame))
    }

    private func pcm16Frame(repeating sample: Int16, sampleCount: Int) -> Data {
        var samples = Array(repeating: sample, count: sampleCount)
        return samples.withUnsafeBytes { Data($0) }
    }
}
