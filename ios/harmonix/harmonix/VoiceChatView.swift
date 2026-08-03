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

    /// User-facing Chinese labels for each backend `covered_topics` key. Shared by
    /// the listening-mode facet detail sheet and the onboarding system role builder.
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

    /// A user-facing facet that aggregates real backend `covered_topics` into a
    /// single progress row. Each facet is "captured" topic-by-topic.
    private enum OnboardingFacet: String, CaseIterable, Identifiable {
        case understanding
        case idealPartner
        case priorities

        var id: String { rawValue }

        var title: String {
            switch self {
            case .understanding: return "对你的了解"
            case .idealPartner: return "理想对象画像"
            case .priorities: return "婚恋优先级"
            }
        }

        var icon: String {
            switch self {
            case .understanding: return "person.text.rectangle.fill"
            case .idealPartner: return "heart.fill"
            case .priorities: return "list.star"
            }
        }

        var tint: Color {
            switch self {
            case .understanding: return Color(red: 0.31, green: 0.71, blue: 0.52)
            case .idealPartner: return Color(red: 0.98, green: 0.68, blue: 0.31)
            case .priorities: return Color(red: 0.72, green: 0.53, blue: 0.92)
            }
        }

        /// One-line explanation shown at the top of the facet detail sheet.
        var summary: String {
            switch self {
            case .understanding: return "我从你的分享里逐步认识你的工作、节奏与性格。"
            case .idealPartner: return "你希望的关系与对象画像，会随着聊天慢慢清晰。"
            case .priorities: return "你在婚恋里最在意的事，决定了我为你匹配的方向。"
            }
        }

        /// Backend `covered_topics` keys that count toward this facet.
        var topics: [String] {
            switch self {
            case .understanding: return ["work_identity", "self_awareness"]
            case .idealPartner: return ["relationship_vision", "lifestyle_values"]
            case .priorities: return ["conflict_approach", "family_timeline"]
            }
        }
    }

    private struct OnboardingFacetState: Identifiable {
        let facet: OnboardingFacet
        let captured: Int
        let total: Int

        var id: String { facet.id }
        var isComplete: Bool { captured >= total && total > 0 }
        var isStarted: Bool { captured > 0 }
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
    @State private var streamingConnected = false
    @State private var streamingEventTask: Task<Void, Never>?
    @State private var listeningChunkBuffer = Data()
    @State private var onboardingOpeningMessage = ""
    @State private var onboardingCoveredTopics: [String] = []
    @State private var onboardingCanExtract = false
    @State private var onboardingPhase = "rapport"
    @State private var onboardingMessageCount = 0
    @State private var onboardingDisplayedTopicCount = 0
    @State private var onboardingProgressExpanded = false
    @State private var onboardingCelebratedExtract = false
    @State private var presentedFacet: OnboardingFacet?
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

    /// Whether this screen tracks profile coverage (`covered_topics`). True for the
    /// dedicated onboarding entry and for listening-record mode — both accumulate the
    /// same user-level topic coverage, rendered with different visual treatments
    /// (onboarding = progress ring, listening = "increase" pills).
    private var showsProfileProgress: Bool {
        entryContext.isOnboarding || mode == .listeningRecord
    }

    private var onboardingCoveredSet: Set<String> {
        Set(onboardingCoveredTopics)
    }

    private var onboardingTotalCovered: Int {
        onboardingCoveredSet.intersection(Self.onboardingAllTopics).count
    }

    private var onboardingFacetStates: [OnboardingFacetState] {
        let covered = onboardingCoveredSet
        return OnboardingFacet.allCases.map { facet in
            OnboardingFacetState(
                facet: facet,
                captured: covered.intersection(facet.topics).count,
                total: facet.topics.count
            )
        }
    }

    private var onboardingProgressFraction: Double {
        Double(onboardingTotalCovered) / Double(Self.onboardingAllTopics.count)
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
                    .padding(.bottom, HXSpacing.xs)
                    .frame(minHeight: 18)

                composerBar
                    .padding(.horizontal, HXSpacing.md)
                    .padding(.bottom, HXSpacing.sm)

                Label("实时字幕仅你与 AI 可见 · 内容由 AI 生成", systemImage: "lock.fill")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(HXColor.textTertiary)
                    .padding(.bottom, HXSpacing.md)
            }
        }
        .navigationBarBackButtonHidden(true)
        .toolbar(.hidden, for: .navigationBar)
        .sheet(isPresented: $showVoiceSettings) {
            voiceSettingsSheet
        }
        .sheet(item: $presentedFacet) { facet in
            facetDetailSheet(facet)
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
            let oldCount = Set(oldValue).intersection(Self.onboardingAllTopics).count
            let newCount = Set(newValue).intersection(Self.onboardingAllTopics).count
            if newCount > oldCount {
                onboardingHaptic(.light)
            }
            withAnimation(reduceMotion ? nil : .spring(response: 0.5, dampingFraction: 0.85)) {
                onboardingDisplayedTopicCount = newCount
            }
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
        HStack(alignment: .top, spacing: HXSpacing.md) {
            VStack(alignment: .leading, spacing: HXSpacing.sm) {
                Text(entryContext.isOnboarding ? "AI 倾听模式" : "合拍语音助手")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(HXColor.textSecondary)

                if entryContext.isOnboarding {
                    Text("先像倾诉一样自然地说。你每多讲一点，我就会更理解你的需求、理想对象和婚恋优先级。")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(HXColor.textPrimary)
                        .lineSpacing(3)
                        .fixedSize(horizontal: false, vertical: true)
                } else {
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

                Text(livePanelSubtitle)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(3)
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
            if let transcript = activeUserTranscript ?? latestCommittedUserTranscript {
                transcriptBlock(
                    label: speakerState == .user ? "你正在说" : "你刚刚说",
                    text: transcript,
                    emphasis: .primary,
                    scrollsWhenOverflowing: true,
                    maxHeightOverride: 96
                )
            } else if let assistant = activeAssistantTranscript ?? latestCommittedAssistantTranscript {
                transcriptBlock(
                    label: speakerState == .assistant || speakerState == .assistantOpening ? "AI 正在回应" : "AI 最近回应",
                    text: assistant,
                    emphasis: .secondary,
                    scrollsWhenOverflowing: true,
                    maxHeightOverride: 96
                )
            }

            onboardingProgressPanel
        }
    }

    private var onboardingProgressPanel: some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            Button {
                withAnimation(reduceMotion ? nil : .spring(response: 0.4, dampingFraction: 0.85)) {
                    onboardingProgressExpanded.toggle()
                }
            } label: {
                HStack(spacing: 8) {
                    Text("建档进度")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(HXColor.textTertiary)

                    Spacer(minLength: 8)

                    Text(onboardingProgressExpanded ? "收起" : "展开")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(HXColor.textTertiary)

                    Image(systemName: "chevron.down")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(HXColor.textTertiary)
                        .rotationEffect(.degrees(onboardingProgressExpanded ? 180 : 0))
                }
            }
            .buttonStyle(.plain)

            if onboardingProgressExpanded {
                HStack(alignment: .center, spacing: 18) {
                    onboardingProgressRing

                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(onboardingFacetStates) { state in
                            Button {
                                onboardingHaptic(.light)
                                presentedFacet = state.facet
                            } label: {
                                facetRow(state)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                onboardingRememberedSection

                onboardingPendingSection

                onboardingSuggestionPill
            } else {
                onboardingCollapsedBar
            }
        }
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
    }

    private var onboardingSuggestionPill: some View {
        HStack(spacing: 8) {
            Image(systemName: onboardingCanExtract ? "sparkles" : "hourglass")
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(onboardingCanExtract ? HXColor.statusGreen : HXColor.textTertiary)
                .symbolEffect(.bounce, value: onboardingCanExtract)

            Text(onboardingCanExtract ? "提升建议已可生成，可随时结束建档" : "继续多聊一些，提升建议会自动浮现")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(onboardingCanExtract ? HXColor.textPrimary : HXColor.textSecondary)
                .lineLimit(2)
                .fixedSize(horizontal: false, vertical: true)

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
            listeningTranscriptBox

            listeningProgressSection

            listeningAnalysisSection
        }
    }

    private var listeningTranscriptBox: some View {
        let isSpeaking = speakerState == .user
        let text = isSpeaking ? (activeUserTranscript ?? latestCommittedUserTranscript) : latestCommittedUserTranscript
        let hasText = (text?.isEmpty == false)

        return VStack(alignment: .leading, spacing: 0) {
            if let text, hasText {
                ScrollViewReader { proxy in
                    ScrollView(.vertical, showsIndicators: false) {
                        VStack(alignment: .leading, spacing: 0) {
                            Text(text)
                                .font(.system(size: 16, weight: .medium, design: .rounded))
                                .foregroundStyle(HXColor.textPrimary)
                                .lineSpacing(3)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .fixedSize(horizontal: false, vertical: true)

                            Color.clear
                                .frame(height: 1)
                                .id("listening-bottom")
                        }
                    }
                    .frame(maxHeight: 88)
                    .onChange(of: text) { _, _ in
                        withAnimation(.easeOut(duration: 0.12)) {
                            proxy.scrollTo("listening-bottom", anchor: .bottom)
                        }
                    }
                }
            } else {
                Text("你正在说")
                    .font(.system(size: 16, weight: .medium, design: .rounded))
                    .foregroundStyle(HXColor.textTertiary)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .padding(.horizontal, HXSpacing.lg)
        .padding(.vertical, HXSpacing.lg)
        .frame(maxWidth: .infinity, minHeight: 60, alignment: .topLeading)
        .background(HXColor.cardBackground.opacity(0.85), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
    }

    private var listeningProgressSection: some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            HStack(spacing: 7) {
                Image(systemName: "sparkles")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(HXColor.statusGreen)
                    .symbolEffect(.bounce, value: onboardingTotalCovered)

                Text("我对你的了解正在增加")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(HXColor.textSecondary)
            }

            VStack(alignment: .leading, spacing: HXSpacing.sm + 2) {
                ForEach(onboardingFacetStates) { state in
                    listeningFacetPill(state)
                }
                listeningSuggestionPill
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("我对你的了解正在增加，已覆盖 \(onboardingTotalCovered) 个话题，共 \(Self.onboardingAllTopics.count) 个")
    }

    private func listeningFacetPill(_ state: OnboardingFacetState) -> some View {
        let tint = state.facet.tint
        let active = state.isStarted
        return Button {
            onboardingHaptic(.light)
            presentedFacet = state.facet
        } label: {
            HStack(spacing: 10) {
                ZStack {
                    Circle()
                        .fill(active ? tint.opacity(0.16) : HXColor.surfaceGlassTertiary)
                        .frame(width: 26, height: 26)
                    Image(systemName: state.isComplete ? "checkmark" : state.facet.icon)
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(active ? tint : HXColor.textTertiary)
                        .contentTransition(.symbolEffect(.replace))
                }

                Text(state.facet.title)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(active ? HXColor.textPrimary : HXColor.textSecondary)
                    .lineLimit(1)

                Text("+\(state.captured)")
                    .font(.system(size: 13, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .contentTransition(.numericText())
                    .foregroundStyle(active ? tint : HXColor.textTertiary)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(
                        Capsule(style: .continuous)
                            .fill(active ? tint.opacity(0.16) : HXColor.surfaceGlassTertiary)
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
                    .stroke(active ? tint.opacity(0.35) : HXColor.glassStroke, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
        .animation(reduceMotion ? nil : .spring(response: 0.5, dampingFraction: 0.72), value: state.captured)
        .accessibilityLabel("\(state.facet.title)，已了解 \(state.captured) 个话题，共 \(state.total) 个")
        .accessibilityHint("轻点查看详情")
        .accessibilityAddTraits(.isButton)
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
        .accessibilityHint(ready ? "轻点查看提升计划" : "轻点了解如何生成")
        .accessibilityAddTraits(.isButton)
    }

    // MARK: - Facet detail sheet (tapped from a listening-mode facet pill)

    private func facetDetailSheet(_ facet: OnboardingFacet) -> some View {
        let covered = onboardingCoveredSet
        let tint = facet.tint
        let capturedTopics = facet.topics.filter { covered.contains($0) }
        let pendingTopics = facet.topics.filter { !covered.contains($0) }
        return NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: HXSpacing.lg) {
                    HStack(spacing: 12) {
                        ZStack {
                            Circle()
                                .fill(tint.opacity(0.16))
                                .frame(width: 44, height: 44)
                            Image(systemName: facet.icon)
                                .font(.system(size: 18, weight: .bold))
                                .foregroundStyle(tint)
                        }
                        VStack(alignment: .leading, spacing: 3) {
                            Text(facet.title)
                                .font(.system(size: 18, weight: .bold))
                                .foregroundStyle(HXColor.textPrimary)
                            Text("已了解 \(capturedTopics.count)/\(facet.topics.count) 个话题")
                                .font(.system(size: 13, weight: .semibold))
                                .monospacedDigit()
                                .foregroundStyle(tint)
                        }
                        Spacer(minLength: 0)
                    }

                    Text(facet.summary)
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(4)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    VStack(alignment: .leading, spacing: HXSpacing.sm) {
                        Text("话题")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(HXColor.textTertiary)

                        ForEach(facet.topics, id: \.self) { topic in
                            let done = covered.contains(topic)
                            HStack(spacing: 10) {
                                Image(systemName: done ? "checkmark.circle.fill" : "circle")
                                    .font(.system(size: 16, weight: .semibold))
                                    .foregroundStyle(done ? tint : HXColor.textTertiary)
                                Text(Self.onboardingTopicLabel(topic))
                                    .font(.system(size: 15, weight: .medium))
                                    .foregroundStyle(done ? HXColor.textPrimary : HXColor.textSecondary)
                                Spacer(minLength: 8)
                                Text(done ? "已聊到" : "待了解")
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundStyle(done ? tint : HXColor.textTertiary)
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 11)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .fill(done ? tint.opacity(0.08) : HXColor.surfaceGlassTertiary.opacity(0.6))
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(done ? tint.opacity(0.3) : HXColor.glassStroke, lineWidth: 1)
                            )
                        }
                    }

                    if !pendingTopics.isEmpty {
                        Text("继续在倾听模式里多聊一些，这些话题会自动点亮。")
                            .font(.system(size: 13, weight: .medium))
                            .foregroundStyle(HXColor.textTertiary)
                            .lineSpacing(3)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                .padding(HXSpacing.lg)
            }
            .background(HXColor.pageBackground)
            .navigationTitle("维度详情")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("关闭") { presentedFacet = nil }
                }
            }
        }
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
                return "正在整理这一轮表达"
            case .speaking:
                return "AI 正在回应"
            case .error:
                return "倾听中断"
            default:
                return "建立档案"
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
            if activeUserTranscript != nil {
                return "正在听取中..."
            }
            if activeAssistantTranscript != nil {
                return "我对你的了解增加了"
            }
            if latestCommittedUserTranscript != nil || latestCommittedAssistantTranscript != nil {
                return "继续说，我会记住重点"
            }
            return "先从你最近最在意的故事开始"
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
                return errorHeadline.isEmpty ? "语音连接暂时中断，你也可以先用文字补充。" : errorHeadline
            }
            if activeUserTranscript != nil {
                return "不用组织答案，像倾诉一样自然表达就可以。"
            }
            if activeAssistantTranscript != nil {
                return "我会顺着你的表达继续追问，帮助你梳理需求、理想对象和成长方向。"
            }
            return "你说得越真实，我越能帮你形成更准确的婚恋档案。"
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
            return "开口或输入文字，合拍语音助手会引导你更了解自己。"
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
        onboardingDisplayedTopicCount = 0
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
                return voiceState == .error ? "倾听中断" : "正在连接倾听模式"
            }
            if isMicCapturing {
                return "正在听取中"
            }
            return "麦克风已打开，等你开口"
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
        if entryContext.isOnboarding, voiceState == .listening {
            return "说完这一轮后，点“我说完了”，我会整理出更完整的认识。"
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
            if entryContext.isOnboarding {
                Button {
                    Task { await closeAndDismiss() }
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
            }

            HStack(spacing: 10) {
                HStack(spacing: 8) {
                    Image(systemName: entryContext.isOnboarding ? "square.and.pencil" : "message.fill")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(HXColor.textTertiary)

                    TextField(
                        "",
                        text: $inputText,
                        prompt: Text(entryContext.isOnboarding ? "也可以补充一小段文字…" : "发消息…")
                            .foregroundStyle(HXColor.textTertiary)
                    )
                        .focused($inputFocused)
                        .font(.system(size: 16, weight: .regular))
                        .foregroundStyle(HXColor.textPrimary)
                        .tint(HXColor.accent)
                        .submitLabel(.send)
                        .onSubmit {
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

                micButton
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
            store.errorMessage = "请在系统设置中开启麦克风权限后重试"
            return
        }

        do {
            if sessionID.isEmpty {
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
                }
                sessionID = opened.sessionID
                lastTurnSequenceNo = 0
                turnAggregator.resetAll()
                pendingTurnQueue.removeAll()
            }

            let bootstrap = try await store.voiceControlPlaneClient.bootstrap(
                sessionID: sessionID,
                mode: mode.sessionMode,
                matchID: nil
            )
            bootstrapResponse = bootstrap
            sessionID = bootstrap.sessionID
            applyConversationContext(bootstrap.conversationContext, targetMode: mode)
            appendDebugEvent("[opening] after bootstrap mode=\(mode.rawValue) onboardingMsg=\(onboardingOpeningMessage.prefix(30)) ctx=\(bootstrap.conversationContext?.openingMessage.prefix(30) ?? "nil")")

            guard let uid = store.currentUserID else {
                voiceState = .error
                applyOrbEvent(.error)
                errorHeadline = "用户未登录"
                store.errorMessage = "请重新登录后重试"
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
                store.errorMessage = localizedErrorMessage(error)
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
            if mode == .onboarding {
                systemRole = buildOnboardingSystemRole(memorySummary: memorySummary)
                let opening = VoiceModePolicy.assistantOpeningMessage(mode: mode, onboardingOpeningMessage: onboardingOpeningMessage) ?? ""
                dialogContext = opening.isEmpty ? nil : [
                    ["role": "user", "text": ""],
                    ["role": "assistant", "text": opening],
                ]
            } else {
                systemRole = nil
                let opening = VoiceModePolicy.assistantOpeningMessage(mode: mode, onboardingOpeningMessage: "")
                dialogContext = (opening?.isEmpty == false) ? [
                    ["role": "user", "text": ""],
                    ["role": "assistant", "text": opening!],
                ] : nil
            }
            try await realtimeEngine.start(bootstrap: bootstrap, userID: uid, voiceTone: voiceToneID, memorySummary: memorySummary, systemRole: systemRole, dialogContext: dialogContext)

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
            store.errorMessage = localizedErrorMessage(error)
            offerSegmentedFallback(for: error)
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
                store.errorMessage = localizedErrorMessage(error)
                offerSegmentedFallback(for: error)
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
            offerSegmentedFallback(
                for: VoiceControlPlaneError(code: "REALTIME_CONNECTION_FAILED", message: error)
            )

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
            offerSegmentedFallback(
                for: VoiceControlPlaneError(code: "REALTIME_SESSION_FAILED", message: error)
            )

        case let .asrPartial(text):
            guard mode != .listeningRecord else { return }
            let partial = text.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines)
            guard !partial.isEmpty else { return }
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
            if isAssistantPlaybackActive, !asrMatchesAssistantResponse(partial) {
                appendDebugEvent("[orb-debug] ASR barge-in triggered — killing playback")
                audioPlayer.flushPlayback()
                isAssistantPlaybackActive = false
                serverAudioStreamEnded = false
                turnAggregator.markInterrupted()
                outputLevel = 0
                playbackEnergy = 0
                speechCadence = 0
            }
            if isAssistantPlaybackActive, !asrMatchesAssistantResponse(partial) {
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
            store.errorMessage = message
            offerSegmentedFallback(
                for: VoiceControlPlaneError(code: "REALTIME_ERROR_\(code)", message: message)
            )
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
        onboardingDisplayedTopicCount = 0
        onboardingCelebratedExtract = false

        store.errorMessage = nil

        let micGranted = await audioCapture.requestPermission()
        guard micGranted else {
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = "麦克风权限未开启"
            store.errorMessage = "未获得麦克风权限，请在系统设置中开启后重试"
            return
        }

        do {
            if sessionID.isEmpty {
                let opened = try await store.voiceControlPlaneClient.openSession(mode: .listeningRecord, matchID: nil)
                sessionID = opened.sessionID
                lastTurnSequenceNo = 0
                turnAggregator.resetAll()
                pendingTurnQueue.removeAll()
            }

            let bootstrap = try await store.voiceControlPlaneClient.bootstrap(
                sessionID: sessionID,
                mode: .listeningRecord,
                matchID: nil
            )
            sessionID = bootstrap.sessionID
            applyConversationContext(bootstrap.conversationContext, targetMode: .listeningRecord)

            let session = bootstrap.providerSession
            guard let wsURL = session.wsURL, !wsURL.isEmpty,
                  let apiKey = session.apiKey, !apiKey.isEmpty,
                  let resourceID = session.resourceID, !resourceID.isEmpty else {
                voiceState = .error
                applyOrbEvent(.error)
                errorHeadline = "连接参数不完整"
                store.errorMessage = "流式语音识别配置缺失，请联系管理员"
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

            streamingConnected = true
            voiceState = .listening
            applyOrbEvent(.userListening)
        } catch {
            audioCapture.stop()
            voiceState = .error
            applyOrbEvent(.error)
            errorHeadline = humanReadableError(error)
            store.errorMessage = localizedErrorMessage(error)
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
            liveUserTranscript = trimmed
            lastCommittedUserTranscript = trimmed
            speakerState = .user
            turnAggregator.onUserFinal(trimmed)
            markInputActivity(strength: 0.96)
            outputLevel = 0
            await commitCurrentTurn(interrupted: false, providerName: "doubao-sauc-asr")
            liveUserTranscript = ""
            speakerState = .none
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
        store.errorMessage = message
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
                applyConversationContext(opened.conversationContext, targetMode: mode)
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
                    if entryContext.isOnboarding {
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
            store.errorMessage = localizedErrorMessage(error)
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
        onboardingDisplayedTopicCount = 0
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
            _ = try await store.voiceControlPlaneClient.commitTurn(payload)
            lastTurnSequenceNo = max(lastTurnSequenceNo, turn.sequenceNo)
            logVoiceEvent(
                "voice.turn.commit.succeeded",
                fields: ["session": sessionID, "turn": turn.turnID, "seq": "\(turn.sequenceNo)", "trigger": trigger]
            )
            // Hand the freshly-written session to the AI tab so its transcript reloads
            // and switches to this session, letting committed voice turns accumulate.
            store.pendingSessionID = sessionID
            if mode == .listeningRecord || entryContext.isOnboarding {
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
        let tracksProfile = entryContext.isOnboarding || mode == .listeningRecord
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

    private func applyConversationContext(_ context: VoiceConversationContextPayload?, targetMode: Mode) {
        guard targetMode == .onboarding || targetMode == .listeningRecord else {
            appendDebugEvent("[opening] applyConversationContext: skipped targetMode=\(targetMode.rawValue)")
            return
        }
        guard let context else {
            appendDebugEvent("[opening] applyConversationContext: context is nil")
            return
        }
        appendDebugEvent("[opening] applyConversationContext: opening=\(context.openingMessage.prefix(30))")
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
        guard mode == .onboarding else { return }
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

    private func buildOnboardingSystemRole(memorySummary: String) -> String {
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

        let phaseDesc: String
        switch onboardingPhase {
        case "rapport":
            phaseDesc = "破冰阶段 — 温暖自然，不要问得太深"
        case "exploration":
            phaseDesc = "探索阶段 — 自然引导未覆盖领域"
        case "deepening":
            phaseDesc = "深化阶段 — 追问细节，探索深层想法"
        case "closing":
            phaseDesc = "收尾阶段 — 用户已分享充分，可暗示可以提炼了"
        default:
            phaseDesc = "探索阶段"
        }

        return """
        你是合拍语音助手。你正在通过自然对话帮助用户建立匹配档案，为之后更准确的匹配做准备。

        【信息大纲（绝对不要念出来，只是你的内部参考）】
        你需要在对话中自然地了解以下6个领域：
        1. work_identity    — 工作、日常生活、节奏
        2. relationship_vision — 理想关系的样子和期待
        3. conflict_approach   — 处理矛盾和分歧的方式
        4. lifestyle_values    — 生活方式与核心价值观
        5. family_timeline     — 家庭、婚姻的具体期待
        6. self_awareness      — 对自己性格或弱点的认识

        【当前对话状态】
        已了解的领域：\(coveredStr)
        尚未了解：\(pendingStr)
        当前阶段：\(phaseDesc)

        【用户记忆】
        \(memorySummary)

        【对话规则】
        - 每次只问一个问题，回复不超过3句话
        - 不要连问多个问题，不要像发问卷
        - 如果用户自然提到了某个领域，顺着深挖，不要生硬跳题
        - 已了解的领域不要重复问
        - 对话要像被理解和被引导，不像闲聊，也不像心理测试
        - 如果用户说得很少，温和追问一句让话题展开
        - 让用户始终感觉这段对话有明确方向：是在帮助 TA 建立更准确的匹配档案
        - 如果已覆盖 ≥ 4个领域，可以说"我已经对你有了不少了解，随时可以帮你提炼"之类的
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
        if fatal {
            store.errorMessage = message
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
