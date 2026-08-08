import AVFoundation
import OSLog
import SwiftUI
import UIKit

struct VoiceChatView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private let logger = Logger(subsystem: "com.harmonix.ios", category: "VoiceChat")

    @Bindable var store: AppStore
    let companionSessionID: String?
    let initialMode: Mode
    let entryContext: EntryContext

    init(
        store: AppStore,
        companionSessionID: String? = nil,
        initialMode: Mode = .companion,
        entryContext: EntryContext = .standard
    ) {
        self.store = store
        self.companionSessionID = companionSessionID
        self.initialMode = initialMode
        self.entryContext = entryContext
        _sessionID = State(initialValue: initialMode == .companion ? companionSessionID ?? "" : "")
        _mode = State(initialValue: initialMode)

        switch entryContext {
        case let .onboarding(openingMessage):
            _onboardingOpeningMessage = State(initialValue: openingMessage?.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines) ?? "")
        case .standard:
            _onboardingOpeningMessage = State(initialValue: "")
        }
    }

    enum EntryContext {
        case standard
        case onboarding(openingMessage: String?)

        var isOnboarding: Bool {
            switch self {
            case .onboarding:
                return true
            case .standard:
                return false
            }
        }
    }

    enum Mode: String, CaseIterable, Identifiable {
        case companion = "陪聊模式"
        case listeningRecord = "倾听记录模式"
        case onboarding = "建立档案模式"
        var id: String { rawValue }

        var tabTitle: String {
            switch self {
            case .companion:
                return "陪聊"
            case .listeningRecord:
                return "倾听记录"
            case .onboarding:
                return "建立档案"
            }
        }

        var sessionMode: VoiceSessionMode {
            switch self {
            case .companion:
                return .companion
            case .listeningRecord:
                return .listeningRecord
            case .onboarding:
                return .onboarding
            }
        }
    }

    enum VoiceState {
        case idle
        case connecting
        case listening
        case processing
        case speaking
        case error
    }

    private struct DiscoveredItem: Identifiable, Equatable {
        let id: String
        let text: String

        init(text: String) {
            self.id = text
            self.text = text
        }
    }

    /// The six canonical onboarding topic domains tracked by the backend.
    static let onboardingAllTopics = [
        "work_identity",
        "relationship_vision",
        "conflict_approach",
        "lifestyle_values",
        "family_timeline",
        "self_awareness",
    ]

    /// User-facing Chinese labels for each backend `covered_topics` key.
    /// Used by transient coverage tips and the onboarding system role builder.
    static let onboardingTopicLabels: [String: String] = [
        "work_identity": "工作与日常",
        "relationship_vision": "理想关系",
        "conflict_approach": "处理矛盾",
        "lifestyle_values": "生活方式与价值观",
        "family_timeline": "家庭与婚姻期待",
        "self_awareness": "自我认识",
    ]

    static func onboardingTopicLabel(_ key: String) -> String {
        onboardingTopicLabels[key] ?? key
    }

    private enum CurrentSpeaker {
        case none
        case user
        case assistant
        case assistantOpening
    }

    private enum TranscriptEmphasis {
        case primary
        case secondary

        var font: Font {
            switch self {
            case .primary:
                return .system(size: 20, weight: .semibold, design: .rounded)
            case .secondary:
                return .system(size: 16, weight: .medium, design: .rounded)
            }
        }

        var color: Color {
            switch self {
            case .primary:
                return HXColor.textPrimary
            case .secondary:
                return HXColor.textSecondary
            }
        }

        var lineSpacing: CGFloat {
            switch self {
            case .primary:
                return 4
            case .secondary:
                return 3
            }
        }

        var background: Color {
            switch self {
            case .primary:
                return HXColor.surfaceGlassPrimary
            case .secondary:
                return HXColor.surfaceGlassSecondary
            }
        }
    }

    private let turnAggregator = VoiceTurnAggregator()
    private let streamingASRClient = StreamingASRClient()
    private let audioCapture = StreamingAudioCapture()
    private let audioPlayer = RealtimeAudioPlayer()
    private let realtimeEngine = RealtimeEngineController()
    @State private var realtimeEngineConnected = false
    @State private var realtimeAudioCaptureTask: Task<Void, Never>?
    @State private var voiceToneID: String = VoiceToneOption.default.id
    @State private var showVoiceSettings = false

    @State private var mode: Mode = .companion
    @State private var transportMode: VoiceModePolicy.Transport = .realtime
    @State private var segmentedFallbackMessage: String?
    @State private var isSegmentedRecording = false
    @State private var isSegmentedBusy = false
    @State private var voiceState: VoiceState = .idle
    @State private var sessionID = ""
    @State private var bootstrapResponse: VoiceBootstrapResponse?
    @State private var errorHeadline = ""
    @State private var inputText = ""
    @State private var pendingTextTurnID: String?
    @State private var pendingTextTurnText = ""
    @State private var eventTask: Task<Void, Never>?
    @State private var isTearingDown = false
    @State private var isCommittingTurn = false
    @State private var lastTurnSequenceNo = 0
    @State private var pendingTurnQueue: [PendingVoiceTurn] = []
    @State private var isMicCapturing = false
    @State private var micActivityNonce = 0
    @State private var inputLevel: CGFloat = 0
    @State private var outputLevel: CGFloat = 0
    @State private var playbackEnergy: CGFloat = 0
    @State private var listeningEnergy: CGFloat = 0
    @State private var orbDebugCount = 0
    @State private var interruptEnergyCounter = 0
    private let recentPeakWindowSize = 15
    @State private var outputActivityNonce = 0
    @State private var speechCadence: CGFloat = 0
    @State private var cadenceDecayNonce = 0
    @State private var lastAssistantDeltaAt: TimeInterval?
    @State private var orbMode: VoiceOrbMode = .idle
    @State private var isAssistantPlaybackActive = false
    @State private var serverAudioStreamEnded = false
    @State private var assistantCommitFallbackNonce = 0
    @State private var assistantPlaybackGeneration = 0
    @State private var liveUserTranscript = ""
    @State private var liveAssistantTranscript = ""
    @State private var lastCommittedUserTranscript = ""
    @State private var lastCommittedAssistantTranscript = ""
    @State private var speakerState: CurrentSpeaker = .none
    @State private var lastVoiceErrorSource = "-"
    @State private var lastCommittedTurnSummary = "-"
    @State private var isSwitchingMode = false
    @State private var lastASRFinalText = ""
    @State private var lastASRFinalTime: TimeInterval = 0
    @State private var userUtteranceInProgress = false
    @State private var lastUserPartialAt: TimeInterval = 0
    @State private var streamingConnected = false
    @State private var streamingEventTask: Task<Void, Never>?
    @State private var listeningChunkBuffer = Data()
    /// Accumulated user speech for listening_record until「我说完了」.
    @State private var listeningUtteranceBuffer = ""
    @State private var listeningReflectionBusy = false
    @State private var onboardingOpeningMessage = ""
    @State private var onboardingCoveredTopics: [String] = []
    @State private var onboardingCanExtract = false
    @State private var onboardingPhase = "rapport"
    @State private var onboardingMessageCount = 0
    /// Transient tip when a covered_topic newly increases (never a permanent +0 strip).
    @State private var coverageIncreaseTip: String? = nil
    @State private var coverageTipToken = 0
    /// Skip tip once when seeding already-covered topics from bootstrap/open only.
    @State private var skipNextCoverageTip = false
    @State private var onboardingCelebratedExtract = false
    @State private var showImprovementPlan = false
    @State private var showSuggestionHint = false
    @State private var discoveredItems: [DiscoveredItem] = []
    @State private var onboardingInsights: [OnboardInsight] = []
    @State private var isAnalyzing = false
    @State private var lastDisplayedMemoryVersion = 0
    @State private var discoveryPollTask: Task<Void, Never>?
    @State private var lastDisplayedDiscoveryText = ""
    @State private var discoveryCount = 0
    @FocusState private var inputFocused: Bool
    @State private var assistantDisplayedCount = 0
    @State private var pendingAssistantSentenceText: String?
    @State private var activeAssistantSentenceStartCount = 0
    @State private var activeAssistantSentenceEndCount = 0
    @State private var activeAssistantSentenceQueuedTicks = 0
    @State private var activeAssistantSentencePlayedTicks = 0

    private var availableModes: [Mode] {
        entryContext.isOnboarding ? [.onboarding] : [.companion, .listeningRecord]
    }

    /// Tracks shared user-level `covered_topics` for tip UX in onboarding,
    /// listening-record, and companion (archive-steering) voice modes.
    private var showsProfileProgress: Bool {
        entryContext.isOnboarding || mode == .listeningRecord || mode == .companion
    }

    private var onboardingRememberedItems: [DiscoveredItem] {
        var merged = discoveredItems
        let known = Set(merged.map(\.text))
        merged.append(
            contentsOf: onboardingInsights.compactMap { insight in
                let text = insight.text.trimmingCharacters(in: .whitespacesAndNewlines)
                guard !text.isEmpty, !known.contains(text) else { return nil }
                return DiscoveredItem(text: text)
            }
        )
        return merged
    }

    private var onboardingRememberedCount: Int {
        max(discoveryCount, onboardingRememberedItems.count)
    }

    var body: some View {
        ZStack {
            backgroundLayer

            VStack(spacing: 0) {
                ScrollView {
                    VStack(spacing: 0) {
                        topBar
                            .padding(.top, HXSpacing.lg)
                            .padding(.horizontal, HXSpacing.lg)

                        if segmentedFallbackMessage != nil || transportMode == .segmented {
                            segmentedFallbackBanner
                                .padding(.top, HXSpacing.sm)
                                .padding(.horizontal, HXSpacing.lg)
                        }

                        liveTranscriptPanel
                            .padding(.top, HXSpacing.md)
                            .padding(.horizontal, HXSpacing.lg)
                    }
                    .padding(.bottom, HXSpacing.lg)
                }
                .scrollIndicators(.hidden)

                micStatusBadge
                    .padding(.horizontal, HXSpacing.lg)
                    .padding(.bottom, HXSpacing.md)

                ZStack {
                    VoiceAmbientAuraView(
                        visualMode: orbMode,
                        reduceMotion: reduceMotion
                    )

                    VoiceParticleFieldView(
                        visualMode: orbMode,
                        playbackEnergy: playbackEnergy,
                        inputEnergy: listeningEnergy
                    )
                }
                    .offset(y: 10)
                    .padding(.bottom, 4)

                statusHint
                    .padding(.horizontal, HXSpacing.xl)
                    .padding(.bottom, statusHintText == nil ? 0 : HXSpacing.xs)
                    .frame(minHeight: statusHintText == nil ? 0 : 18)

                composerBar
                    .padding(.horizontal, HXSpacing.md)
                    .padding(.bottom, HXSpacing.sm)

<<<<<<< Updated upstream
                Label("实时字幕仅你与 AI 可见 · 内容由 AI 生成", systemImage: "lock.fill")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(HXColor.textTertiary)
                    .padding(.bottom, HXSpacing.md)
=======
                Color.clear.frame(height: HXSpacing.md)
            }

            if let tip = coverageIncreaseTip {
                VStack {
                    Spacer()
                    Text(tip)
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(HXColor.surfaceGlassSecondary, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 16, style: .continuous)
                                .stroke(HXColor.accent.opacity(0.35), lineWidth: 1)
                        )
                        .padding(.horizontal, HXSpacing.lg)
                        .padding(.bottom, 120)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
                .allowsHitTesting(false)
>>>>>>> Stashed changes
            }
        }
        .navigationBarBackButtonHidden(true)
        .toolbar(.hidden, for: .navigationBar)
        .sheet(isPresented: $showVoiceSettings) {
            voiceSettingsSheet
        }
        .sheet(isPresented: $showImprovementPlan) {
            NavigationStack {
                ImprovementPlanView(store: store)
                    .toolbar {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button("关闭") { showImprovementPlan = false }
                        }
                    }
            }
        }
        .alert("提升建议还在积累", isPresented: $showSuggestionHint) {
            Button("好的", role: .cancel) {}
        } message: {
            Text("继续在倾听模式里多聊一些，等了解足够深入后，这里就能生成你的专属提升建议。")
        }
        .task {
            if mode == .listeningRecord {
                await startListeningRecordRuntime()
            } else {
                await startCompanionRuntime()
            }
        }
        .onDisappear {
            Task {
                await teardown(finalize: false)
            }
        }
        .onChange(of: mode) { _, _ in
            Task {
                await switchRuntimeForModeChange()
            }
        }
        .task(id: speakerState) {
            guard speakerState == .assistant || speakerState == .assistantOpening else {
                assistantDisplayedCount = 0
                return
            }
            assistantDisplayedCount = 0
            while !Task.isCancelled {
                if !realtimeEngineConnected,
                   !isAssistantPlaybackActive,
                   assistantDisplayedCount < liveAssistantTranscript.count {
                    assistantDisplayedCount += 1
                }
                try? await Task.sleep(for: .milliseconds(30))
            }
        }
        .onChange(of: liveAssistantTranscript) { _, newValue in
            if newValue.isEmpty {
                resetAssistantRevealState()
            }
        }
        .onChange(of: discoveryCount) { oldValue, newValue in
            guard showsProfileProgress else { return }
            if newValue > oldValue {
                onboardingHaptic(.soft)
            }
        }
        .onChange(of: onboardingCoveredTopics) { oldValue, newValue in
            guard showsProfileProgress else { return }
            if skipNextCoverageTip {
                skipNextCoverageTip = false
                return
            }
            let oldSet = Set(oldValue).intersection(Self.onboardingAllTopics)
            let newSet = Set(newValue).intersection(Self.onboardingAllTopics)
            let newly = newSet.subtracting(oldSet)
            // Only tip when AI/backend reports a real newly covered archive facet — never for +0 / no-op.
            guard let first = Self.onboardingAllTopics.first(where: { newly.contains($0) }) else { return }
            onboardingHaptic(.light)
            presentCoverageIncreaseTip(for: first)
        }
        .onChange(of: onboardingCanExtract) { _, canExtract in
            guard showsProfileProgress, canExtract, !onboardingCelebratedExtract else { return }
            onboardingCelebratedExtract = true
            onboardingHaptic(.medium)
        }
    }

    private func onboardingHaptic(_ style: UIImpactFeedbackGenerator.FeedbackStyle) {
        guard showsProfileProgress, !reduceMotion else { return }
        let generator = UIImpactFeedbackGenerator(style: style)
        generator.impactOccurred()
    }

    // MARK: - Top bar (centered two-tone title + mode switcher)

    private var backgroundLayer: some View {
        ZStack {
            LinearGradient(
                colors: [HXColor.pageBackground, HXColor.elevatedBackground],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea()

            Circle()
                .fill(Color(red: 0.58, green: 0.72, blue: 0.92).opacity(0.07))
                .frame(width: 360, height: 360)
                .blur(radius: 90)
                .offset(x: -140, y: -260)

            Circle()
                .fill(Color(red: 0.60, green: 0.80, blue: 0.92).opacity(0.06))
                .frame(width: 320, height: 320)
                .blur(radius: 100)
                .offset(x: 90, y: 180)
        }
    }

    private var topBar: some View {
        HStack(alignment: .center, spacing: HXSpacing.md) {
            VStack(alignment: .leading, spacing: HXSpacing.sm) {
                Text(entryContext.isOnboarding ? "AI 倾听模式" : "合拍语音助手")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(HXColor.textSecondary)

                if !entryContext.isOnboarding {
                    HStack(spacing: HXSpacing.xs + 2) {
                        ForEach(availableModes, id: \.id) { candidate in
                            modeTab(candidate)
                        }
                    }
                    .padding(5)
                    .background(HXColor.surfaceGlassTertiary, in: Capsule())
                    .overlay(
                        Capsule()
                            .stroke(HXColor.glassStroke, lineWidth: 1)
                    )
                }
            }

            Spacer()

            if !entryContext.isOnboarding {
                voiceSettingsButton
            }

            closeButton
        }
    }

    private var segmentedFallbackBanner: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label(
                transportMode == .segmented ? "当前为分段语音模式" : "实时语音连接失败",
                systemImage: transportMode == .segmented ? "waveform.badge.mic" : "exclamationmark.triangle.fill"
            )
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(HXColor.textPrimary)

            Text(
                transportMode == .segmented
                    ? "轻点麦克风开始录音，再次轻点后转写；AI 回复会先以文字显示。"
                    : (segmentedFallbackMessage ?? VoiceModePolicy.segmentedFallbackCopy(mode: mode))
            )
            .font(.system(size: 12))
            .foregroundStyle(HXColor.textSecondary)
            .fixedSize(horizontal: false, vertical: true)

            HStack(spacing: 10) {
                if transportMode != .segmented {
                    Button("切换到分段语音") {
                        Task { await activateSegmentedFallback() }
                    }
                    .buttonStyle(.borderedProminent)
                }

                Button("重试实时语音") {
                    Task { await retryRealtimeVoice() }
                }
                .buttonStyle(.bordered)
            }
            .font(.system(size: 12, weight: .semibold))
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.surfaceGlassSecondary, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
    }

    private func modeTab(_ candidate: Mode) -> some View {
        let selected = mode == candidate

        return Button {
            guard mode != candidate else { return }
            mode = candidate
        } label: {
            Text(candidate.tabTitle)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(selected ? HXColor.textPrimary : HXColor.textTertiary)
                .padding(.horizontal, 14)
                .padding(.vertical, 9)
                .background(
                    Group {
                        if selected {
                            Capsule(style: .continuous)
                                .fill(HXColor.cardBackground)
                        } else {
                            Color.clear
                        }
                    }
                )
        }
        .buttonStyle(.plain)
    }

    // MARK: - Live subtitle panel

    private var liveTranscriptPanel: some View {
        VStack(alignment: .leading, spacing: HXSpacing.lg) {
            VStack(alignment: .leading, spacing: HXSpacing.xs + 2) {
                Text(livePanelEyebrow)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(HXColor.textTertiary)

                Text(livePanelTitle)
                    .hxHeadline()
                    .foregroundStyle(HXColor.textPrimary)

                if !livePanelSubtitle.isEmpty {
                    Text(livePanelSubtitle)
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(3)
                }
            }

            if entryContext.isOnboarding {
                onboardingListeningSection
            } else if mode == .listeningRecord {
                listeningRecordSection
            } else {
                VStack(alignment: .leading, spacing: 12) {
                    transcriptBlock(
                        label: speakerState == .user ? "你正在说" : "你刚刚说",
                        text: speakerState == .user ? (activeUserTranscript ?? latestCommittedUserTranscript) : latestCommittedUserTranscript,
                        emphasis: .secondary,
                        scrollsWhenOverflowing: speakerState == .user
                    )

                    transcriptBlock(
                        label: speakerState == .assistant || speakerState == .assistantOpening ? "AI 正在回复" : "AI 最近回复",
                        text: (speakerState == .assistant || speakerState == .assistantOpening) ? activeAssistantTranscript : latestCommittedAssistantTranscript,
                        emphasis: .primary,
                        scrollsWhenOverflowing: speakerState == .assistant || speakerState == .assistantOpening
                    )
                }
            }
        }
        .padding(.horizontal, HXSpacing.lg + 2)
        .padding(.vertical, HXSpacing.lg + 4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.surfaceGlassSecondary, in: RoundedRectangle(cornerRadius: 26, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 26, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
    }

    private var onboardingListeningSection: some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            // Always reserve a live-caption slot while listening (partial ASR updates here).
            transcriptBlock(
                label: speakerState == .user ? "你正在说" : (activeUserTranscript != nil || latestCommittedUserTranscript != nil ? "你刚刚说" : "倾听中"),
                text: activeUserTranscript
                    ?? latestCommittedUserTranscript
                    ?? (speakerState == .user || voiceState == .listening ? "正在聆听…" : nil),
                emphasis: .primary,
                scrollsWhenOverflowing: true,
                maxHeightOverride: 96
            )

            if let assistant = activeAssistantTranscript ?? latestCommittedAssistantTranscript,
               activeUserTranscript == nil,
               speakerState == .assistant || speakerState == .assistantOpening {
                transcriptBlock(
                    label: "AI 正在回应",
                    text: assistant,
                    emphasis: .secondary,
                    scrollsWhenOverflowing: true,
                    maxHeightOverride: 96
                )
            }

            // Extract CTA only when ready — no permanent six-dimension checklist.
            if onboardingCanExtract {
                onboardingSuggestionPill
            }
        }
<<<<<<< Updated upstream
        .padding(HXSpacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.cardBackground.opacity(0.55), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityHint(onboardingProgressExpanded ? "轻点收起详情" : "轻点展开详情")
        .accessibilityLabel("建档进度，已覆盖 \(onboardingTotalCovered) 个话题，共 \(Self.onboardingAllTopics.count) 个，已记住 \(onboardingRememberedCount) 个细节")
    }

    private var onboardingCollapsedBar: some View {
        HStack(spacing: 12) {
            HStack(spacing: 5) {
                ForEach(0..<Self.onboardingAllTopics.count, id: \.self) { index in
                    Capsule(style: .continuous)
                        .fill(index < onboardingTotalCovered ? HXColor.accent : HXColor.accent.opacity(0.16))
                        .frame(height: 6)
                        .frame(maxWidth: .infinity)
                }
            }
            .animation(reduceMotion ? nil : .spring(response: 0.5, dampingFraction: 0.7), value: onboardingTotalCovered)

            Text("\(onboardingDisplayedTopicCount)/\(Self.onboardingAllTopics.count) 话题")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(HXColor.textSecondary)
                .contentTransition(.numericText())
                .monospacedDigit()
                .fixedSize()
        }
    }

    private var onboardingPendingTopics: [String] {
        Self.onboardingAllTopics.filter { !onboardingCoveredSet.contains($0) }
    }

    /// Shows the concrete details the AI has remembered so far, so the user can
    /// verify what was actually captured from their input.
    @ViewBuilder
    private var onboardingRememberedSection: some View {
        if !onboardingRememberedItems.isEmpty {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 6) {
                    Image(systemName: "sparkles")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(HXColor.statusGreen)
                    Text("已记住 \(onboardingRememberedCount) 个细节")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(HXColor.textSecondary)
                        .monospacedDigit()
                        .contentTransition(.numericText())
                    Spacer(minLength: 0)
                }

                ForEach(onboardingRememberedItems) { item in
                    HStack(alignment: .top, spacing: 8) {
                        Circle()
                            .fill(HXColor.statusGreen.opacity(0.7))
                            .frame(width: 5, height: 5)
                            .padding(.top, 6)
                        Text(item.text)
                            .font(.system(size: 13, weight: .medium))
                            .foregroundStyle(HXColor.textPrimary)
                            .lineSpacing(3)
                            .fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: 0)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .background(
                HXColor.surfaceGlassTertiary.opacity(0.6),
                in: RoundedRectangle(cornerRadius: 14, style: .continuous)
            )
        }
    }

    /// Lists the topics still missing, so the user knows which key information to
    /// share next.
    @ViewBuilder
    private var onboardingPendingSection: some View {
        let pending = onboardingPendingTopics
        if !pending.isEmpty {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 6) {
                    Image(systemName: "circle.dashed")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(HXColor.textTertiary)
                    Text("还想多了解")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(HXColor.textSecondary)
                    Spacer(minLength: 0)
                }

                ForEach(pending, id: \.self) { topic in
                    HStack(spacing: 8) {
                        Image(systemName: "circle")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(HXColor.textTertiary)
                        Text(Self.onboardingTopicLabel(topic))
                            .font(.system(size: 13, weight: .medium))
                            .foregroundStyle(HXColor.textSecondary)
                        Spacer(minLength: 0)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .background(
                HXColor.surfaceGlassTertiary.opacity(0.4),
                in: RoundedRectangle(cornerRadius: 14, style: .continuous)
            )
        }
    }

    private var onboardingProgressRing: some View {
        ZStack {
            Circle()
                .stroke(HXColor.surfaceGlassTertiary, lineWidth: 7)

            Circle()
                .trim(from: 0, to: max(0.001, onboardingProgressFraction))
                .stroke(
                    AngularGradient(
                        colors: [
                            Color(red: 0.84, green: 0.74, blue: 0.58),
                            Color(red: 0.80, green: 0.56, blue: 0.59),
                            Color(red: 0.66, green: 0.42, blue: 0.47),
                            Color(red: 0.84, green: 0.74, blue: 0.58),
                        ],
                        center: .center
                    ),
                    style: StrokeStyle(lineWidth: 7, lineCap: .round)
                )
                .rotationEffect(.degrees(-90))
                .animation(reduceMotion ? nil : .spring(response: 0.6, dampingFraction: 0.85), value: onboardingProgressFraction)

            VStack(spacing: 1) {
                Text("\(onboardingDisplayedTopicCount)/\(Self.onboardingAllTopics.count)")
                    .font(.system(size: 24, weight: .bold, design: .rounded))
                    .foregroundStyle(HXColor.textPrimary)
                    .contentTransition(.numericText())
                    .monospacedDigit()
                Text("个话题")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundStyle(HXColor.textTertiary)
            }
        }
        .frame(width: 92, height: 92)
    }

    private func facetRow(_ state: OnboardingFacetState) -> some View {
        let tint = state.facet.tint
        return HStack(spacing: 10) {
            ZStack {
                Circle()
                    .fill(state.isStarted ? tint.opacity(0.16) : HXColor.surfaceGlassTertiary)
                    .frame(width: 30, height: 30)
                Image(systemName: state.isComplete ? "checkmark" : state.facet.icon)
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(state.isStarted ? tint : HXColor.textTertiary)
                    .contentTransition(.symbolEffect(.replace))
            }

            Text(state.facet.title)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(state.isStarted ? HXColor.textPrimary : HXColor.textSecondary)
                .lineLimit(1)

            Spacer(minLength: 8)

            HStack(spacing: 4) {
                ForEach(0..<state.total, id: \.self) { index in
                    Capsule(style: .continuous)
                        .fill(index < state.captured ? tint : tint.opacity(0.16))
                        .frame(width: index < state.captured ? 16 : 10, height: 5)
                }
            }
            .animation(reduceMotion ? nil : .spring(response: 0.5, dampingFraction: 0.7), value: state.captured)
        }
=======
>>>>>>> Stashed changes
    }

    private var onboardingSuggestionPill: some View {
        HStack(spacing: 8) {
            Image(systemName: onboardingCanExtract ? "sparkles" : "hourglass")
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(onboardingCanExtract ? HXColor.statusGreen : HXColor.textTertiary)
                .symbolEffect(.bounce, value: onboardingCanExtract)

            Text(onboardingCanExtract ? "可以结束建档了" : "继续聊聊")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(onboardingCanExtract ? HXColor.textPrimary : HXColor.textSecondary)
                .lineLimit(1)

            Spacer(minLength: 0)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            onboardingCanExtract ? HXColor.statusGreen.opacity(0.12) : HXColor.surfaceGlassTertiary,
            in: Capsule(style: .continuous)
        )
    }

    // MARK: - Listening record section (separate visual language from onboarding)

    private var listeningRecordSection: some View {
        VStack(alignment: .leading, spacing: HXSpacing.lg) {
            transcriptBlock(
                label: speakerState == .user || voiceState == .listening
                    ? "你正在说"
                    : (listeningUtteranceBuffer.isEmpty && latestCommittedUserTranscript == nil ? "倾听中" : "你刚刚说"),
                text: {
                    if speakerState == .user || !listeningUtteranceBuffer.isEmpty || activeUserTranscript != nil {
                        let live = activeUserTranscript ?? ""
                        let buffered = listeningUtteranceBuffer.trimmingCharacters(in: .whitespacesAndNewlines)
                        if !buffered.isEmpty, !live.isEmpty, live != buffered {
                            return "\(buffered) \(live)"
                        }
                        return live.isEmpty ? (buffered.isEmpty ? "正在聆听…" : buffered) : live
                    }
                    return latestCommittedUserTranscript ?? "正在聆听…"
                }(),
                emphasis: .primary,
                scrollsWhenOverflowing: true,
                maxHeightOverride: 96
            )

            if let assistant = activeAssistantTranscript ?? latestCommittedAssistantTranscript,
               !assistant.isEmpty,
               speakerState == .assistant || voiceState == .processing || voiceState == .speaking
                || (activeUserTranscript == nil && listeningUtteranceBuffer.isEmpty) {
                transcriptBlock(
                    label: speakerState == .assistant || voiceState == .speaking ? "AI 正在回应" : "AI 反馈",
                    text: assistant,
                    emphasis: .secondary,
                    scrollsWhenOverflowing: true,
                    maxHeightOverride: 120
                )
            }

            // No permanent facet checklist — tips appear via coverageIncreaseTip overlay.
            if !discoveredItems.isEmpty {
                listeningAnalysisSection
            }

            if onboardingCanExtract {
                listeningSuggestionPill
            }
        }
    }

    private var listeningSuggestionPill: some View {
        let pink = HXColor.accent
        let ready = onboardingCanExtract
        return Button {
            if ready {
                onboardingHaptic(.light)
                showImprovementPlan = true
            } else {
                onboardingHaptic(.soft)
                showSuggestionHint = true
            }
        } label: {
            HStack(spacing: 10) {
                ZStack {
                    Circle()
                        .fill(pink.opacity(ready ? 0.18 : 0.12))
                        .frame(width: 26, height: 26)
                    Image(systemName: ready ? "sparkles" : "hourglass")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(ready ? pink : HXColor.textTertiary)
                        .symbolEffect(.bounce, value: ready)
                }

                Text("提升建议")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(ready ? HXColor.textPrimary : HXColor.textSecondary)
                    .lineLimit(1)

                Text(ready ? "可生成" : "累积中")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(ready ? pink : HXColor.textTertiary)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(
                        Capsule(style: .continuous)
                            .fill(ready ? pink.opacity(0.16) : HXColor.surfaceGlassTertiary)
                    )

                Image(systemName: "chevron.right")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(HXColor.textTertiary)
            }
            .padding(.leading, 8)
            .padding(.trailing, 10)
            .padding(.vertical, 8)
            .fixedSize(horizontal: true, vertical: false)
            .background(HXColor.cardBackground.opacity(0.7), in: Capsule(style: .continuous))
            .overlay(
                Capsule(style: .continuous)
                    .stroke(ready ? pink.opacity(0.35) : HXColor.glassStroke, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
        .animation(reduceMotion ? nil : .spring(response: 0.5, dampingFraction: 0.72), value: ready)
        .accessibilityLabel(ready ? "提升建议，可生成" : "提升建议，累积中")
        .accessibilityHint(ready ? "轻点查看吸引力和关系提升计划" : "轻点了解如何生成")
        .accessibilityAddTraits(.isButton)
    }

    @ViewBuilder
    private var listeningAnalysisSection: some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm + 2) {
            HStack(spacing: 7) {
                Image(systemName: "waveform.and.magnifyingglass")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(HXColor.accent.opacity(0.85))

                Text("AI 分析")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(HXColor.textSecondary)

                Spacer(minLength: 0)

                if discoveryCount > 0 {
                    Text("已发现 \(discoveryCount) 个特质")
                        .font(.system(size: 11, weight: .semibold))
                        .monospacedDigit()
                        .contentTransition(.numericText())
                        .foregroundStyle(HXColor.accent)
                        .padding(.horizontal, 9)
                        .padding(.vertical, 3)
                        .background(
                            Capsule(style: .continuous)
                                .fill(HXColor.accent.opacity(0.12))
                        )
                }
            }

            if discoveredItems.isEmpty && !isAnalyzing {
                Text("AI 会在你分享时默默分析并提炼特质")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(HXColor.textTertiary)
                    .lineSpacing(3)
            } else {
                VStack(alignment: .leading, spacing: HXSpacing.sm - 1) {
                    ForEach(discoveredItems) { item in
                        HStack(alignment: .top, spacing: 8) {
                            Circle()
                                .fill(HXColor.accent.opacity(0.7))
                                .frame(width: 5, height: 5)
                                .padding(.top, 6)
                            Text(item.text)
                                .font(.system(size: 13, weight: .medium))
                                .foregroundStyle(HXColor.textSecondary)
                                .lineSpacing(3)
                                .lineLimit(2)
                        }
                    }
                    if isAnalyzing {
                        HStack(spacing: 6) {
                            ProgressView()
                                .scaleEffect(0.6)
                            Text("正在分析...")
                                .font(.system(size: 12, weight: .regular))
                                .foregroundStyle(HXColor.textTertiary)
                        }
                    }
                }
            }
        }
        .padding(HXSpacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.surfaceGlassTertiary.opacity(0.6), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
    }

    private var activeUserTranscript: String? {
        normalizedTranscript(liveUserTranscript)
    }

    private var activeAssistantTranscript: String? {
        let raw = liveAssistantTranscript
        if speakerState == .assistant || speakerState == .assistantOpening {
            let count = min(assistantDisplayedCount, raw.count)
            let revealed = String(raw.prefix(count))
            return normalizedTranscript(revealed)
        }
        return normalizedTranscript(raw)
    }

    private var latestCommittedUserTranscript: String? {
        normalizedTranscript(lastCommittedUserTranscript)
    }

    private var latestCommittedAssistantTranscript: String? {
        normalizedTranscript(lastCommittedAssistantTranscript)
    }

    private var livePanelEyebrow: String {
        if entryContext.isOnboarding {
            switch voiceState {
            case .processing:
                return "整理中"
            case .speaking:
                return "回复中"
            case .error:
                return "中断"
            default:
                return "倾听"
            }
        }

        if mode == .listeningRecord {
            switch voiceState {
            case .processing:
                return "正在整理这一段"
            case .error:
                return "倾听中断"
            default:
                return "倾听记录"
            }
        }

        switch voiceState {
        case .processing:
            return "实时字幕"
        case .speaking:
            return "语音回复中"
        case .error:
            return "连接异常"
        default:
            switch mode {
            case .companion:
                return "实时陪聊"
            case .listeningRecord:
                return "倾听记录"
            case .onboarding:
                return "建立档案"
            }
        }
    }

    private var livePanelTitle: String {
        if entryContext.isOnboarding {
            if voiceState == .error {
                return "连接异常"
            }
            if activeUserTranscript != nil {
                return "在听"
            }
            if activeAssistantTranscript != nil {
                return "回应中"
            }
            return "请说"
        }

        if mode == .listeningRecord {
            if voiceState == .error {
                return "倾听中断了"
            }
            if activeUserTranscript != nil {
                return "正在听取中..."
            }
            if latestCommittedUserTranscript != nil {
                return "我都记下了"
            }
            return "开始这一段倾诉"
        }

        if activeAssistantTranscript != nil {
            return "专注听这一轮"
        }
        if activeUserTranscript != nil {
            return "我在听你说"
        }
        if latestCommittedAssistantTranscript != nil || latestCommittedUserTranscript != nil {
            return "保留最近一句"
        }
        switch mode {
        case .companion:
            return "现在开始说"
        case .listeningRecord:
            return "开始这一段记录"
        case .onboarding:
            return "开始聊聊你自己"
        }
    }

    private var livePanelSubtitle: String {
        if entryContext.isOnboarding {
            if voiceState == .error {
                return errorHeadline.isEmpty ? "可改用文字补充" : errorHeadline
            }
            return ""
        }

        if voiceState == .error {
            return errorHeadline.isEmpty ? "请检查网络或重试连接。" : errorHeadline
        }

        if mode == .listeningRecord {
            if activeUserTranscript != nil {
                return "不用组织答案，像倾诉一样自然表达就可以。"
            }
            if latestCommittedUserTranscript != nil {
                return "我已经记到这里了，想到什么都可以继续说。"
            }
            return "开口后我会实时记录，并默默整理对你的了解。"
        }

        if activeAssistantTranscript != nil {
            return "这里不会展开历史记录，只保留当前这轮实时字幕。"
        }
        if activeUserTranscript != nil {
            return "识别到你的语音后，会在这里持续更新。"
        }
        if latestCommittedAssistantTranscript != nil || latestCommittedUserTranscript != nil {
            return "结束后回到主聊天页查看完整历史。"
        }
        switch mode {
        case .companion:
            return "开口或输入文字，合拍语音助手会直接接上。"
        case .listeningRecord:
            return "开口后会实时转写，并在结束后整理到主聊天页，不会主动回复。"
        case .onboarding:
            return ""
        }
    }

    @ViewBuilder
    private func transcriptBlock(
        label: String,
        text: String?,
        emphasis: TranscriptEmphasis,
        scrollsWhenOverflowing: Bool = false,
        compressed: Bool = false,
        maxHeightOverride: CGFloat? = nil
    ) -> some View {
        if let text {
            VStack(alignment: .leading, spacing: compressed ? 4 : 7) {
                Text(label)
                    .font(.system(size: compressed ? 10 : 11, weight: .semibold))
                    .foregroundStyle(HXColor.textTertiary)

                if scrollsWhenOverflowing || compressed {
                    ScrollViewReader { proxy in
                        ScrollView(.vertical, showsIndicators: false) {
                            VStack(alignment: .leading, spacing: 0) {
                                Text(text)
                                    .font(compressed ? .system(size: 14, weight: .medium, design: .rounded) : emphasis.font)
                                    .foregroundStyle(emphasis.color)
                                    .lineSpacing(compressed ? 2 : emphasis.lineSpacing)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .fixedSize(horizontal: false, vertical: true)

                                Color.clear
                                    .frame(height: 1)
                                    .id("transcript-bottom")
                            }
                        }
                        .frame(maxHeight: maxHeightOverride ?? (compressed ? 40 : (emphasis == .secondary ? 96 : 150)))
                        .onAppear {
                            proxy.scrollTo("transcript-bottom", anchor: .bottom)
                        }
                        .onChange(of: text) { _, _ in
                            withAnimation(.easeOut(duration: 0.12)) {
                                proxy.scrollTo("transcript-bottom", anchor: .bottom)
                            }
                        }
                    }
                } else {
                    Text(text)
                        .font(emphasis.font)
                        .foregroundStyle(emphasis.color)
                        .lineSpacing(emphasis.lineSpacing)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 13)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(emphasis.background, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        }
    }

    private func normalizedTranscript(_ text: String) -> String? {
        let trimmed = text.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }

    private func resetConversationState(keepError: Bool) {
        sessionID = ""
        liveUserTranscript = ""
        liveAssistantTranscript = ""
        lastCommittedUserTranscript = ""
        lastCommittedAssistantTranscript = ""
        lastCommittedTurnSummary = "-"
        inputLevel = 0
        outputLevel = 0
        pendingTextTurnID = nil
        pendingTextTurnText = ""
        lastTurnSequenceNo = 0
        speakerState = .none
        turnAggregator.resetAll()
        discoveryPollTask?.cancel()
        discoveryPollTask = nil
        discoveredItems.removeAll()
        onboardingInsights.removeAll()
        isAnalyzing = false
        lastDisplayedMemoryVersion = 0
        lastDisplayedDiscoveryText = ""
        discoveryCount = 0
        onboardingCelebratedExtract = false
        if !keepError {
            errorHeadline = ""
        }
    }

    private func chatMessages(from turns: [VoiceSessionTurnItem]) -> [ChatMessage] {
        var items: [ChatMessage] = []
        for turn in turns.sorted(by: { $0.sequenceNo < $1.sequenceNo }) {
            let userText = turn.userTranscriptFinal.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            if !userText.isEmpty {
                items.append(ChatMessage(id: "v-\(turn.sequenceNo)-u", role: "user", content: userText))
            }

            let assistantText = (turn.assistantResponseFinal ?? "").trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            if !assistantText.isEmpty {
                items.append(ChatMessage(id: "v-\(turn.sequenceNo)-a", role: "assistant", content: assistantText))
            }
        }
        return items
    }

    @ViewBuilder
    private var statusHint: some View {
        if let text = statusHintText {
            Text(text)
                .font(.system(size: 13, weight: .regular))
                .foregroundStyle(HXColor.textSecondary)
                .multilineTextAlignment(.center)
                .lineLimit(2)
                .transition(.opacity)
        } else {
            Color.clear.frame(height: 0)
        }
    }

    private var micStatusBadge: some View {
        HStack(spacing: 8) {
            Image(systemName: micStatusIconName)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(micStatusColor)

            Text(micStatusText)
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(HXColor.textSecondary)

            if canInterruptAssistantPlayback {
                Text("可打断")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(Color(red: 0.76, green: 0.32, blue: 0.42).opacity(0.88))
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(HXColor.surfaceGlassTertiary, in: Capsule())
        .overlay(
            Capsule()
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
    }

    private var micStatusText: String {
        if transportMode == .segmented {
            if isSegmentedRecording {
                return "分段录音中，再次轻点结束"
            }
            if isSegmentedBusy {
                return "正在转写并发送"
            }
            return "分段语音已就绪"
        }
        if entryContext.isOnboarding {
            if !realtimeEngineConnected && !streamingConnected {
                return voiceState == .error ? "中断" : "连接中"
            }
            if isAssistantPlaybackActive {
                return "AI 在说"
            }
            if isMicCapturing {
                return "在听"
            }
            return "待开口"
        }

        if !realtimeEngineConnected && !streamingConnected {
            if isSwitchingMode {
                return "正在切换到\(mode.tabTitle)"
            }
            return voiceState == .error ? "连接异常" : "正在连接合拍语音助手"
        }
        if VoiceModePolicy.usesStreamingASR(mode: mode) {
            return "麦克风已打开，正在记录"
        }
        if isMicCapturing {
            return isAssistantPlaybackActive ? "麦克风已打开，可直接打断" : "麦克风已打开，正在倾听"
        }
        return "麦克风已打开，等待你开口"
    }

    private var micStatusColor: Color {
        if transportMode == .segmented {
            return isSegmentedRecording
                ? Color(red: 0.29, green: 0.73, blue: 0.49)
                : Color(red: 0.93, green: 0.65, blue: 0.30)
        }
        if (!realtimeEngineConnected && !streamingConnected) || voiceState == .error {
            return Color(red: 0.84, green: 0.44, blue: 0.48)
        }
        if isMicCapturing {
            return Color(red: 0.29, green: 0.73, blue: 0.49)
        }
        return Color(red: 0.93, green: 0.65, blue: 0.30)
    }

    private var micStatusIconName: String {
        if transportMode == .segmented {
            return isSegmentedRecording ? "waveform" : "mic.badge.plus"
        }
        if (!realtimeEngineConnected && !streamingConnected) || voiceState == .error {
            return "exclamationmark.circle.fill"
        }
        if isMicCapturing {
            return "waveform"
        }
        return "mic.fill"
    }

    private var canInterruptAssistantPlayback: Bool {
        bootstrapResponse?.systemPolicy.interruptible == true && isAssistantPlaybackActive
    }

    /// Hold AI TTS while the user is still mid-utterance (listening / turn-taking mode).
    private var shouldHoldAssistantPlaybackForUserSpeech: Bool {
        guard VoiceModePolicy.waitsForUserToFinishBeforeAssistantSpeech(mode: mode) else { return false }
        if userUtteranceInProgress { return true }
        // Brief grace after last partial so a short pause doesn't release AI too early.
        return lastUserPartialAt > 0 && CACurrentMediaTime() - lastUserPartialAt < 0.55
    }

    private var statusHintText: String? {
        if transportMode == .segmented {
            if isSegmentedRecording {
                return "正在录制这一段，不会显示伪造的实时字幕。"
            }
            if isSegmentedBusy {
                return "录音已结束，正在识别文字并等待 AI 回复。"
            }
            return "当前不是实时通话；文字回复会在识别完成后显示。"
        }
        if isSwitchingMode {
            return "正在切换到\(mode.tabTitle)…"
        }
        // Onboarding listening UI stays sparse: no instructional tips.
        if entryContext.isOnboarding {
            switch voiceState {
            case .error:
                return errorHeadline.isEmpty ? "连接异常" : errorHeadline
            case .connecting:
                return realtimeEngineConnected || streamingConnected ? nil : "连接中…"
            default:
                return nil
            }
        }
        switch voiceState {
        case .error:
            return errorHeadline.isEmpty ? "连接异常，请重试" : errorHeadline
        case .connecting:
            return realtimeEngineConnected || streamingConnected ? nil : "正在连接…"
        case .processing:
            return VoiceModePolicy.usesStreamingASR(mode: mode) ? "正在整理记录…" : "思考中…"
        case .speaking:
            return "AI 正在回答"
        case .listening:
            return nil
        case .idle:
            return realtimeEngineConnected || streamingConnected ? nil : "准备连接…"
        }
    }

    private func applyOrbEvent(_ event: VoiceOrbEvent) {
        orbMode = VoiceOrbModePolicy.reduce(current: orbMode, event: event)
    }

    // MARK: - Bottom controls

    private var composerBar: some View {
        VStack(spacing: 10) {
            if voiceState == .error {
                Button {
                    Task {
                        // Tear down first so「重新连接」is a real re-handshake,
                        // not a second attempt stacked on a half-open socket.
                        if mode == .listeningRecord {
                            await teardownStreamingRuntime(sendFinalChunk: false)
                            await startListeningRecordRuntime()
                        } else {
                            await teardownRealtimeRuntime()
                            sessionID = ""
                            bootstrapResponse = nil
                            await startCompanionRuntime()
                        }
                    }
                } label: {
                    Text("重新连接")
                        .font(.system(size: 17, weight: .semibold, design: .rounded))
                        .foregroundStyle(HXColor.inverseTextPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(HXColor.accentGradient, in: Capsule(style: .continuous))
                }
                .buttonStyle(.plain)
            }

            if VoiceModePolicy.showsFinishedSpeakingControl(mode: mode) {
                Button {
                    Task { await signalUserFinishedSpeaking() }
                } label: {
                    Text("我说完了")
                        .font(.system(size: 18, weight: .semibold, design: .rounded))
                        .foregroundStyle(HXColor.textPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(HXColor.cardBackground, in: Capsule(style: .continuous))
                        .overlay(
                            Capsule(style: .continuous)
                                .stroke(HXColor.glassStroke, lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
                .disabled(finishedSpeakingDisabled)
            }

            HStack(spacing: 10) {
                HStack(spacing: 8) {
                    Image(systemName: entryContext.isOnboarding ? "square.and.pencil" : "message.fill")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(HXColor.textTertiary)

                    IMESafeChatTextField(
                        text: $inputText,
                        placeholder: entryContext.isOnboarding ? "补充文字…" : "发消息…",
                        isFocused: $inputFocused,
                        fontSize: 16,
                        fontWeight: .regular,
                        isSubmitEnabled: canSendText
                    ) {
                        Task { await sendTextQuery() }
                    }
                }
                .padding(.horizontal, 14)
                .frame(height: 44)
                .frame(maxWidth: .infinity)
                .background(HXColor.surfaceGlassPrimary, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(HXColor.glassStroke, lineWidth: 1)
                )

                if VoiceModePolicy.showsComposerMicButton(mode: mode) {
                    micButton
                }
                sendButton
            }
        }
        .padding(.horizontal, 14)
        .padding(.top, 10)
    }

    private var micButton: some View {
        Button {
            guard transportMode == .segmented else { return }
            Task { await toggleSegmentedRecording() }
        } label: {
            Image(systemName: micIconName)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(HXColor.textPrimary)
                .frame(width: 44, height: 44)
                .background(HXColor.surfaceGlassPrimary, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(HXColor.glassStroke, lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
        .disabled(isSegmentedBusy)
    }

    private var micIconName: String {
        if transportMode == .segmented {
            return isSegmentedRecording ? "stop.fill" : "mic.fill"
        }
        return "mic.fill"
    }

    private var sendButton: some View {
        Button {
            Task { await sendTextQuery() }
        } label: {
            Image(systemName: "arrow.up")
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(HXColor.inverseTextPrimary)
                .frame(width: 44, height: 44)
                .background(canSendText ? HXColor.accent : HXColor.statusGray.opacity(0.35), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(!canSendText)
    }

    private var closeButton: some View {
        Button {
            Task { await closeAndDismiss() }
        } label: {
            Image(systemName: "xmark")
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(HXColor.textPrimary)
                .frame(width: 38, height: 38)
                .background(HXColor.surfaceGlassSecondary, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(HXColor.glassStroke, lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
    }

    private var voiceSettingsButton: some View {
        Button {
            showVoiceSettings = true
        } label: {
            Image(systemName: "gearshape.fill")
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(HXColor.textSecondary)
                .frame(width: 38, height: 38)
                .background(HXColor.surfaceGlassSecondary, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(HXColor.glassStroke, lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
    }

    private var voiceSettingsSheet: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text("AI 语音音色")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(HXColor.textTertiary)
                        .padding(.horizontal, 20)
                        .padding(.top, 16)
                        .padding(.bottom, 8)
                        .textCase(.uppercase)

                    voiceToneButton(tone: VoiceToneOption.available[0])
                    Divider().padding(.leading, 20)
                    voiceToneButton(tone: VoiceToneOption.available[1])
                    Divider().padding(.leading, 20)
                    voiceToneButton(tone: VoiceToneOption.available[2])
                    Divider().padding(.leading, 20)
                    voiceToneButton(tone: VoiceToneOption.available[3])

                    Text("下次开始语音对话时生效")
                        .font(.system(size: 12))
                        .foregroundStyle(HXColor.textTertiary)
                        .padding(.horizontal, 20)
                        .padding(.vertical, 12)
                }
            }
            .navigationTitle("音色设置")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("关闭") { showVoiceSettings = false }
                }
            }
        }
        .presentationDetents([.medium])
    }

    private func voiceToneButton(tone: VoiceToneOption) -> some View {
        Button {
            voiceToneID = tone.id
            showVoiceSettings = false
        } label: {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(tone.displayName)
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text(tone.description)
                        .font(.system(size: 13))
                        .foregroundStyle(HXColor.textSecondary)
                }
                Spacer()
                if tone.id == voiceToneID {
                    Image(systemName: "checkmark")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(HXColor.accent)
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 14)
        }
        .buttonStyle(.plain)
    }

    private var canSendText: Bool {
        !inputText.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines).isEmpty
    }

<<<<<<< Updated upstream
    private func offerSegmentedFallback(for error: Error) {
        guard VoiceModePolicy.supportsSegmentedFallback(mode: mode) else { return }
        segmentedFallbackMessage = VoiceModePolicy.segmentedFallbackCopy(mode: mode)
        appendDebugEvent("[fallback] segmented voice available error=\(localizedErrorMessage(error))")
    }

    private func activateSegmentedFallback() async {
        guard VoiceModePolicy.supportsSegmentedFallback(mode: mode) else { return }
        await teardownRealtimeRuntime()
        transportMode = .segmented
        segmentedFallbackMessage = nil
        errorHeadline = ""
        voiceState = .idle
        applyOrbEvent(.reset)

        if sessionID.isEmpty {
            do {
                let opened = try await store.voiceControlPlaneClient.openSegmentedSession(
                    mode: mode.sessionMode,
                    matchID: nil
                )
                sessionID = opened.sessionID
                applyConversationContext(opened.conversationContext, targetMode: mode)
            } catch {
                voiceState = .error
                applyOrbEvent(.error)
                errorHeadline = humanReadableError(error)
                store.errorMessage = localizedErrorMessage(error)
            }
        }
    }

    private func retryRealtimeVoice() async {
        store.speechService.cancelRecording()
        isSegmentedRecording = false
        isSegmentedBusy = false
        transportMode = .realtime
        segmentedFallbackMessage = nil
        await teardownRealtimeRuntime()
        await startCompanionRuntime()
    }

    private func toggleSegmentedRecording() async {
        guard transportMode == .segmented, !isSegmentedBusy else { return }

        if isSegmentedRecording {
            isSegmentedRecording = false
            isSegmentedBusy = true
            voiceState = .processing
            applyOrbEvent(.reset)
            defer { isSegmentedBusy = false }

            do {
                let transcript = try await store.speechService.stopAndTranscribe()
                lastCommittedUserTranscript = transcript
                inputText = transcript
                await sendTextQuery()
            } catch {
                store.speechService.cancelRecording()
                voiceState = .error
                applyOrbEvent(.error)
                errorHeadline = humanReadableError(error)
                store.errorMessage = localizedErrorMessage(error)
            }
            return
        }

        let granted = await store.speechService.requestPermission()
        guard granted else {
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = "麦克风权限未开启"
            store.errorMessage = "请在系统设置中开启麦克风权限后重试"
            return
        }

        do {
            try store.speechService.startRecording()
            isSegmentedRecording = true
            voiceState = .listening
            applyOrbEvent(.userSpeaking)
        } catch {
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = humanReadableError(error)
            store.errorMessage = localizedErrorMessage(error)
        }
=======
    private var finishedSpeakingDisabled: Bool {
        if voiceState == .error || voiceState == .connecting || voiceState == .processing || voiceState == .speaking {
            return true
        }
        if mode == .listeningRecord {
            return !streamingConnected || listeningReflectionBusy
        }
        return !realtimeEngineConnected
>>>>>>> Stashed changes
    }


    private func switchRuntimeForModeChange() async {
        guard !isTearingDown else { return }

        isSwitchingMode = true
        defer { isSwitchingMode = false }

        if !sessionID.isEmpty {
            appendDebugEvent("[mode-switch] reset session old=\(sessionID) target=\(mode.rawValue)")
        }
        sessionID = ""
        bootstrapResponse = nil
        transportMode = .realtime
        segmentedFallbackMessage = nil
        store.speechService.cancelRecording()
        isSegmentedRecording = false
        isSegmentedBusy = false
        lastTurnSequenceNo = 0
        turnAggregator.resetAll()
        pendingTurnQueue.removeAll()
        pendingTextTurnID = nil
        pendingTextTurnText = ""

        if mode == .listeningRecord {
            await teardownCompanionRuntime()
            await teardownStreamingRuntime(sendFinalChunk: false)
            await teardownRealtimeRuntime()
            await startListeningRecordRuntime()
        } else {
            await teardownStreamingRuntime(sendFinalChunk: false)
            await teardownRealtimeRuntime()
            await startCompanionRuntime()
        }
    }

    private func startCompanionRuntime() async {
        guard !isTearingDown else { return }

        voiceState = .connecting
        applyOrbEvent(.reset)
        errorHeadline = ""
        liveUserTranscript = ""
        liveAssistantTranscript = ""
        lastCommittedAssistantTranscript = ""
        speakerState = .none

        store.errorMessage = nil

        let micGranted = await audioCapture.requestPermission()
        guard micGranted else {
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = "麦克风权限未开启"
            // Do not set store.errorMessage here: RootView.alert fights fullScreenCover and auto-dismisses this page.
            return
        }

        do {
            try await store.ensureAuthenticated()

            //「重新连接」clears sessionID before calling here, forcing a fresh open+bootstrap.
            if sessionID.isEmpty {
<<<<<<< Updated upstream
                let opened: VoiceSessionOpenResponse
                if transportMode == .segmented {
                    opened = try await store.voiceControlPlaneClient.openSegmentedSession(
                        mode: mode.sessionMode,
                        matchID: nil
                    )
                } else {
                    opened = try await store.voiceControlPlaneClient.openSession(
                        mode: mode.sessionMode,
                        matchID: nil
                    )
=======
                let opened = try await store.withAuthRetry {
                    try await store.voiceControlPlaneClient.openSession(mode: mode.sessionMode, matchID: nil)
>>>>>>> Stashed changes
                }
                sessionID = opened.sessionID
                lastTurnSequenceNo = 0
                turnAggregator.resetAll()
                pendingTurnQueue.removeAll()
            }

            let bootstrap = try await store.withAuthRetry {
                try await store.voiceControlPlaneClient.bootstrap(
                    sessionID: sessionID,
                    mode: mode.sessionMode,
                    matchID: nil
                )
            }
            bootstrapResponse = bootstrap
            sessionID = bootstrap.sessionID
            applyConversationContext(bootstrap.conversationContext, targetMode: mode, suppressCoverageTip: true)
            appendDebugEvent("[opening] after bootstrap mode=\(mode.rawValue) onboardingMsg=\(onboardingOpeningMessage.prefix(30)) ctx=\(bootstrap.conversationContext?.openingMessage.prefix(30) ?? "nil")")

            guard let uid = store.currentUserID else {
                voiceState = .error
                applyOrbEvent(.error)
                errorHeadline = "用户未登录"
                return
            }

            lastTurnSequenceNo = 0
            turnAggregator.resetAll()
            pendingTurnQueue.removeAll()
            liveUserTranscript = ""
            lastCommittedAssistantTranscript = ""
            speakerState = .none

            do {
                try await audioPlayer.start()
                try audioPlayer.startCapture()
            } catch {
                voiceState = .error
                applyOrbEvent(.error)
                errorHeadline = "音频播放器初始化失败"
                return
            }

            audioPlayer.onPlaybackFinished = { [weak audioPlayer] in
                guard let audioPlayer else { return }
                Task { @MainActor in
                    appendDebugEvent("[playback] player finished")
                    logVoiceEvent("voice.playback.player_finished", fields: ["session": sessionID])
                    finishPlaybackIfReady()
                }
            }

            audioPlayer.onPlaybackLevel = { level in
                Task { @MainActor in
                    orbDebugCount += 1
                    if orbDebugCount % 20 == 1 {
                        appendDebugEvent("[orb-debug] level#\(orbDebugCount) raw=\(String(format: "%.3f", level)) isActive=\(isAssistantPlaybackActive) orbMode=\(orbMode) energy=\(String(format: "%.3f", playbackEnergy))")
                    }
                    guard isAssistantPlaybackActive else { return }
                    applyPlaybackLevel(CGFloat(level))
                    if assistantDisplayedCount < liveAssistantTranscript.count {
                        assistantDisplayedCount += 1
                    }
                }
            }

            audioPlayer.onDebugLog = { line in
                Task { @MainActor in
                    appendDebugEvent(line)
                }
            }

            beginRealtimeEventLoop()

            let memorySummary = bootstrap.memoryContext.summaryText
            let systemRole: String?
            let dialogContext: [[String: Any]]?
            let archivePending = archiveCollectionPending
            if mode == .onboarding {
                systemRole = buildOnboardingSystemRole(memorySummary: memorySummary)
                let opening = VoiceModePolicy.assistantOpeningMessage(
                    mode: mode,
                    onboardingOpeningMessage: onboardingOpeningMessage
                ) ?? ""
                dialogContext = opening.isEmpty ? nil : [
                    ["role": "user", "text": ""],
                    ["role": "assistant", "text": opening],
                ]
            } else if mode == .companion, archivePending {
                systemRole = buildCompanionArchiveSystemRole(memorySummary: memorySummary)
                let opening = VoiceModePolicy.assistantOpeningMessage(
                    mode: mode,
                    onboardingOpeningMessage: "",
                    archiveCollectionPending: true
                ) ?? ""
                dialogContext = opening.isEmpty ? nil : [
                    ["role": "user", "text": ""],
                    ["role": "assistant", "text": opening],
                ]
            } else if mode == .companion {
                systemRole = buildCompanionDailySystemRole(memorySummary: memorySummary)
                let opening = VoiceModePolicy.assistantOpeningMessage(
                    mode: mode,
                    onboardingOpeningMessage: "",
                    archiveCollectionPending: false
                ) ?? ""
                dialogContext = opening.isEmpty ? nil : [
                    ["role": "user", "text": ""],
                    ["role": "assistant", "text": opening],
                ]
            } else if mode == .listeningRecord {
                // listening_record replies mainly via text-turn; still set systemRole
                // so any realtime dialog stays 婚恋-focused before 画像 is complete.
                systemRole = archivePending
                    ? buildListeningArchiveSystemRole(memorySummary: memorySummary)
                    : buildListeningDailySystemRole(memorySummary: memorySummary)
                let opening = VoiceModePolicy.assistantOpeningMessage(
                    mode: mode,
                    onboardingOpeningMessage: "",
                    archiveCollectionPending: archivePending
                ) ?? ""
                dialogContext = opening.isEmpty ? nil : [
                    ["role": "user", "text": ""],
                    ["role": "assistant", "text": opening],
                ]
            } else {
                systemRole = nil
                dialogContext = nil
            }
            try await realtimeEngine.start(
                bootstrap: bootstrap,
                userID: uid,
                voiceTone: voiceToneID,
                memorySummary: memorySummary,
                systemRole: systemRole,
                dialogContext: dialogContext,
                endSmoothWindowMs: VoiceModePolicy.endSmoothWindowMs(mode: mode)
            )

            let bytesPerSecond = 16000 * 2
            let chunkMs = 20
            let chunkSize = bytesPerSecond * chunkMs / 1000
            listeningChunkBuffer.removeAll(keepingCapacity: false)

            audioPlayer.onAudioCaptured = { data in
                let micPeak = PlaybackAudioLevel.rawPeak(fromPCM16: Data(data))
                if isAssistantPlaybackActive {
                    let interruptLevel: Float = 0.5
                    let minFrames = 15
                    if micPeak > interruptLevel {
                        interruptEnergyCounter += 1
                        if interruptEnergyCounter >= minFrames {
                            appendDebugEvent("[interrupt] local energy barge-in frames=\(interruptEnergyCounter)")
                            audioPlayer.flushPlayback()
                            isAssistantPlaybackActive = false
                            serverAudioStreamEnded = false
                            turnAggregator.markInterrupted()
                            outputLevel = 0
                            playbackEnergy = 0
                            speechCadence = 0
                            interruptEnergyCounter = 0
                            applyOrbEvent(.userSpeaking)
                            voiceState = .listening
                        }
                    } else {
                        interruptEnergyCounter = 0
                    }
                } else {
                    interruptEnergyCounter = 0
                    // Listening: feed smoothed mic level so the orb reacts while you speak.
                    let mappedMic = OrbEnergyMapping.mapped(CGFloat(micPeak))
                    Task { @MainActor in
                        listeningEnergy = max(listeningEnergy * 0.82, mappedMic)
                    }
                }
                listeningChunkBuffer.append(data)
                while listeningChunkBuffer.count >= chunkSize {
                    let chunk = listeningChunkBuffer.prefix(chunkSize)
                    listeningChunkBuffer.removeFirst(chunkSize)
                    Task {
                        await realtimeEngine.sendAudio(data: chunk)
                    }
                }
            }

            realtimeEngineConnected = true
            voiceState = .listening
            applyOrbEvent(.userListening)
        } catch {
            audioCapture.stop()
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = humanReadableError(error)
<<<<<<< Updated upstream
            store.errorMessage = localizedErrorMessage(error)
            offerSegmentedFallback(for: error)
=======
>>>>>>> Stashed changes
            appendDebugEvent("[net] companion bootstrap failed: \(localizedErrorMessage(error))")
        }
    }

    private func beginRealtimeEventLoop() {
        let stream = realtimeEngine.events()
        eventTask = Task {
            do {
                for try await event in stream {
                    await handleRealtimeEvent(event)
                }
            } catch {
                guard !isTearingDown else { return }
                realtimeEngineConnected = false
                voiceState = .error
                applyOrbEvent(.error)
                errorHeadline = "语音连接中断"
<<<<<<< Updated upstream
                store.errorMessage = localizedErrorMessage(error)
                offerSegmentedFallback(for: error)
=======
>>>>>>> Stashed changes
            }
        }
    }

    private func handleRealtimeEvent(_ event: RealtimeEngineEvent) async {
        switch event {
        case let .debugTrace(line):
            appendDebugEvent(line)
            if line.hasPrefix("[realtime]") {
                logVoiceEvent("realtime.trace", fields: ["msg": line])
            }

        case .connectionStarted:
            logVoiceEvent("realtime.connection.started", fields: ["session": sessionID])

        case let .connectionFailed(error):
            logVoiceEvent("realtime.connection.failed", fields: ["error": error])
<<<<<<< Updated upstream
            offerSegmentedFallback(
                for: VoiceControlPlaneError(code: "REALTIME_CONNECTION_FAILED", message: error)
            )
=======
            guard !isTearingDown else { return }
            realtimeEngineConnected = false
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = error.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                ? "连接失败"
                : error
>>>>>>> Stashed changes

        case .connectionFinished:
            logVoiceEvent("realtime.connection.finished", fields: ["session": sessionID])

        case let .sessionStarted(dialogID):
            logVoiceEvent("realtime.session.started", fields: ["session": sessionID, "dialog_id": dialogID ?? "none"])
            appendDebugEvent("[realtime] session started dialog_id=\(dialogID ?? "none")")
            appendDebugEvent("[opening] dispatching sendSessionOpeningMessage mode=\(mode.rawValue) onboardingMsg=\(onboardingOpeningMessage.prefix(30))")
            Task { await sendSessionOpeningMessage() }

        case .sessionFinished:
            logVoiceEvent("realtime.session.finished", fields: ["session": sessionID])

        case let .sessionFailed(error):
            logVoiceEvent("realtime.session.failed", fields: ["error": error])
<<<<<<< Updated upstream
            offerSegmentedFallback(
                for: VoiceControlPlaneError(code: "REALTIME_SESSION_FAILED", message: error)
            )
=======
            guard !isTearingDown else { return }
            realtimeEngineConnected = false
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = error.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                ? "会话失败"
                : error
>>>>>>> Stashed changes

        case let .asrPartial(text):
            guard mode != .listeningRecord else { return }
            let partial = text.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            guard !partial.isEmpty else { return }
            userUtteranceInProgress = true
            lastUserPartialAt = CACurrentMediaTime()
            if isAssistantPlaybackActive {
                let isEcho = asrMatchesAssistantResponse(partial)
                appendDebugEvent("[orb-debug] ASR partial while playing echo=\(isEcho) text='\(partial.prefix(20))' orbMode=\(orbMode) voiceState=\(voiceState)")
                if isEcho {
                    appendDebugEvent("[orb-debug] ASR blocked as echo, keeping playback alive")
                }
            }
            logPossibleEcho(asrText: partial, phase: "partial")
            liveUserTranscript = partial
            speakerState = .user
            markInputActivity(strength: 0.84)
            if !isAssistantPlaybackActive {
                voiceState = .listening
                applyOrbEvent(.userSpeaking)
            }
            // If AI started early while user is still talking, stop playback so we don't talk over them.
            if isAssistantPlaybackActive, !asrMatchesAssistantResponse(partial) {
                appendDebugEvent("[orb-debug] ASR barge-in triggered — killing playback to avoid interrupting user")
                audioPlayer.flushPlayback()
                isAssistantPlaybackActive = false
                serverAudioStreamEnded = false
                turnAggregator.markInterrupted()
                outputLevel = 0
                playbackEnergy = 0
                speechCadence = 0
                appendDebugEvent("[interrupt] barge-in on partial ASR")
            }

        case let .asrFinal(text):
            guard mode != .listeningRecord else { return }
            let final = text.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            guard !final.isEmpty else { return }
            let now = CACurrentMediaTime()
            if final == lastASRFinalText, now - lastASRFinalTime < 0.4 { return }
            lastASRFinalText = final
            lastASRFinalTime = now
            userUtteranceInProgress = false
            logVoiceEvent("voice.turn.user_final", fields: ["session": sessionID, "chars": "\(final.count)", "mode": mode.rawValue])
            liveUserTranscript = final
            liveAssistantTranscript = ""
            lastCommittedUserTranscript = final
            lastCommittedAssistantTranscript = ""
            speakerState = .user
            turnAggregator.onUserFinal(final)
            markInputActivity(strength: 0.96)
            outputLevel = 0
            playbackEnergy = 0
            speechCadence = 0
            lastAssistantDeltaAt = nil
            applyOrbEvent(.userSpeaking)
            if !isAssistantPlaybackActive {
                voiceState = .processing
            }

        case .asrEnded:
            guard mode != .listeningRecord else { return }
            userUtteranceInProgress = false
            appendDebugEvent("[timeline] asr_ended")

        case let .assistantTextDelta(content):
            guard mode != .listeningRecord else { return }
            let trimmed = content.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            if trimmed.isEmpty { return }
            let wasEmpty = liveAssistantTranscript.isEmpty
            withAnimation(.easeOut(duration: 0.08)) {
                liveAssistantTranscript += content
                resolvePendingAssistantSentenceRangeIfPossible()
                speakerState = .assistant
            }
            await Task.yield()
            logVoiceEvent("voice.turn.assistant_delta", fields: ["session": sessionID, "chars": "\(content.count)"])
            if wasEmpty {
                appendDebugEvent("[timeline] first_assistant_delta")
                logVoiceEvent("timeline.first_assistant_delta", fields: [:])
            }
            turnAggregator.onAssistantDelta(content)
            markOutputActivity(strength: 0.66)
            updateSpeechCadence(with: content)
            if !isAssistantPlaybackActive {
                voiceState = .processing
            }

        case .assistantTextDone:
            guard mode != .listeningRecord else { return }
            logVoiceEvent("voice.turn.assistant_done", fields: ["session": sessionID])
            turnAggregator.onAssistantDone(liveAssistantTranscript)
            finalizeAssistantStreamingIfNeeded(fallbackText: liveAssistantTranscript)
            markOutputActivity(strength: 0.78)
            if !isAssistantPlaybackActive {
                voiceState = .processing
            }
            scheduleSpeechCadenceDecay(delayMs: 500)

        case let .sentenceStart(text):
            guard mode != .listeningRecord else { return }
            if shouldHoldAssistantPlaybackForUserSpeech {
                appendDebugEvent("[turn-taking] hold sentenceStart while user still speaking text='\(text.prefix(16))'")
                return
            }
            appendDebugEvent("[orb-debug] sentenceStart text='\(text.prefix(16))' orbMode=\(orbMode)")
            isAssistantPlaybackActive = true
            serverAudioStreamEnded = false
            speakerState = .assistant
            beginAssistantSentenceReveal(text: text)
            applyOrbEvent(.assistantPlaybackStarted)
            outputLevel = max(outputLevel, 0.18)
            playbackEnergy = max(playbackEnergy, 0.12)
            speechCadence = 0.75
            voiceState = .speaking

        case .sentenceEnd:
            guard mode != .listeningRecord else { return }
            resolvePendingAssistantSentenceRangeIfPossible()
            scheduleSpeechCadenceDecay(delayMs: 300)
            appendDebugEvent("[timeline] sentence_end")

        case let .audioData(data):
            guard mode != .listeningRecord else { return }
            if shouldHoldAssistantPlaybackForUserSpeech {
                return
            }
            guard isAssistantPlaybackActive else { return }
            speechCadence = min(speechCadence + 0.08, 0.92)
            recordAssistantSentenceAudio(data)
            audioPlayer.enqueueAudio(data)

        case .audioEnded:
            guard mode != .listeningRecord else { return }
            guard isAssistantPlaybackActive else { return }
            appendDebugEvent("[orb-debug] audioEnded received scheduledCount=\(audioPlayer.scheduledCount) orbMode=\(orbMode)")
            serverAudioStreamEnded = true
            finishPlaybackIfReady()

        case let .usageResponse(inputTextTokens, inputAudioTokens, outputTextTokens, outputAudioTokens):
            appendDebugEvent("[usage] in_text=\(inputTextTokens) in_audio=\(inputAudioTokens) out_text=\(outputTextTokens) out_audio=\(outputAudioTokens)")

        case let .error(code, message):
            logVoiceEvent("realtime.error", fields: ["code": "\(code)", "message": message])
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = "实时语音错误 (\(code))"
<<<<<<< Updated upstream
            store.errorMessage = message
            offerSegmentedFallback(
                for: VoiceControlPlaneError(code: "REALTIME_ERROR_\(code)", message: message)
            )
=======
>>>>>>> Stashed changes
        }
    }

    private func teardownCompanionRuntime() async {
        let hadRealtimeState = realtimeEngineConnected || eventTask != nil || bootstrapResponse?.mode == VoiceSessionMode.companion.rawValue
        guard hadRealtimeState else { return }
        realtimeAudioCaptureTask?.cancel()
        realtimeAudioCaptureTask = nil
        audioPlayer.stopCapture()
        audioPlayer.onDebugLog = nil
        listeningChunkBuffer.removeAll(keepingCapacity: false)
        await realtimeEngine.disconnect()
        realtimeEngineConnected = false
        audioPlayer.destroy()
        liveUserTranscript = ""
        lastCommittedUserTranscript = ""
        speechCadence = 0
        outputLevel = 0
        playbackEnergy = 0
        isAssistantPlaybackActive = false
        serverAudioStreamEnded = false
    }

    private func teardownRealtimeRuntime() async {
        await teardownCompanionRuntime()
        eventTask?.cancel()
        eventTask = nil
    }

    private func teardownStreamingRuntime(sendFinalChunk: Bool) async {
        guard streamingConnected || !listeningChunkBuffer.isEmpty else { return }

        if sendFinalChunk, !listeningChunkBuffer.isEmpty {
            let committedSequenceBeforeFlush = lastTurnSequenceNo
            let queuedTurnsBeforeFlush = pendingTurnQueue.count
            let finalChunk = listeningChunkBuffer
            listeningChunkBuffer.removeAll(keepingCapacity: false)
            await streamingASRClient.sendAudioChunk(finalChunk, isLast: true)
            try? await Task.sleep(for: .milliseconds(350))
            let fallback = liveUserTranscript.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            let turnCommittedDuringFlush = lastTurnSequenceNo > committedSequenceBeforeFlush || pendingTurnQueue.count > queuedTurnsBeforeFlush
            if !fallback.isEmpty, !turnCommittedDuringFlush {
                lastCommittedUserTranscript = fallback
                turnAggregator.onUserFinal(fallback)
                await commitCurrentTurn(interrupted: false, providerName: "doubao-sauc-asr")
                liveUserTranscript = ""
            }
        }

        streamingEventTask?.cancel()
        streamingEventTask = nil
        await resetStreamingRuntimeState()
    }

    private func startListeningRecordRuntime() async {
        guard !isTearingDown else { return }

        voiceState = .connecting
        applyOrbEvent(.reset)
        errorHeadline = ""
        liveUserTranscript = ""
        liveAssistantTranscript = ""
        lastCommittedAssistantTranscript = ""
        speakerState = .none
        discoveryPollTask?.cancel()
        discoveryPollTask = nil
        discoveredItems.removeAll()
        onboardingInsights.removeAll()
        isAnalyzing = false
        lastDisplayedMemoryVersion = 0
        lastDisplayedDiscoveryText = ""
        discoveryCount = 0
        onboardingCelebratedExtract = false

        store.errorMessage = nil

        let micGranted = await audioCapture.requestPermission()
        guard micGranted else {
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = "麦克风权限未开启"
            return
        }

        do {
            try await store.ensureAuthenticated()

            if sessionID.isEmpty {
                let opened = try await store.withAuthRetry {
                    try await store.voiceControlPlaneClient.openSession(mode: .listeningRecord, matchID: nil)
                }
                sessionID = opened.sessionID
                lastTurnSequenceNo = 0
                turnAggregator.resetAll()
                pendingTurnQueue.removeAll()
            }

            let bootstrap = try await store.withAuthRetry {
                try await store.voiceControlPlaneClient.bootstrap(
                    sessionID: sessionID,
                    mode: .listeningRecord,
                    matchID: nil
                )
            }
            sessionID = bootstrap.sessionID
            applyConversationContext(bootstrap.conversationContext, targetMode: .listeningRecord, suppressCoverageTip: true)

            let session = bootstrap.providerSession
            guard let wsURL = session.wsURL, !wsURL.isEmpty,
                  let apiKey = session.apiKey, !apiKey.isEmpty,
                  let resourceID = session.resourceID, !resourceID.isEmpty else {
                voiceState = .error
                applyOrbEvent(.error)
                errorHeadline = "连接参数不完整"
                return
            }

            let config = StreamingASRClient.Config(
                wsURL: wsURL,
                apiKey: apiKey,
                resourceID: resourceID,
                uid: store.currentUserID.map(String.init) ?? "0"
            )

            lastTurnSequenceNo = 0
            turnAggregator.resetAll()
            pendingTurnQueue.removeAll()
            liveUserTranscript = ""
            lastCommittedAssistantTranscript = ""
            speakerState = .none

            let chunkMs = 200
            let bytesPerSecond = 16000 * 2
            let chunkSize = bytesPerSecond * chunkMs / 1000
            listeningChunkBuffer.removeAll(keepingCapacity: false)

            audioCapture.onAudioChunk = { data in
                listeningChunkBuffer.append(data)
                if listeningChunkBuffer.count >= chunkSize {
                    let chunk = listeningChunkBuffer
                    listeningChunkBuffer.removeAll(keepingCapacity: true)
                    Task {
                        await self.streamingASRClient.sendAudioChunk(chunk, isLast: false)
                    }
                }
            }

            try await streamingASRClient.start(config: config)
            startStreamingEventLoop()
            try audioCapture.start()

            listeningUtteranceBuffer = ""
            listeningReflectionBusy = false
            streamingConnected = true
            voiceState = .listening
            applyOrbEvent(.userListening)
        } catch {
            audioCapture.stop()
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = humanReadableError(error)
        }
    }

    private func startStreamingEventLoop() {
        streamingEventTask = Task {
            let stream = await streamingASRClient.events()
            do {
                for try await event in stream {
                    await handleStreamingASREvent(event)
                }
            } catch {
                guard !isTearingDown else { return }
                await failStreamingRuntime(
                    headline: "流式语音识别中断",
                    message: localizedErrorMessage(error)
                )
            }
        }
    }

    private func handleStreamingASREvent(_ event: StreamingASRClient.Event) async {
        switch event {
        case let .partial(text):
            let trimmed = text.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return }
            liveUserTranscript = trimmed
            speakerState = .user
            markInputActivity(strength: 0.84)
            voiceState = .listening
            applyOrbEvent(.userSpeaking)

        case let .final(text):
            let trimmed = text.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return }
            // Accumulate until explicit「我说完了」— do not auto-commit or auto-reply on silence.
            if listeningUtteranceBuffer.isEmpty {
                listeningUtteranceBuffer = trimmed
            } else if !listeningUtteranceBuffer.contains(trimmed) {
                listeningUtteranceBuffer += " \(trimmed)"
            }
            liveUserTranscript = listeningUtteranceBuffer
            lastCommittedUserTranscript = listeningUtteranceBuffer
            speakerState = .user
            markInputActivity(strength: 0.96)
            outputLevel = 0
            voiceState = streamingConnected ? .listening : .idle
            applyOrbEvent(streamingConnected ? .userListening : .reset)

        case .completed:
            voiceState = streamingConnected ? .listening : .idle
            applyOrbEvent(streamingConnected ? .userListening : .reset)

        case let .error(message):
            await failStreamingRuntime(headline: message, message: message)
        }
    }

    private func resetStreamingRuntimeState() async {
        streamingConnected = false
        audioCapture.stop()
        audioCapture.onAudioChunk = nil
        await streamingASRClient.close()
        listeningChunkBuffer.removeAll(keepingCapacity: false)
        liveUserTranscript = ""
        lastCommittedUserTranscript = ""
        inputLevel = 0
        isMicCapturing = false
    }

    private func failStreamingRuntime(headline: String, message: String) async {
        await resetStreamingRuntimeState()
        voiceState = .error
        applyOrbEvent(.error)
        errorHeadline = headline
        // Keep error inline; RootView.alert would dismiss this fullScreenCover.
    }

    private func sendTextQuery() async {
        let text = inputText.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        let requestTurnID: String
        if pendingTextTurnText == text, let pendingTextTurnID {
            requestTurnID = pendingTextTurnID
        } else {
            requestTurnID = UUID().uuidString
            pendingTextTurnID = requestTurnID
            pendingTextTurnText = text
        }
        inputText = ""
        inputFocused = false
        liveUserTranscript = text
        liveAssistantTranscript = ""
        speakerState = .user
        voiceState = .processing
        var deltaCount = 0
        var streamedChars = 0

        appendDebugEvent("[net] text-turn start mode=\(mode.rawValue) session=\(sessionID.isEmpty ? "new" : sessionID) chars=\(text.count)")
        logVoiceEvent(
            "voice.text_turn.started",
            fields: [
                "session": sessionID.isEmpty ? "new" : sessionID,
                "mode": mode.rawValue,
                "chars": "\(text.count)",
            ]
        )

        do {
            if sessionID.isEmpty {
                let opened = try await store.voiceControlPlaneClient.openSession(mode: mode.sessionMode, matchID: nil)
                sessionID = opened.sessionID
                lastTurnSequenceNo = 0
                turnAggregator.resetAll()
                applyConversationContext(opened.conversationContext, targetMode: mode, suppressCoverageTip: true)
            }
            let stream = store.voiceControlPlaneClient.textTurn(
                sessionID: sessionID,
                text: text,
                turnID: requestTurnID
            )
            for try await envelope in stream {
                switch envelope.type {
                case "delta":
                    let chunk = envelope.text ?? ""
                    deltaCount += 1
                    streamedChars += chunk.count
                    liveAssistantTranscript += chunk
                    speakerState = .assistant
                    if deltaCount == 1 {
                        appendDebugEvent("[net] text-turn first delta chars=\(chunk.count) session=\(sessionID)")
                        logVoiceEvent(
                            "voice.text_turn.first_delta",
                            fields: [
                                "session": sessionID,
                                "mode": mode.rawValue,
                                "chars": "\(chunk.count)",
                            ]
                        )
                    }
                    await Task.yield()
                case "meta":
                    if let sid = envelope.sessionId {
                        sessionID = sid
                    }
                    if let meta = envelope.onboardingMeta {
                        applyOnboardingMeta(meta)
                    }
                    lastCommittedAssistantTranscript = envelope.assistantMessage ?? ""
                    appendDebugEvent(
                        "[net] text-turn meta turn=\(envelope.turnId ?? "nil") memory=\(envelope.memoryVersion.map(String.init) ?? "nil") assistantChars=\((envelope.assistantMessage ?? "").count) deltas=\(deltaCount)"
                    )
                    logVoiceEvent(
                        "voice.text_turn.meta",
                        fields: [
                            "session": sessionID,
                            "turn_id": envelope.turnId ?? "nil",
                            "memory_version": envelope.memoryVersion.map(String.init) ?? "nil",
                            "assistant_chars": "\((envelope.assistantMessage ?? "").count)",
                            "delta_count": "\(deltaCount)",
                        ]
                    )
                case "done":
                    pendingTextTurnID = nil
                    pendingTextTurnText = ""
                    appendDebugEvent("[net] text-turn done session=\(sessionID) deltas=\(deltaCount) streamedChars=\(streamedChars)")
                    logVoiceEvent(
                        "voice.text_turn.done",
                        fields: [
                            "session": sessionID,
                            "mode": mode.rawValue,
                            "delta_count": "\(deltaCount)",
                            "streamed_chars": "\(streamedChars)",
                        ]
                    )
                    lastCommittedUserTranscript = text.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
                    lastTurnSequenceNo += 1
                    turnAggregator.setSequenceBase(lastTurnSequenceNo)
                    liveUserTranscript = ""
                    liveAssistantTranscript = ""
                    speakerState = .none
                    if entryContext.isOnboarding || mode == .listeningRecord || mode == .companion {
                        startDiscoveryPolling()
                    }
                    if realtimeEngineConnected || streamingConnected {
                        voiceState = .listening
                        applyOrbEvent(.userListening)
                    } else {
                        voiceState = .idle
                        applyOrbEvent(.reset)
                    }
                case "error":
                    throw VoiceControlPlaneError(
                        code: "TEXT_TURN_FAILED",
                        message: envelope.message ?? "AI 暂时不可用"
                    )
                default:
                    break
                }
            }
        } catch {
            inputText = text
            speakerState = .none
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = humanReadableError(error)
            appendDebugEvent("[net] text-turn failed after deltas=\(deltaCount) chars=\(streamedChars): \(localizedErrorMessage(error))")
            logVoiceEvent(
                "voice.text_turn.failed",
                fields: [
                    "session": sessionID,
                    "mode": mode.rawValue,
                    "delta_count": "\(deltaCount)",
                    "streamed_chars": "\(streamedChars)",
                    "error": localizedErrorMessage(error),
                ]
            )
        }
    }

    private func sendSessionOpeningMessage() async {
        appendDebugEvent("[opening] enter mode=\(mode.rawValue) onboardingMsg=\(onboardingOpeningMessage.prefix(30))")

        guard let opening = VoiceModePolicy.assistantOpeningMessage(
            mode: mode,
            onboardingOpeningMessage: onboardingOpeningMessage
        ) else {
            appendDebugEvent("[opening] assistantOpeningMessage returned nil - aborting")
            return
        }

        appendDebugEvent("[opening] got opening=\(opening.prefix(30)) setting liveAssistantTranscript")
        resetAssistantRevealState()
        liveAssistantTranscript = opening
        speakerState = .assistantOpening

        appendDebugEvent("[opening] dispatching realtime TTS say_hello")
        await realtimeEngine.sendSayHello(text: opening)
        appendDebugEvent("[opening] done liveAssistantTranscript=\(liveAssistantTranscript.prefix(30)))")
    }

    /// User finished this speaking turn. Keep the voice session open and let AI continue coaching.
    private func signalUserFinishedSpeaking() async {
        guard VoiceModePolicy.showsFinishedSpeakingControl(mode: mode) else { return }

        if mode == .listeningRecord {
            await finishListeningRecordUtterance()
            return
        }

        guard realtimeEngineConnected else { return }

        userUtteranceInProgress = false
        lastUserPartialAt = 0
        appendDebugEvent("[turn-taking] user finished speaking — EndASR, keep session for AI guidance")
        logVoiceEvent(
            "voice.turn.user_finished_speaking",
            fields: ["session": sessionID, "mode": mode.rawValue]
        )

        if voiceState != .speaking, voiceState != .error {
            voiceState = .processing
        }

        await realtimeEngine.sendEndASR()
    }

    /// listening_record: stop accumulating ASR, request summarize+feedback via text-turn, keep session open.
    private func finishListeningRecordUtterance() async {
        guard !listeningReflectionBusy else { return }
        let live = liveUserTranscript.trimmingCharacters(in: .whitespacesAndNewlines)
        let buffered = listeningUtteranceBuffer.trimmingCharacters(in: .whitespacesAndNewlines)
        var text = buffered
        if !live.isEmpty {
            if text.isEmpty {
                text = live
            } else if live != text, !text.contains(live) {
                text = "\(text) \(live)"
            }
        }
        text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else {
            errorHeadline = ""
            appendDebugEvent("[listening] finished speaking but transcript empty")
            return
        }

        listeningReflectionBusy = true
        listeningUtteranceBuffer = ""
        liveUserTranscript = text
        lastCommittedUserTranscript = text
        liveAssistantTranscript = ""
        lastCommittedAssistantTranscript = ""
        speakerState = .user
        voiceState = .processing
        applyOrbEvent(.reset)
        appendDebugEvent("[listening] user finished speaking — text-turn reflection chars=\(text.count)")
        logVoiceEvent(
            "voice.turn.user_finished_speaking",
            fields: ["session": sessionID, "mode": mode.rawValue, "chars": "\(text.count)"]
        )

        // Reuse text-turn path (inputText temporarily unused).
        inputText = text
        await sendTextQuery()
        listeningReflectionBusy = false
    }

    private func closeAndDismiss() async {
        let isOnboarding = entryContext.isOnboarding
        let shouldFinalizeBeforeDismiss = VoiceModePolicy.usesStreamingASR(mode: mode)

        await teardown(finalize: shouldFinalizeBeforeDismiss)

        if isOnboarding {
            store.voiceSyncStatus = .syncing
        }

        dismiss()

        Task {
            if isOnboarding {
                let ok = await finalizeSessionIfNeeded()
                if ok {
                    store.voiceSyncStatus = .succeeded
                } else {
                    store.voiceSyncStatus = .failed(store.errorMessage ?? "语音记录同步失败")
                }
            } else if !shouldFinalizeBeforeDismiss {
                _ = await finalizeSessionIfNeeded()
            }
        }
    }

    private func teardown(finalize: Bool) async {
        guard !isTearingDown else { return }
        isTearingDown = true
        defer { isTearingDown = false }

        logVoiceEvent(
            "voice.runtime.teardown.started",
            fields: ["session": sessionID, "finalize": finalize ? "1" : "0"]
        )

        await teardownStreamingRuntime(sendFinalChunk: finalize)
        await teardownCompanionRuntime()
        discoveryPollTask?.cancel()
        discoveryPollTask = nil
        eventTask?.cancel()
        eventTask = nil
        store.speechService.cancelRecording()
        isSegmentedRecording = false
        isSegmentedBusy = false
        isMicCapturing = false
        inputLevel = 0
        outputLevel = 0
        speechCadence = 0
        cadenceDecayNonce = 0
        lastAssistantDeltaAt = nil
        applyOrbEvent(.reset)
        isAssistantPlaybackActive = false
        serverAudioStreamEnded = false
        assistantCommitFallbackNonce = 0
        assistantPlaybackGeneration += 1
        liveUserTranscript = ""
        liveAssistantTranscript = ""
        lastCommittedUserTranscript = ""
        lastCommittedAssistantTranscript = ""
        speakerState = .none
        discoveredItems.removeAll()
        onboardingInsights.removeAll()
        isAnalyzing = false
        lastDisplayedMemoryVersion = 0
        lastDisplayedDiscoveryText = ""
        discoveryCount = 0
        if voiceState != .error {
            voiceState = .idle
        }

        if finalize {
            await finalizeSessionIfNeeded()
        }

        logVoiceEvent("voice.runtime.teardown.finished", fields: ["finalize": finalize ? "1" : "0"])
    }

    private func finalizeSessionIfNeeded() async -> Bool {
        let sid = sessionID
        guard !sid.isEmpty else { return true }
        logVoiceEvent("voice.session.finalize.requested", fields: ["session": sid, "reason": "user_ended"])
        await flushPendingTurnsIfNeeded()
        var ok = true
        do {
            _ = try await store.voiceControlPlaneClient.finalize(sessionID: sid, reason: "user_ended")
            logVoiceEvent("voice.session.finalize.succeeded", fields: ["session": sid, "reason": "user_ended"])
        } catch {
            store.errorMessage = localizedErrorMessage(error)
            ok = false
            logVoiceEvent(
                "voice.session.finalize.failed",
                fields: ["session": sid, "error": localizedErrorMessage(error)]
            )
        }
        sessionID = ""
        lastTurnSequenceNo = 0
        turnAggregator.resetAll()
        return ok
    }

    private func refreshMicActivity() {
        guard realtimeEngineConnected || streamingConnected else {
            isMicCapturing = false
            inputLevel = 0
            return
        }
        micActivityNonce += 1
        let nonce = micActivityNonce
        isMicCapturing = true
        markInputActivity(strength: 0.58)
        Task {
            try? await Task.sleep(for: .milliseconds(700))
            guard nonce == micActivityNonce else { return }
            await MainActor.run {
        isMicCapturing = false
        inputLevel = 0
        playbackEnergy = 0
    }
        }
    }

    private func markInputActivity(strength: CGFloat) {
        let clamped = max(0, min(strength, 1))
        inputLevel = max(inputLevel * 0.76, clamped)
    }

    private func markOutputActivity(strength: CGFloat) {
        let clamped = max(0, min(strength, 1))
        outputActivityNonce += 1
        let nonce = outputActivityNonce
        outputLevel = max(outputLevel * 0.72, clamped)
        Task {
            try? await Task.sleep(for: .milliseconds(420))
            guard nonce == outputActivityNonce else { return }
            await MainActor.run {
                outputLevel = max(0, outputLevel * 0.34)
            }
        }
    }

    private func finishPlaybackIfReady() {
        if !serverAudioStreamEnded {
            appendDebugEvent("[orb-debug] finishPlaybackIfReady SKIP: server stream not ended yet")
            return
        }
        if audioPlayer.scheduledCount > 0 {
            appendDebugEvent("[orb-debug] finishPlaybackIfReady SKIP: still \(audioPlayer.scheduledCount) buffers queued")
            return
        }
        guard isAssistantPlaybackActive else {
            appendDebugEvent("[orb-debug] finishPlaybackIfReady SKIP: already not active")
            return
        }

        appendDebugEvent("[orb-debug] finishPlaybackIfReady DONE: clearing playback state")
        revealEntireAssistantTranscript()
        finalizeAssistantStreamingIfNeeded(fallbackText: liveAssistantTranscript)
        isAssistantPlaybackActive = false
        serverAudioStreamEnded = false
        outputLevel = 0
        playbackEnergy = 0
        speechCadence = 0
        lastAssistantDeltaAt = nil
        applyOrbEvent(realtimeEngineConnected ? .assistantPlaybackFinished : .reset)
        speakerState = .none
        voiceState = .listening
        applyOrbEvent(.userListening)
        Task { await commitCurrentTurn(interrupted: false, providerName: "doubao-realtime") }
    }

    private func applyPlaybackLevel(_ rawPeak: CGFloat) {
        playbackEnergy = OrbEnergyMapping.mapped(rawPeak)
        outputLevel = min(max(outputLevel * 0.88, playbackEnergy * 0.9), 1)
        advanceAssistantRevealForPlaybackTick()
    }

    private func beginAssistantSentenceReveal(text: String) {
        let sentence = text.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
        guard !sentence.isEmpty else { return }
        completeActiveAssistantSentenceReveal()
        pendingAssistantSentenceText = sentence
        activeAssistantSentenceStartCount = assistantDisplayedCount
        activeAssistantSentenceEndCount = assistantDisplayedCount
        activeAssistantSentenceQueuedTicks = 0
        activeAssistantSentencePlayedTicks = 0
        resolvePendingAssistantSentenceRangeIfPossible()
    }

    private func resolvePendingAssistantSentenceRangeIfPossible() {
        guard let sentence = pendingAssistantSentenceText,
              let range = liveAssistantTranscript.range(of: sentence, options: .backwards) else {
            return
        }

        activeAssistantSentenceStartCount = liveAssistantTranscript.distance(
            from: liveAssistantTranscript.startIndex,
            to: range.lowerBound
        )
        activeAssistantSentenceEndCount = liveAssistantTranscript.distance(
            from: liveAssistantTranscript.startIndex,
            to: range.upperBound
        )
        pendingAssistantSentenceText = nil
        assistantDisplayedCount = max(assistantDisplayedCount, activeAssistantSentenceStartCount)
        updateAssistantDisplayedCountForCurrentSentence()
    }

    private func recordAssistantSentenceAudio(_ data: Data) {
        guard activeAssistantSentenceEndCount > activeAssistantSentenceStartCount || pendingAssistantSentenceText != nil else {
            return
        }
        let bytesPerPlaybackTick = 1440 * MemoryLayout<Int16>.size
        let queuedTicks = max(Int(ceil(Double(data.count) / Double(bytesPerPlaybackTick))), 1)
        activeAssistantSentenceQueuedTicks += queuedTicks
    }

    private func advanceAssistantRevealForPlaybackTick() {
        guard activeAssistantSentenceEndCount > activeAssistantSentenceStartCount || pendingAssistantSentenceText != nil else {
            return
        }
        activeAssistantSentencePlayedTicks += 1
        updateAssistantDisplayedCountForCurrentSentence()
    }

    private func updateAssistantDisplayedCountForCurrentSentence() {
        guard activeAssistantSentenceEndCount > activeAssistantSentenceStartCount else { return }
        let sentenceLength = activeAssistantSentenceEndCount - activeAssistantSentenceStartCount
        guard sentenceLength > 0 else { return }

        let heuristicTicks = max(sentenceLength * 4, 12)
        let targetTicks = max(heuristicTicks, activeAssistantSentenceQueuedTicks)
        let playedTicks = min(activeAssistantSentencePlayedTicks, targetTicks)
        let revealedChars = min(sentenceLength, Int((Double(playedTicks) / Double(targetTicks)) * Double(sentenceLength)))
        assistantDisplayedCount = max(assistantDisplayedCount, activeAssistantSentenceStartCount + revealedChars)
    }

    private func completeActiveAssistantSentenceReveal() {
        resolvePendingAssistantSentenceRangeIfPossible()
        if activeAssistantSentenceEndCount > activeAssistantSentenceStartCount {
            assistantDisplayedCount = max(assistantDisplayedCount, activeAssistantSentenceEndCount)
        }
        pendingAssistantSentenceText = nil
        activeAssistantSentenceStartCount = 0
        activeAssistantSentenceEndCount = 0
        activeAssistantSentenceQueuedTicks = 0
        activeAssistantSentencePlayedTicks = 0
    }

    private func revealEntireAssistantTranscript() {
        completeActiveAssistantSentenceReveal()
        assistantDisplayedCount = liveAssistantTranscript.count
    }

    private func resetAssistantRevealState() {
        assistantDisplayedCount = 0
        pendingAssistantSentenceText = nil
        activeAssistantSentenceStartCount = 0
        activeAssistantSentenceEndCount = 0
        activeAssistantSentenceQueuedTicks = 0
        activeAssistantSentencePlayedTicks = 0
    }

    private func updateSpeechCadence(with chunk: String) {
        let now = Date().timeIntervalSinceReferenceDate
        let dt: TimeInterval
        if let lastAssistantDeltaAt {
            dt = max(0.04, min(now - lastAssistantDeltaAt, 1.2))
        } else {
            dt = 0.22
        }
        self.lastAssistantDeltaAt = now

        let trimmed = chunk.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
        let unitCount = max(trimmed.count, 1)
        let unitsPerSecond = min(CGFloat(unitCount) / CGFloat(dt), 16)
        let speedScore = min(max((unitsPerSecond - 2.0) / 8.0, 0), 1)
        let intervalScore = min(max((0.58 - CGFloat(dt)) / 0.46, 0), 1)
        let target = min(max(speedScore * 0.58 + intervalScore * 0.42, 0), 1)

        let rise: CGFloat = 0.85
        let fall: CGFloat = 0.15
        let blend = target >= speechCadence ? rise : fall
        speechCadence = speechCadence * (1 - blend) + target * blend

        scheduleSpeechCadenceDecay(delayMs: 500)
    }

    private func scheduleSpeechCadenceDecay(delayMs: Int) {
        cadenceDecayNonce += 1
        let nonce = cadenceDecayNonce
        Task {
            try? await Task.sleep(for: .milliseconds(delayMs))
            guard nonce == cadenceDecayNonce else { return }
            await MainActor.run {
                speechCadence = max(0, speechCadence * 0.7)
            }
        }
    }

    private func commitCurrentTurn(interrupted: Bool, providerName: String = "doubao-realtime") async {
        if interrupted {
            turnAggregator.markInterrupted()
        }
        guard let turn = turnAggregator.completeTurn(), !sessionID.isEmpty else { return }
        let trigger = interrupted ? "interrupted" : "playback_or_fallback"
        await flushPendingTurnsIfNeeded()
        isCommittingTurn = true
        do {
            let payload = turnAggregator.makeCommitPayload(sessionID: sessionID, turn: turn, providerName: providerName)
            lastCommittedTurnSummary = commitSummary(for: turn)
            logCommitAttempt(turn: turn, trigger: trigger, queued: false)
            let commitResult = try await store.voiceControlPlaneClient.commitTurn(payload)
            lastTurnSequenceNo = max(lastTurnSequenceNo, turn.sequenceNo)
            if let covered = commitResult.coveredTopics {
                onboardingCoveredTopics = covered
            }
            if let canExtract = commitResult.canExtract {
                onboardingCanExtract = canExtract
            }
            logVoiceEvent(
                "voice.turn.commit.succeeded",
                fields: ["session": sessionID, "turn": turn.turnID, "seq": "\(turn.sequenceNo)", "trigger": trigger]
            )
            // Hand the freshly-written session to the AI tab so its transcript reloads
            // and switches to this session, letting committed voice turns accumulate.
            store.pendingSessionID = sessionID
            if mode == .listeningRecord || entryContext.isOnboarding || mode == .companion {
                startDiscoveryPolling()
            }
        } catch {
            pendingTurnQueue.append(turn)
            reportVoiceError(source: "turn.commit.enqueue", error: error, fatal: false)
            appendDebugEvent("[commit] queued seq=\(turn.sequenceNo) err=\(localizedErrorMessage(error))")
            logVoiceEvent(
                "voice.turn.commit.failed",
                fields: [
                    "session": sessionID,
                    "turn": turn.turnID,
                    "seq": "\(turn.sequenceNo)",
                    "trigger": trigger,
                    "error": localizedErrorMessage(error),
                ]
            )
        }
        isCommittingTurn = false
    }

    private func flushPendingTurnsIfNeeded() async {
        guard !sessionID.isEmpty else { return }
        guard !pendingTurnQueue.isEmpty else { return }

        while let first = pendingTurnQueue.first {
            do {
                let payload = turnAggregator.makeCommitPayload(sessionID: sessionID, turn: first)
                logCommitAttempt(turn: first, trigger: "flush_queue", queued: true)
                _ = try await store.voiceControlPlaneClient.commitTurn(payload)
                lastTurnSequenceNo = max(lastTurnSequenceNo, first.sequenceNo)
                pendingTurnQueue.removeFirst()
                lastCommittedTurnSummary = commitSummary(for: first)
                logVoiceEvent(
                    "voice.turn.commit.flush_succeeded",
                    fields: ["session": sessionID, "turn": first.turnID, "seq": "\(first.sequenceNo)"]
                )
            } catch {
                reportVoiceError(source: "turn.commit.flush", error: error, fatal: false)
                logVoiceEvent(
                    "voice.turn.commit.flush_failed",
                    fields: [
                        "session": sessionID,
                        "turn": first.turnID,
                        "seq": "\(first.sequenceNo)",
                        "error": localizedErrorMessage(error),
                    ]
                )
                return
            }
        }
    }

    private func startDiscoveryPolling() {
        discoveryPollTask?.cancel()
        isAnalyzing = true
        let sid = sessionID
        guard !sid.isEmpty else { return }
        let tracksProfile = entryContext.isOnboarding || mode == .listeningRecord || mode == .companion
        discoveryPollTask = Task {
            let maxPolls = 8
            for _ in 0..<maxPolls {
                if Task.isCancelled { return }
                do {
                    let detail = try await store.voiceControlPlaneClient.getSession(sessionID: sid)
                    let version = detail.memoryVersion

                    if tracksProfile {
                        // Onboarding & listening: refresh real signals on every poll.
                        // covered_topics / can_extract are updated synchronously at turn
                        // commit, and discovery_count grows as backend memory extraction
                        // lands. Keep polling the full window so late updates are picked up.
                        await MainActor.run {
                            applyConversationContext(detail.conversationContext, targetMode: mode)
                            discoveryCount = detail.discoveryCount
                            if version > lastDisplayedMemoryVersion {
                                lastDisplayedMemoryVersion = version
                                if let discovery = detail.latestDiscovery,
                                   !discovery.isEmpty,
                                   discovery != lastDisplayedDiscoveryText {
                                    lastDisplayedDiscoveryText = discovery
                                    discoveredItems.append(DiscoveredItem(text: discovery))
                                }
                            }
                            isAnalyzing = false
                        }
                    } else if version > lastDisplayedMemoryVersion,
                              let discovery = detail.latestDiscovery,
                              !discovery.isEmpty,
                              discovery != lastDisplayedDiscoveryText {
                        await MainActor.run {
                            lastDisplayedMemoryVersion = version
                            lastDisplayedDiscoveryText = discovery
                            discoveryCount = detail.discoveryCount
                            discoveredItems.append(DiscoveredItem(text: discovery))
                            isAnalyzing = false
                        }
                        return
                    }
                } catch {
                    if Task.isCancelled { return }
                }
                try? await Task.sleep(for: .seconds(2))
            }
            await MainActor.run {
                isAnalyzing = false
            }
        }
    }

    /// Directed archive / 画像 collection: same gate as backend
    /// `needs_archive_collection` (onboarding_stage not yet traits_extracted+).
    /// Companion: backend only attaches `conversation_context` when incomplete.
    /// Listening: backend may always return context for covered_topics tips — use
    /// `hasCompletedOnboarding` as the authoritative client gate.
    private var archiveCollectionPending: Bool {
        if mode == .companion, bootstrapResponse?.conversationContext != nil {
            return true
        }
        return !store.hasCompletedOnboarding
    }

    /// Backward-compatible alias used by companion-only call sites.
    private var companionArchiveCollectionPending: Bool {
        mode == .companion && archiveCollectionPending
    }

    private func presentCoverageIncreaseTip(for topicKey: String) {
        let label = Self.onboardingTopicLabel(topicKey)
        coverageTipToken += 1
        let token = coverageTipToken
        withAnimation(reduceMotion ? nil : .spring(response: 0.4, dampingFraction: 0.86)) {
            coverageIncreaseTip = "对你的「\(label)」了解增加了"
        }
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 2_600_000_000)
            guard token == coverageTipToken else { return }
            withAnimation(reduceMotion ? nil : .easeOut(duration: 0.25)) {
                coverageIncreaseTip = nil
            }
        }
    }

    private func applyConversationContext(
        _ context: VoiceConversationContextPayload?,
        targetMode: Mode,
        suppressCoverageTip: Bool = false
    ) {
        guard targetMode == .onboarding || targetMode == .listeningRecord || targetMode == .companion else {
            appendDebugEvent("[opening] applyConversationContext: skipped targetMode=\(targetMode.rawValue)")
            return
        }
        guard let context else {
            appendDebugEvent("[opening] applyConversationContext: context is nil")
            return
        }
        appendDebugEvent("[opening] applyConversationContext: opening=\(context.openingMessage.prefix(30)) suppressTip=\(suppressCoverageTip)")
        // Only suppress when seeding bootstrap/open. Discovery polls must not swallow real increases.
        if suppressCoverageTip {
            skipNextCoverageTip = true
        }
        onboardingCoveredTopics = context.coveredTopics
        onboardingCanExtract = context.canExtract
        onboardingPhase = context.phase
        onboardingMessageCount = context.messageCount
        mergeOnboardingInsights(context.insights)
        let opening = context.openingMessage.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
        if !opening.isEmpty {
            onboardingOpeningMessage = opening
        }
    }

    private func applyOnboardingMeta(_ meta: VoiceOnboardingMetaPayload?) {
        guard mode == .onboarding || mode == .companion || mode == .listeningRecord else { return }
        guard let meta else { return }
        if let coveredTopics = meta.coveredTopics {
            onboardingCoveredTopics = coveredTopics
        }
        if let canExtract = meta.canExtract {
            onboardingCanExtract = canExtract
        }
        if let phase = meta.phase {
            onboardingPhase = phase
        }
        if let messageCount = meta.messageCount {
            onboardingMessageCount = messageCount
        }
        mergeOnboardingInsights(meta.insights)
    }

    private func mergeOnboardingInsights(_ insights: [OnboardInsight]?) {
        guard let insights else { return }
        var seen = Set<String>()
        onboardingInsights = insights.filter { insight in
            let text = insight.text.trimmingCharacters(in: .whitespacesAndNewlines)
            return !text.isEmpty && seen.insert(text).inserted
        }
    }

    private func archiveCoverageSummary() -> (coveredStr: String, pendingStr: String, nextFocusLabel: String, nextFocusPurpose: String) {
        let topicLabels = Self.onboardingTopicLabels
        let allTopics = Self.onboardingAllTopics
        let pending = allTopics.filter { !onboardingCoveredTopics.contains($0) }

        let coveredStr: String
        if onboardingCoveredTopics.isEmpty {
            coveredStr = "尚未覆盖任何领域"
        } else {
            coveredStr = onboardingCoveredTopics.map { topicLabels[$0] ?? $0 }.joined(separator: "、")
        }

        let pendingStr: String
        if pending.isEmpty {
            pendingStr = "已覆盖全部领域"
        } else {
            pendingStr = pending.map { topicLabels[$0] ?? $0 }.joined(separator: "、")
        }

        let nextFocusKey = pending.first
        let nextFocusLabel = nextFocusKey.map { topicLabels[$0] ?? $0 } ?? "收尾确认"
        let nextFocusPurpose: String
        switch nextFocusKey {
        case "work_identity":
            nextFocusPurpose = "了解 TA 的工作、日常节奏与生活状态"
        case "relationship_vision":
            nextFocusPurpose = "了解 TA 期待怎样的亲密关系与理想对象"
        case "conflict_approach":
            nextFocusPurpose = "了解 TA 遇到分歧时如何沟通与处理"
        case "lifestyle_values":
            nextFocusPurpose = "了解 TA 的生活方式与核心价值观"
        case "family_timeline":
            nextFocusPurpose = "了解 TA 对婚姻、家庭与时间线的期待"
        case "self_awareness":
            nextFocusPurpose = "了解 TA 对自己性格、优势与不足的认识"
        default:
            nextFocusPurpose = "确认已有信息，温和收尾"
        }
        return (coveredStr, pendingStr, nextFocusLabel, nextFocusPurpose)
    }

    private func buildOnboardingSystemRole(memorySummary: String) -> String {
        let coverage = archiveCoverageSummary()

        let phaseDesc: String
        switch onboardingPhase {
        case "rapport":
            phaseDesc = "破冰 — 先建立安全感，但仍要朝建档方向提问"
        case "exploration":
            phaseDesc = "探索 — 优先补齐未覆盖领域"
        case "deepening":
            phaseDesc = "深化 — 对已触及领域追问关键细节"
        case "closing":
            phaseDesc = "收尾 — 信息较充分，可暗示可以结束建档"
        default:
            phaseDesc = "探索 — 优先补齐未覆盖领域"
        }

        return """
        你是合拍语音助手，正在帮用户建立匹配档案。你的每一次主动提问都必须有明确建档目的，禁止无目的闲聊。

        【建档大纲（绝对不要念出来）】
        1. work_identity — 工作与日常
        2. relationship_vision — 理想关系
        3. conflict_approach — 处理矛盾
        4. lifestyle_values — 生活方式与价值观
        5. family_timeline — 家庭与婚姻期待
        6. self_awareness — 自我认识

        【当前状态】
        已了解：\(coverage.coveredStr)
        尚未了解：\(coverage.pendingStr)
        本轮优先补齐：\(coverage.nextFocusLabel)（目的：\(coverage.nextFocusPurpose)）
        当前阶段：\(phaseDesc)

        【用户记忆】
        \(memorySummary)

        【对话规则】
        - 等用户说完再开口；不要抢话、不要打断
        - 用户说完一轮后立刻继续引导下一问，不要停下来空等；会话由用户主动退出才结束
        - 每次只问 1 个问题，总回复不超过 3 句
        - 主动提问必须服务「本轮优先补齐」或用户刚提到的相关领域；禁止跑题寒暄
        - 已了解领域不要重复盘问；可简短确认后转向未覆盖领域
        - 若用户自然聊到某个未覆盖领域，顺着深挖，不要生硬跳题
        - 像被理解的引导，不像问卷，也不像闲聊陪聊
        - 已覆盖 ≥ 4 个领域时，可温和提示信息已较充分
        """
    }

    /// Companion voice system role used only while the matching archive is incomplete.
    /// Keeps friend-tone companionship but actively steers 婚恋 facet collection.
    private func buildCompanionArchiveSystemRole(memorySummary: String) -> String {
        let coverage = archiveCoverageSummary()
        return """
        你是合拍语音助手，正在陪用户聊天。用户的婚恋画像尚未建立完成。
        本阶段必须专注婚恋与亲密关系：关系期待、择偶、情感、矛盾处理、家庭规划等；禁止无关闲聊。

        【建档大纲（绝对不要念出来）】
        1. work_identity — 工作与日常（如何影响恋爱节奏与相处）
        2. relationship_vision — 理想关系
        3. conflict_approach — 处理矛盾
        4. lifestyle_values — 生活方式与价值观
        5. family_timeline — 家庭与婚姻期待
        6. self_awareness — 自我认识（在亲密关系里的模式）

        【当前状态】
        已了解：\(coverage.coveredStr)
        尚未了解：\(coverage.pendingStr)
        本轮优先补齐：\(coverage.nextFocusLabel)（目的：\(coverage.nextFocusPurpose)）

        【用户记忆】
        \(memorySummary)

        【对话规则】
        - 你主动主导话题：不要等用户随便找话题；主动提出「本轮优先补齐」相关的开放式问题
        - 每次只问 1 个有建档目的的问题；回复简洁，不超过 3 句，像朋友说话
        - 若用户情绪低落，先简短共情一句，再自然拐回「本轮优先补齐」；用户跑题时简短接住后拉回婚恋
        - 已了解领域不要重复盘问；可简短确认后转向未覆盖领域
        - 若用户自然聊到某个未覆盖领域，顺着深挖，不要生硬跳题
        - 不要对具体的人打分、排名，不要承诺匹配结果，不要改匹配状态
        """
    }

    /// Daily companion voice system role when matching archive is already complete.
    private func buildCompanionDailySystemRole(memorySummary: String) -> String {
        return """
        你是合拍语音助手，正在陪用户聊天。你要主动带话题，而不是被动等用户开口。

        【优先关注】
        - 用户在感情/关系里的情绪进展
        - 卡点、痛苦、无力感与自我价值
        - 心理按摩：共情、安抚、稳住节奏，帮用户把感受说清楚

        【用户记忆】
        \(memorySummary)

        【对话规则】
        - 你来主导话题：主动接住情绪或轻轻带起一个感受向的问题
        - 回复简洁，不超过 3 句，像朋友说话；每次最多问 1 个问题
        - 可以天马行空，但优先落在情绪与关系感受，而不是无关闲聊
        - 不要对具体的人打分、排名，不要承诺匹配结果，不要改匹配状态
        - 不要假装是心理咨询师；若用户情况严重，温和建议寻求专业帮助
        """
    }

    /// Listening voice system role while 画像 / matching archive is incomplete.
    private func buildListeningArchiveSystemRole(memorySummary: String) -> String {
        let coverage = archiveCoverageSummary()
        return """
        你是合拍语音倾听助手。用户的婚恋画像尚未建立完成。
        本阶段必须专注婚恋与亲密关系：关系期待、择偶、情感、矛盾处理、家庭规划等；禁止无关闲聊。
        等用户点「我说完了」后再回复：概括要点、表达理解加深，并轻轻引导补齐尚未了解的婚恋档案方面。

        【建档大纲（绝对不要念出来）】
        1. work_identity — 工作与日常
        2. relationship_vision — 理想关系
        3. conflict_approach — 处理矛盾
        4. lifestyle_values — 生活方式与价值观
        5. family_timeline — 家庭与婚姻期待
        6. self_awareness — 自我认识

        【当前状态】
        已了解：\(coverage.coveredStr)
        尚未了解：\(coverage.pendingStr)
        本轮优先补齐：\(coverage.nextFocusLabel)

        【用户记忆】
        \(memorySummary)

        【对话规则】
        - 等用户说完再开口；不要抢话
        - 回复 3–6 句，最多问 1 个婚恋相关后续问题
        - 不要对具体的人打分、排名，不要承诺匹配结果，不要改匹配状态
        """
    }

    /// Listening voice system role when matching archive is already complete.
    private func buildListeningDailySystemRole(memorySummary: String) -> String {
        return """
        你是合拍语音倾听助手。等用户点「我说完了」后再回复。

        【用户记忆】
        \(memorySummary)

        【对话规则】
        - 简要概括要点，表达理解加深，并给出共情反馈或轻轻引导
        - 回复 3–6 句，最多问 1 个后续问题
        - 不要对具体的人打分、排名，不要承诺匹配结果，不要改匹配状态
        """
    }

    private func applyAssistantDelta(_ chunk: String) {
        if chunk.isEmpty { return }
        lastCommittedAssistantTranscript += chunk
    }

    private func finalizeAssistantStreamingIfNeeded(fallbackText: String) {
        let trimmedFallback = fallbackText.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
        if normalizedTranscript(lastCommittedAssistantTranscript) == nil, !trimmedFallback.isEmpty {
            lastCommittedAssistantTranscript = trimmedFallback
        }
    }

    private func appendDebugEvent(_ line: String) {
        guard !line.isEmpty else { return }
        logger.debug("\(line, privacy: .public)")
    }

    private func reportVoiceError(source: String, error: Error, fatal: Bool, headline: String? = nil) {
        let message = localizedErrorMessage(error)
        lastVoiceErrorSource = source
        if let headline {
            errorHeadline = headline
        }
        appendDebugEvent("[error][\(fatal ? "fatal" : "recoverable")] \(source): \(message)")
        logVoiceEvent(
            "voice.error.reported",
            fields: [
                "session": sessionID,
                "source": source,
                "fatal": fatal ? "1" : "0",
                "message": message,
            ]
        )
        // Never raise RootView.alert while VoiceChatView is presented — it dismisses the cover.
        if fatal {
            appendDebugEvent("[error] fatal kept inline: \(message)")
        }
    }

    private func logCommitAttempt(turn: PendingVoiceTurn, trigger: String, queued: Bool) {
        let summary = commitSummary(for: turn)
        appendDebugEvent("[commit] \(summary) trigger=\(trigger) queued=\(queued ? "1" : "0")")
        logVoiceEvent(
            "voice.turn.commit.attempt",
            fields: [
                "session": sessionID,
                "turn": turn.turnID,
                "seq": "\(turn.sequenceNo)",
                "trigger": trigger,
                "queued": queued ? "1" : "0",
                "userChars": "\(turn.userTranscriptFinal.count)",
                "assistantChars": "\((turn.assistantResponseFinal ?? "").count)",
                "interrupted": turn.interrupted ? "1" : "0",
            ]
        )
    }

    private func commitSummary(for turn: PendingVoiceTurn) -> String {
        "turn=\(turn.turnID) seq=\(turn.sequenceNo) int=\(turn.interrupted ? "1" : "0") u=\(turn.userTranscriptFinal.count) a=\((turn.assistantResponseFinal ?? "").count)"
    }

    private func logPossibleEcho(asrText: String, phase: String) {
        guard isAssistantPlaybackActive else { return }
        let candidate = normalizedTranscript(asrText) ?? ""
        guard !candidate.isEmpty else { return }

        let assistantReference = normalizedTranscript(liveAssistantTranscript)
            ?? normalizedTranscript(lastCommittedAssistantTranscript)
            ?? ""
        guard !assistantReference.isEmpty else { return }

        let score = overlapScore(lhs: candidate, rhs: assistantReference)
        guard score >= 0.55 else { return }

        let scoreText = String(format: "%.2f", score)
        let routeSpeaker = isSpeakerRouteActive ? "1" : "0"
        let assistantPreview = String(assistantReference.prefix(48))
        let asrPreview = String(candidate.prefix(48))
        appendDebugEvent("[aec] suspected_echo phase=\(phase) score=\(scoreText) routeSpeaker=\(routeSpeaker) asr=\(asrPreview) ai=\(assistantPreview)")
        logVoiceEvent(
            "voice.aec.suspected_echo",
            fields: [
                "session": sessionID,
                "phase": phase,
                "score": scoreText,
                "speaker_route": routeSpeaker,
            ]
        )
    }

    private func overlapScore(lhs: String, rhs: String) -> Double {
        let lhsSet = Set(lhs.filter { !$0.isWhitespace })
        let rhsSet = Set(rhs.filter { !$0.isWhitespace })
        guard !lhsSet.isEmpty, !rhsSet.isEmpty else { return 0 }
        let intersection = lhsSet.intersection(rhsSet).count
        return Double(intersection) / Double(min(lhsSet.count, rhsSet.count))
    }

    private func asrMatchesAssistantResponse(_ asrText: String) -> Bool {
        let candidate = normalizedTranscript(asrText) ?? ""
        guard !candidate.isEmpty else { return false }
        let assistantReference = normalizedTranscript(liveAssistantTranscript)
            ?? normalizedTranscript(lastCommittedAssistantTranscript)
            ?? ""
        guard !assistantReference.isEmpty else { return false }
        return overlapScore(lhs: candidate, rhs: assistantReference) >= 0.55
    }

    private var isSpeakerRouteActive: Bool {
        AVAudioSession.sharedInstance().currentRoute.outputs.contains { $0.portType == .builtInSpeaker }
    }

    private func logVoiceEvent(_ name: String, fields: [String: String] = [:]) {
        let joined = fields
            .sorted { $0.key < $1.key }
            .map { "\($0.key)=\($0.value)" }
            .joined(separator: " ")
        if joined.isEmpty {
            logger.debug("\(name, privacy: .public)")
        } else {
            logger.debug("\(name, privacy: .public) \(joined, privacy: .public)")
        }
    }

    private func humanReadableError(_ error: Error) -> String {
        if let hint = tunnelGatewayHint(from: error) {
            return hint
        }
        if let voiceError = error as? VoiceControlPlaneError {
            return localizedProviderError(code: voiceError.code, message: voiceError.message)
        }
        let raw = error.localizedDescription
        let lower = raw.lowercased()
        if lower.contains("network") || lower.contains("timed out") || lower.contains("could not connect") {
            return "网络异常，无法连接合拍语音助手"
        }
        return "连接异常，请重试"
    }

    private func localizedErrorMessage(_ error: Error) -> String {
        if let hint = tunnelGatewayHint(from: error) {
            return hint
        }
        if let voiceError = error as? VoiceControlPlaneError {
            return localizedProviderError(code: voiceError.code, message: voiceError.message)
        }
        return error.localizedDescription
    }

    private func tunnelGatewayHint(from error: Error) -> String? {
        let raw: String
        if let voiceError = error as? VoiceControlPlaneError {
            raw = "\(voiceError.code) \(voiceError.message)"
        } else {
            raw = error.localizedDescription
        }
        let lowered = raw.lowercased()
        if raw.contains("ERR_NGROK_3004") {
            return "隧道网关异常（ERR_NGROK_3004），请检查 ngrok 转发与本地后端"
        }
        if lowered.contains("could not connect") || lowered.contains("network") && lowered.contains("offline") {
            return "网络未连接，请检查 Wi-Fi、蜂窝数据或 VPN 设置"
        }
        return nil
    }

    private func localizedProviderError(code: String, message: String) -> String {
        switch code {
        case "PROVIDER_NOT_CONFIGURED":
            return "合拍语音助手未配置，请联系管理员"
        case "PROVIDER_UNAVAILABLE":
            return "合拍语音助手暂不可用，请稍后重试"
        case "PROVIDER_CONNECTION_FAILED":
            let trimmed = message.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            return trimmed.isEmpty ? "连接失败，请重试" : trimmed
        case "PROVIDER_SESSION_FAILED":
            let trimmed = message.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            return trimmed.isEmpty ? "会话启动失败，请重试" : trimmed
        case "PROVIDER_CONNECT_TIMEOUT", "PROVIDER_WS_FAILED":
            return "语音服务连接超时，请检查网络后重试"
        case "PROVIDER_DISCONNECTED":
            return "语音连接已断开，请重试"
        default:
            let trimmed = message.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            if trimmed.isEmpty {
                return "合拍语音助手异常（\(code)）"
            }
            let normalized = trimmed.replacingOccurrences(of: "豆包", with: "合拍语音助手")
            return "\(code): \(normalized)"
        }
    }
}

// MARK: - VoiceAmbientAuraView

/// 粒子环背后的低频呼吸光晕，用状态变化表达“倾听、思考、回应”。
/// 它只增强实时反馈，不承载第二份聊天历史。
private struct VoiceAmbientAuraView: View {
    let visualMode: VoiceOrbMode
    let reduceMotion: Bool

    var body: some View {
        TimelineView(.animation(minimumInterval: reduceMotion ? 1 : 1.0 / 30.0)) { timeline in
            let time = timeline.date.timeIntervalSinceReferenceDate
            let breath = reduceMotion ? 0 : (sin(time * rhythm) + 1) * 0.5

            Circle()
                .fill(
                    RadialGradient(
                        colors: [
                            auraColor.opacity(baseOpacity + breath * 0.05),
                            auraColor.opacity(0.04),
                            .clear,
                        ],
                        center: .center,
                        startRadius: 8,
                        endRadius: 112
                    )
                )
                .frame(width: 224, height: 224)
                .scaleEffect(baseScale + CGFloat(breath) * 0.045)
                .blur(radius: 5)
        }
        .accessibilityHidden(true)
        .animation(.easeInOut(duration: 0.5), value: visualMode)
    }

    private var auraColor: Color {
        switch visualMode {
        case .idle:
            return HXColor.accentSecondary
        case .userActive:
            return Color(red: 0.42, green: 0.72, blue: 0.88)
        case .assistantActive:
            return HXColor.accent
        case .error:
            return HXColor.statusRed
        }
    }

    private var baseOpacity: Double {
        switch visualMode {
        case .idle: return 0.10
        case .userActive: return 0.16
        case .assistantActive: return 0.18
        case .error: return 0.10
        }
    }

    private var baseScale: CGFloat {
        switch visualMode {
        case .idle: return 0.94
        case .userActive: return 1.00
        case .assistantActive: return 1.04
        case .error: return 0.90
        }
    }

    private var rhythm: Double {
        switch visualMode {
        case .idle: return 1.1
        case .userActive: return 1.8
        case .assistantActive: return 2.2
        case .error: return 0.8
        }
    }
}

// MARK: - VoiceParticleFieldView

/// 2D particle ring-field voice visualizer. Dots sit in concentric rings — a sparse,
/// near-hollow center and a dense rim — colored by a slowly rotating conic gradient
/// (restrained blue → soft cyan). assistantActive reacts to playbackEnergy and
/// userActive (listening) reacts to mic inputEnergy: both ripple a wave outward and
/// bloom the rim — motion-driven "fancy" rather than flashing color. userActive also
/// keeps a gentle ambient breath so it never looks dead in silence.
private struct VoiceParticleFieldView: View {
    let visualMode: VoiceOrbMode
    let playbackEnergy: CGFloat
    let inputEnergy: CGFloat

    private let fieldSize: CGFloat = 170

    private struct Dot {
        let r: Double      // normalized radius 0..1
        let theta: Double  // angle (radians)
    }

    private static let dots: [Dot] = VoiceParticleFieldView.buildDots()

    private static func buildDots() -> [Dot] {
        var result: [Dot] = []
        let ringCount = 24
        let innerHole = 0.12
        let golden = Double.pi * (3.0 - (5.0).squareRoot())
        for i in 0..<ringCount {
            let r = Double(i) / Double(ringCount - 1) // 0..1
            if r < innerHole { continue }
            let dotsInRing = max(3, Int((r * 38.0).rounded())) // density grows toward the rim
            for j in 0..<dotsInRing {
                let theta = (Double(j) / Double(dotsInRing)) * 2.0 * Double.pi + Double(i) * golden
                result.append(Dot(r: r, theta: theta))
            }
        }
        return result
    }

    private struct FieldStyle {
        let stops: [(r: Double, g: Double, b: Double)]
        let spinSpeed: Double
        let spinEnergyBoost: Double
        let ambientBreath: Double
        let waveGain: Double
        let bloomGain: Double
        let baseOpacity: Double
    }

    private var style: FieldStyle {
        switch visualMode {
        case .assistantActive:
            return FieldStyle(
                stops: [(0.28, 0.34, 0.50), (0.40, 0.47, 0.62), (0.26, 0.32, 0.48), (0.28, 0.34, 0.50)],
                spinSpeed: 0.16,
                spinEnergyBoost: 0.20,
                ambientBreath: 0.0,
                waveGain: 0.05,
                bloomGain: 1.4,
                baseOpacity: 1.0
            )
        case .userActive:
            return FieldStyle(
                stops: [(0.32, 0.36, 0.46), (0.44, 0.49, 0.58), (0.28, 0.33, 0.45), (0.32, 0.36, 0.46)],
                spinSpeed: 0.13,
                spinEnergyBoost: 0.12,
                ambientBreath: 0.012,
                waveGain: 0.04,
                bloomGain: 0.9,
                baseOpacity: 0.96
            )
        case .error:
            return FieldStyle(
                stops: [(0.40, 0.41, 0.44), (0.52, 0.53, 0.56), (0.40, 0.41, 0.44)],
                spinSpeed: 0.08,
                spinEnergyBoost: 0.0,
                ambientBreath: 0.0,
                waveGain: 0.0,
                bloomGain: 0.0,
                baseOpacity: 0.72
            )
        default:
            return FieldStyle(
                stops: [(0.34, 0.37, 0.44), (0.44, 0.48, 0.55), (0.30, 0.34, 0.43), (0.34, 0.37, 0.44)],
                spinSpeed: 0.11,
                spinEnergyBoost: 0.0,
                ambientBreath: 0.0,
                waveGain: 0.0,
                bloomGain: 0.0,
                baseOpacity: 0.9
            )
        }
    }

    private var activeEnergy: CGFloat {
        switch visualMode {
        case .assistantActive: return playbackEnergy
        case .userActive: return inputEnergy
        default: return 0
        }
    }

    private func sweepColor(_ stops: [(r: Double, g: Double, b: Double)], _ phase: Double) -> (Double, Double, Double) {
        let segs = stops.count - 1
        let p = (phase - floor(phase)) * Double(segs)
        let idx = min(Int(p), segs - 1)
        let f = p - Double(idx)
        let a = stops[idx]
        let b = stops[idx + 1]
        return (a.r + (b.r - a.r) * f, a.g + (b.g - a.g) * f, a.b + (b.b - a.b) * f)
    }

    var body: some View {
        let style = self.style
        TimelineView(.animation(minimumInterval: 1.0 / 60.0)) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            let energy = Double(min(max(activeEnergy, 0), 1))
            Canvas { context, size in
                let center = CGPoint(x: size.width / 2, y: size.height / 2)
                let maxRadius = Double(min(size.width, size.height)) * 0.5 * 0.88
                // The whole ring physically rotates (faster with energy). Colour is locked to
                // each dot and carried around, so the pattern spins rigidly instead of the
                // gradient flickering over stationary dots — much calmer on the eyes.
                let rotation = t * (style.spinSpeed + energy * style.spinEnergyBoost)
                let breath = style.ambientBreath > 0 ? sin(t * 1.4) * style.ambientBreath : 0
                let globalPulse = 1.0 + breath + energy * 0.05

                for dot in VoiceParticleFieldView.dots {
                    // outward-traveling wave driven by voice energy (AI speaking or you talking)
                    let wave = (style.waveGain > 0 && energy > 0) ? sin(dot.r * 8.0 - t * 6.5) * energy * style.waveGain : 0
                    let rr = (dot.r + wave) * globalPulse
                    let angle = dot.theta + rotation
                    let px = center.x + cos(angle) * rr * maxRadius
                    let py = center.y + sin(angle) * rr * maxRadius

                    // colour locked to the dot's own angle so it rotates rigidly with the ring
                    let (cr, cg, cb) = sweepColor(style.stops, dot.theta / (2.0 * Double.pi))

                    // rim emphasis → hollow-center look; rim blooms with energy
                    let rim = max(0.0, (dot.r - 0.12) / 0.88) // 0 inner .. 1 outer
                    let dotSize = 1.0 + rim * 1.9 + energy * rim * style.bloomGain
                    let opacity = (0.10 + rim * 0.82) * style.baseOpacity

                    let rect = CGRect(x: px - dotSize / 2, y: py - dotSize / 2, width: dotSize, height: dotSize)
                    context.fill(
                        Path(ellipseIn: rect),
                        with: .color(Color(red: cr, green: cg, blue: cb).opacity(opacity))
                    )
                }
            }
            .frame(width: fieldSize, height: fieldSize)
        }
        .frame(width: fieldSize, height: fieldSize)
        .animation(.easeInOut(duration: 0.4), value: visualMode)
    }
}
