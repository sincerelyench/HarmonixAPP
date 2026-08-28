import AudioToolbox
import AVFoundation
import Foundation

final class RealtimeAudioPlayer {

    private let engine = AVAudioEngine()
    private let playerNode = AVAudioPlayerNode()

    /// Doubao realtime TTS contract when requesting `pcm_s16le`.
    private let sourceSampleRate: Double = 24000
    private let captureRate: Double = 16000

    private let sourceFormat = AVAudioFormat(
        commonFormat: .pcmFormatInt16,
        sampleRate: 24000,
        channels: 1,
        interleaved: true
    )!

    private var playerFormat: AVAudioFormat?
    private var playbackConverter: AVAudioConverter?

    private(set) var isRunning = false
    private(set) var hasBufferedAudio = false
    private(set) var scheduledCount = 0

    var onPlaybackFinished: (() -> Void)?
    var onPlaybackLevel: ((Float) -> Void)?
    var onAudioCaptured: ((Data) -> Void)?
    var onDebugLog: ((String) -> Void)?

    private var captureConverter: AVAudioConverter?
    private var routeChangeObserver: NSObjectProtocol?
    private var pendingSourceBytes = Data()

    func start() throws {
        guard !engine.isRunning else { return }

        try configureAudioSession()
        startObservingRouteChanges()

        // Enable voice processing before graph connect so node formats settle.
        try enableVoiceProcessing()

        // Keep player at Doubao TTS rate (24 kHz Float32). Mixer/VP resamples to
        // hardware. Never schedule raw Int16 into playerNode.outputFormat after VP
        // (usually Float32@48k) — that yields static/noise.
        guard let floatFormat = AVAudioFormat(
            commonFormat: .pcmFormatFloat32,
            sampleRate: sourceSampleRate,
            channels: 1,
            interleaved: false
        ) else {
            throw RealtimeAudioPlayerError.badFormat
        }

        playerFormat = floatFormat
        playbackConverter = AVAudioConverter(from: sourceFormat, to: floatFormat)
        pendingSourceBytes.removeAll(keepingCapacity: true)

        engine.attach(playerNode)
        engine.connect(playerNode, to: engine.mainMixerNode, format: floatFormat)

        engine.prepare()
        try engine.start()
        playerNode.play()
        isRunning = true
        log("[audio] playback_format sr=\(Int(sourceSampleRate)) common=float32 source_pcm_s16le=\(Int(sourceSampleRate))")
        emitDebugSnapshot(context: "engine_started")
    }

    func startCapture() throws {
        guard isRunning else { throw RealtimeAudioPlayerError.notStarted }

        let inputNode = engine.inputNode
        let inputFormat = inputNode.outputFormat(forBus: 0)

        guard let captureFormat = AVAudioFormat(
            commonFormat: .pcmFormatInt16,
            sampleRate: captureRate,
            channels: 1,
            interleaved: false
        ) else {
            throw RealtimeAudioPlayerError.badFormat
        }

        captureConverter = AVAudioConverter(from: inputFormat, to: captureFormat)

        inputNode.installTap(onBus: 0, bufferSize: 1024, format: inputFormat) { [weak self] buffer, _ in
            guard let self, let converter = self.captureConverter else { return }

            let capacity = AVAudioFrameCount(captureFormat.sampleRate * Double(buffer.frameLength) / inputFormat.sampleRate)
            guard let converted = AVAudioPCMBuffer(pcmFormat: captureFormat, frameCapacity: capacity) else { return }

            var error: NSError?
            let status = converter.convert(to: converted, error: &error) { _, outStatus in
                outStatus.pointee = .haveData
                return buffer
            }
            guard status != .error, error == nil else { return }

            if let channelData = converted.int16ChannelData?.pointee {
                let data = Data(bytes: channelData, count: Int(converted.frameLength) * MemoryLayout<Int16>.size)
                DispatchQueue.main.async {
                    self.onAudioCaptured?(data)
                }
            }
        }
    }

    func stopCapture() {
        engine.inputNode.removeTap(onBus: 0)
        captureConverter = nil
    }

    func enqueueAudio(_ data: Data) {
        guard isRunning, let playerFormat, let converter = playbackConverter else { return }
        guard !data.isEmpty else { return }

        // Align to Int16 frame boundaries across streaming chunks.
        pendingSourceBytes.append(data)
        let bytesPerFrame = 2
        let alignedCount = (pendingSourceBytes.count / bytesPerFrame) * bytesPerFrame
        guard alignedCount > 0 else { return }

        let aligned = pendingSourceBytes.prefix(alignedCount)
        pendingSourceBytes.removeFirst(alignedCount)

        let microWindowSamples = 1440
        var offset = 0
        while offset < aligned.count {
            let remainingSamples = (aligned.count - offset) / bytesPerFrame
            let windowSamples = min(microWindowSamples, remainingSamples)
            let windowByteCount = windowSamples * bytesPerFrame
            let windowData = aligned.subdata(in: offset..<(offset + windowByteCount))
            let peak = PlaybackAudioLevel.rawPeak(fromPCM16: windowData)

            guard let inputBuffer = AVAudioPCMBuffer(
                pcmFormat: sourceFormat,
                frameCapacity: AVAudioFrameCount(windowSamples)
            ) else { break }
            inputBuffer.frameLength = AVAudioFrameCount(windowSamples)
            windowData.withUnsafeBytes { ptr in
                guard let base = ptr.baseAddress else { return }
                inputBuffer.int16ChannelData?.pointee.update(
                    from: base.assumingMemoryBound(to: Int16.self),
                    count: windowSamples
                )
            }

            let ratio = playerFormat.sampleRate / sourceFormat.sampleRate
            let outCapacity = AVAudioFrameCount(max(Double(windowSamples) * ratio, Double(windowSamples))) + 16
            guard let outputBuffer = AVAudioPCMBuffer(
                pcmFormat: playerFormat,
                frameCapacity: outCapacity
            ) else { break }

            var error: NSError?
            var inputted = false
            let status = converter.convert(to: outputBuffer, error: &error) { _, outStatus in
                if inputted {
                    outStatus.pointee = .noDataNow
                    return nil
                }
                inputted = true
                outStatus.pointee = .haveData
                return inputBuffer
            }
            if status == .error || error != nil || outputBuffer.frameLength == 0 {
                offset += windowByteCount
                continue
            }

            scheduledCount += 1
            hasBufferedAudio = true
            playerNode.scheduleBuffer(outputBuffer, completionCallbackType: .dataPlayedBack) { [weak self] _ in
                guard let self else { return }
                DispatchQueue.main.async {
                    self.onPlaybackLevel?(peak)
                    self.scheduledCount -= 1
                    if self.scheduledCount <= 0 {
                        self.scheduledCount = 0
                        self.hasBufferedAudio = false
                        self.onPlaybackFinished?()
                    }
                }
            }
            offset += windowByteCount
        }
    }

    func stop() {
        isRunning = false
        hasBufferedAudio = false
        scheduledCount = 0
        pendingSourceBytes.removeAll(keepingCapacity: false)
        playerNode.stop()
        playerNode.reset()
    }

    func flushPlayback() {
        guard isRunning else { return }
        hasBufferedAudio = false
        scheduledCount = 0
        pendingSourceBytes.removeAll(keepingCapacity: false)
        playbackConverter?.reset()
        playerNode.stop()
        playerNode.reset()
        playerNode.play()
    }

    func destroy() {
        stop()
        stopCapture()
        engine.stop()
        stopObservingRouteChanges()
        playbackConverter = nil
        playerFormat = nil
    }

    private func configureAudioSession() throws {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetoothHFP, .defaultToSpeaker])
        try session.setActive(true)
        emitDebugSnapshot(context: "session_configured")
    }

    private func enableVoiceProcessing() throws {
        let inputNode = engine.inputNode
        let outputNode = engine.outputNode

        if !inputNode.isVoiceProcessingEnabled {
            try inputNode.setVoiceProcessingEnabled(true)
        }
        if !outputNode.isVoiceProcessingEnabled {
            try outputNode.setVoiceProcessingEnabled(true)
        }

        inputNode.isVoiceProcessingBypassed = false
        inputNode.isVoiceProcessingAGCEnabled = true
        log("[audio] voice_processing enabled input=\(inputNode.isVoiceProcessingEnabled) output=\(outputNode.isVoiceProcessingEnabled) bypass=\(inputNode.isVoiceProcessingBypassed) agc=\(inputNode.isVoiceProcessingAGCEnabled)")
    }

    private func startObservingRouteChanges() {
        guard routeChangeObserver == nil else { return }
        routeChangeObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: AVAudioSession.sharedInstance(),
            queue: .main
        ) { [weak self] notification in
            guard let self else { return }
            let reasonValue = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt
            let reason = reasonValue.flatMap(AVAudioSession.RouteChangeReason.init(rawValue:))
            self.log("[audio] route_change reason=\(self.describeRouteChangeReason(reason))")
            self.emitDebugSnapshot(context: "route_changed")
        }
    }

    private func stopObservingRouteChanges() {
        guard let routeChangeObserver else { return }
        NotificationCenter.default.removeObserver(routeChangeObserver)
        self.routeChangeObserver = nil
    }

    private func emitDebugSnapshot(context: String) {
        let session = AVAudioSession.sharedInstance()
        let route = session.currentRoute
        let inputRoute = route.inputs.map(describePort).joined(separator: ",")
        let outputRoute = route.outputs.map(describePort).joined(separator: ",")
        let inputNode = engine.inputNode
        let outputNode = engine.outputNode
        log("[audio] snapshot context=\(context) category=\(session.category.rawValue) mode=\(session.mode.rawValue) sr=\(Int(session.sampleRate)) buffer=\(String(format: "%.4f", session.ioBufferDuration)) in=[\(inputRoute)] out=[\(outputRoute)] vp_in=\(inputNode.isVoiceProcessingEnabled) vp_out=\(outputNode.isVoiceProcessingEnabled) bypass=\(inputNode.isVoiceProcessingBypassed) agc=\(inputNode.isVoiceProcessingAGCEnabled)")
    }

    private func describePort(_ port: AVAudioSessionPortDescription) -> String {
        let channels = port.channels?.count ?? 0
        let dataSources = port.dataSources?.compactMap(\.dataSourceName).joined(separator: "/") ?? "-"
        return "\(port.portType.rawValue):\(port.portName){ch=\(channels),ds=\(dataSources)}"
    }

    private func describeRouteChangeReason(_ reason: AVAudioSession.RouteChangeReason?) -> String {
        guard let reason else { return "unknown" }
        switch reason {
        case .newDeviceAvailable: return "new_device_available"
        case .oldDeviceUnavailable: return "old_device_unavailable"
        case .categoryChange: return "category_change"
        case .override: return "override"
        case .wakeFromSleep: return "wake_from_sleep"
        case .noSuitableRouteForCategory: return "no_suitable_route"
        case .routeConfigurationChange: return "route_configuration_change"
        case .unknown: return "unknown"
        @unknown default: return "future_\(reason.rawValue)"
        }
    }

    private func log(_ line: String) {
        onDebugLog?(line)
    }
}

enum PlaybackAudioLevel {
    static func rawPeak(fromPCM16 data: Data) -> Float {
        let bytesPerSample = MemoryLayout<Int16>.size
        let sampleCount = data.count / bytesPerSample
        guard sampleCount > 0 else { return 0 }

        var peakAbs: Double = 0
        var sumSquares: Double = 0
        for offset in stride(from: 0, to: sampleCount * bytesPerSample, by: bytesPerSample) {
            let low = Int16(data[offset])
            let high = Int16(data[offset + 1])
            let sample = low | (high << 8)
            let normalized = Double(sample) / Double(Int16.max)
            peakAbs = max(peakAbs, abs(normalized))
            sumSquares += normalized * normalized
        }

        let rms = sqrt(sumSquares / Double(sampleCount))
        if rms < 0.008 { return 0 }

        return Float(peakAbs)
    }

    static func peakFromFloat32Buffer(_ buffer: AVAudioPCMBuffer) -> Float {
        guard let channelData = buffer.floatChannelData else { return 0 }
        let frameLength = Int(buffer.frameLength)
        let channelCount = Int(buffer.format.channelCount)
        var peakAbs: Float = 0
        var sumSquares: Float = 0
        for frame in 0..<frameLength {
            var frameSum: Float = 0
            for ch in 0..<channelCount {
                let s = channelData[ch][frame]
                peakAbs = max(peakAbs, abs(s))
                frameSum += s * s
            }
            sumSquares += frameSum / Float(channelCount)
        }
        let rms = sqrt(sumSquares / Float(frameLength))
        if rms < 0.005 { return 0 }
        return peakAbs
    }
}

enum RealtimeAudioPlayerError: Error, LocalizedError {
    case badFormat
    case notStarted

    var errorDescription: String? {
        switch self {
        case .badFormat:
            return "音频格式创建失败"
        case .notStarted:
            return "音频引擎未启动"
        }
    }
}

enum OrbEnergyMapping {
    static func mapped(_ rawPeak: CGFloat) -> CGFloat {
        let mapped = sqrt(max(rawPeak, 0) * 8.0)
        return min(max(mapped, 0), 1)
    }
}

enum InterruptDetector {
    static func evaluate(frames: Int, threshold: Float, minFrames: Int) -> Bool {
        frames >= minFrames
    }
}
