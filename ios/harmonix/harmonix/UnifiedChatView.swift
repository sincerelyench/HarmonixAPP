import SwiftUI

struct UnifiedChatView: View {
    @Bindable var store: AppStore

    /// SAUC streaming ASR (same transport as VoiceChatView listening_record) for live partials.
    private let streamingASRClient = StreamingASRClient()
    private let streamingAudioCapture = StreamingAudioCapture()

    @State private var aiMode: AITabMode = .companion
    @State private var didApplyDefaultMode = false

    @State private var isLoadingSessions = false
    @State private var isLoadingConversation = false
    @State private var isStreaming = false
    @State private var selectedSessionID: String?
    @State private var activeSessionMode: String?
    @State private var sessions: [ConversationSessionItem] = []
    @State private var messages: [ChatMessage] = []
    @State private var title = "合拍语音助手"
    @State private var subtitle = "文字和语音都留在同一对话里。"
    @State private var draft = ""
    @State private var selectionGeneration = 0

    @State private var relationshipProfile: RelationshipProfileResponse?
    @State private var recentUpdates: [TraitRefreshCandidateItem] = []
    @State private var discoverTopics: [DiscoverTopic] = []

    /// Archive-mode (完善档案) session + coverage, driven by onboard APIs.
    @State private var archiveSessionID: String?
    @State private var archiveCoveredTopics: [String] = []
    @State private var archiveCanExtract = false
    @State private var archiveCoverageTip: String? = nil
    @State private var archiveCoverageTipToken = 0
    @State private var skipNextArchiveCoverageTip = false

    /// Global interaction style under the composer — matches ha2 mini (陪聊 | 倾听).
    @State private var voiceKind: ComposerVoiceKind = .companion
    @State private var isRecording = false
    @State private var isTranscribing = false
    @State private var pendingListenText = ""
    @State private var listeningSessionID: String?
    @State private var liveUserBubbleID: String?
    @State private var streamingASRConnected = false
    @State private var streamingASREventTask: Task<Void, Never>?
    @State private var streamingChunkBuffer = Data()
    /// Finals accumulated within the current mic take (before stop).
    @State private var liveTakeFinalText = ""
    @State private var liveTakePartialText = ""
    @State private var usesFileASRFallback = false
    @State private var showHistory = false
    @FocusState private var inputFocused: Bool

    private enum ComposerVoiceKind: String, CaseIterable, Identifiable {
        case companion
        case listening

        var id: String { rawValue }

        var title: String {
            switch self {
            case .companion: return "陪聊"
            case .listening: return "倾听"
            }
        }

        var hint: String {
            switch self {
            case .companion:
                return "陪聊：文字或语音都行；说完一轮会立刻回复"
            case .listening:
                return "倾听：文字或语音都行；说完点「我说完了」再总结反馈"
            }
        }
    }

    private static let archiveAllTopics = [
        "work_identity",
        "relationship_vision",
        "conflict_approach",
        "lifestyle_values",
        "family_timeline",
        "self_awareness",
    ]

    private static let archiveTopicLabels: [String: String] = [
        "work_identity": "工作与日常",
        "relationship_vision": "理想关系",
        "conflict_approach": "处理矛盾",
        "lifestyle_values": "生活方式与价值观",
        "family_timeline": "家庭与婚姻期待",
        "self_awareness": "自我认识",
    ]

    var body: some View {
        NavigationStack {
            ZStack {
                LinearGradient(
                    colors: [HXColor.pageBackground, HXColor.pageBackground.opacity(0.8)],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
                .ignoresSafeArea()

                VStack(spacing: HXSpacing.sm) {
                    headerBar
                    modeSwitcher

                    switch aiMode {
                    case .plan:
                        ImprovementPlanView(store: store, embedded: true)
                            .padding(.horizontal, HXSpacing.lg)
                    case .idealGirlfriend:
                        IdealGirlfriendView(store: store, embedded: true)
                            .padding(.horizontal, HXSpacing.lg)
                    case .archive, .companion:
                        if aiMode == .companion {
                            profileSummaryStrip
                            quickSwitcher
                        } else {
                            archiveProgressPanel
                            if archiveCanExtract {
                                archiveExtractStrip
                            }
                        }
                        conversationCard
                        composerSection
                    }
                }
                .padding(.top, HXSpacing.xs)
                .padding(.bottom, HXSpacing.md)

                if let tip = archiveCoverageTip {
                    VStack {
                        Spacer()
                        Text(tip)
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(HXColor.textPrimary)
                            .padding(.horizontal, 16)
                            .padding(.vertical, 12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .stroke(HXColor.accent.opacity(0.35), lineWidth: 1)
                            )
                            .padding(.horizontal, HXSpacing.lg)
                            .padding(.bottom, 100)
                            .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                    .allowsHitTesting(false)
                }
            }
            .toolbar(.hidden, for: .navigationBar)
            .contentShape(Rectangle())
            .onTapGesture {
                inputFocused = false
            }
            .sheet(isPresented: $showHistory) {
                NavigationStack {
                    ChatHistoryView(
                        sessions: $sessions,
                        selectedSessionID: selectedSessionID,
                        onSelect: { sessionID in
                            await selectSession(sessionID)
                        },
                        onDeleteRisk: { sessionID in
                            try await store.conversationService.checkDeleteRisk(for: sessionID)
                        },
                        onDelete: { sessionID in
                            await deleteSessionFromHistory(sessionID)
                        },
                        onFetchClearStats: {
                            try await store.conversationService.getClearStats()
                        },
                        onClearAll: {
                            await clearAllSessionsFromHistory()
                        },
                        onError: { message in
                            store.errorMessage = message
                        }
                    )
                }
            }
        }
        .task {
            await applyDefaultModeIfNeeded()
            let pending = store.pendingSessionID
            store.pendingSessionID = nil
            if aiMode == .companion {
                await loadSessions(selecting: pending)
            } else if aiMode == .archive {
                await loadArchiveSession()
            }
        }
        .task {
            await loadProfileSummary()
        }
        .task {
            await loadDiscoverTopics()
        }
        .task {
            restoreCompanionDraft()
        }
        .onChange(of: store.pendingSessionID) { _, newValue in
            if let sessionID = newValue {
                store.pendingSessionID = nil
                aiMode = .companion
                Task { await loadSessions(selecting: sessionID) }
            }
        }
        .onChange(of: aiMode) { _, newMode in
            inputFocused = false
            Task {
                await resetInlineVoiceState(clearPending: true)
                await handleModeChange(newMode)
                // 不默认开麦：仅用户点麦克风才开始聆听。
            }
        }
        .onAppear {
            Task { await reloadCurrentSurfaceIfPossible() }
        }
        .onDisappear {
            Task { await resetInlineVoiceState(clearPending: false) }
        }
        .onChange(of: store.hasCompletedOnboarding) { _, complete in
            // Only auto-route when user has not manually switched yet this visit
            // and we still sit on the pre-default mode path after a profile sync.
            guard !didApplyDefaultMode else { return }
            aiMode = AITabRouting.defaultMode(archiveComplete: complete)
        }
    }

    // MARK: - Header
    // ha2 conversation presence: listening while the mic is open, speaking while
    // the assistant reply streams. No extra TTS path — playback stays in VoiceChatView.

    private enum ConversationPresence {
        case idle
        case listening
        case speaking
    }

    private var conversationPresence: ConversationPresence {
        if isRecording { return .listening }
        if isStreaming { return .speaking }
        return .idle
    }

    private var presenceLabel: String {
        switch conversationPresence {
        case .listening: return "正在听"
        case .speaking: return "AI 正在说"
        case .idle: return "文字 + 语音随时聊"
        }
    }

    private var presenceIcon: some View {
        ZStack {
            Circle()
                .fill(
                    LinearGradient(
                        colors: conversationPresence == .speaking
                            ? [Color(red: 0.61, green: 0.50, blue: 0.91), HXColor.accent]
                            : [Color(red: 0.96, green: 0.79, blue: 0.66), HXColor.accent],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
                .frame(width: 36, height: 36)
                .overlay {
                    Circle()
                        .stroke(
                            conversationPresence == .idle ? Color.clear : HXColor.accent.opacity(0.45),
                            lineWidth: conversationPresence == .idle ? 0 : 3
                        )
                        .padding(-3)
                }
            Image(systemName: "sparkles")
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(Color(red: 0.07, green: 0.05, blue: 0.12))
        }
        .accessibilityLabel(presenceLabel)
    }

    private var headerBar: some View {
        HStack(alignment: .center, spacing: HXSpacing.sm) {
            presenceIcon
            VStack(alignment: .leading, spacing: 2) {
                Text(headerTitle)
                    .font(.system(size: 20, weight: .medium, design: .serif))
                    .foregroundStyle(HXColor.textPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                Text(presenceLabel)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(conversationPresence == .idle ? HXColor.textTertiary : HXColor.accent)
            }
            Spacer(minLength: HXSpacing.sm)
            if aiMode != .plan {
                Button {
                    showHistory = true
                } label: {
                    Image(systemName: "clock.arrow.circlepath")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                        .frame(width: 36, height: 36)
                        .background(HXColor.cardBackground, in: Circle())
                        .shadow(color: HXColor.cardShadow.opacity(0.5), radius: 6, x: 0, y: 3)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("会话历史")
            }
        }
        .padding(.horizontal, HXSpacing.lg)
        .padding(.top, HXSpacing.sm)
        .padding(.bottom, HXSpacing.xs)
    }

    private var headerTitle: String {
        switch aiMode {
        case .archive: return "完善档案"
        case .companion: return title
        case .plan: return "提升计划"
        case .idealGirlfriend:
            return IdealPartnerRole.resolve(gender: store.currentUserGender).pageTitle
        }
    }

    // MARK: - Mode switcher

    private var modeSwitcher: some View {
        HStack(spacing: 4) {
            ForEach(AITabMode.allCases) { mode in
                Button {
                    guard aiMode != mode else { return }
                    aiMode = mode
                } label: {
                    Text(mode.title(gender: store.currentUserGender))
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(aiMode == mode ? HXColor.textPrimary : HXColor.textTertiary)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .frame(maxWidth: .infinity)
                        .background(
                            Group {
                                if aiMode == mode {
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
        }
        .padding(4)
        .background(HXColor.cardBackgroundMuted, in: Capsule(style: .continuous))
        .padding(.horizontal, HXSpacing.lg)
    }

    // MARK: - Archive six-facet progress (完善档案)

    private var archiveProgressPanel: some View {
        let total = max(1, Self.archiveAllTopics.count)
        let coveredCount = Self.archiveAllTopics.filter { archiveCoveredTopics.contains($0) }.count
        let percent = Int((Double(coveredCount) / Double(total) * 100).rounded())
        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("对话进度")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(HXColor.textSecondary)
                Spacer()
                Text("\(percent)% · \(coveredCount)/\(total)")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(HXColor.textSecondary)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule(style: .continuous)
                        .fill(HXColor.cardStroke.opacity(0.7))
                    Capsule(style: .continuous)
                        .fill(HXColor.accentGradient)
                        .frame(width: geo.size.width * CGFloat(min(1, max(0, Double(coveredCount) / Double(total)))))
                }
            }
            .frame(height: 6)

            // Concrete six facets — labels match backend TOPIC_LABELS_ZH
            LazyVGrid(
                columns: [GridItem(.adaptive(minimum: 108), alignment: .leading)],
                alignment: .leading,
                spacing: 6
            ) {
                ForEach(Self.archiveAllTopics, id: \.self) { key in
                    let label = Self.archiveTopicLabels[key] ?? DisplayLabels.traitKey(key)
                    let covered = archiveCoveredTopics.contains(key)
                    Text(covered ? "✓ \(label)" : label)
                        .font(.system(size: 11, weight: covered ? .semibold : .medium))
                        .foregroundStyle(covered ? Color(red: 0.02, green: 0.59, blue: 0.41) : HXColor.textTertiary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }

            Text("三支柱：自我画像 · 理想对象画像 · 婚恋优先级（六切面映射）")
                .font(.system(size: 10, weight: .medium))
                .foregroundStyle(HXColor.textTertiary)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(HXColor.cardStroke, lineWidth: 1)
        )
        .padding(.horizontal, HXSpacing.lg)
        .animation(.easeOut(duration: 0.25), value: archiveCoveredTopics)
    }

    private var archiveExtractStrip: some View {
        Text("档案已够提炼，可以说「帮我整理画像」继续")
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(HXColor.accent)
            .padding(.horizontal, HXSpacing.lg)
            .padding(.vertical, 4)
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func presentArchiveCoverageTip(for topicKey: String) {
        let label = Self.archiveTopicLabels[topicKey] ?? DisplayLabels.traitKey(topicKey)
        archiveCoverageTipToken += 1
        let token = archiveCoverageTipToken
        withAnimation(.spring(response: 0.4, dampingFraction: 0.86)) {
            archiveCoverageTip = "对你的「\(label)」了解增加了"
        }
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 2_600_000_000)
            guard token == archiveCoverageTipToken else { return }
            withAnimation(.easeOut(duration: 0.25)) {
                archiveCoverageTip = nil
            }
        }
    }

    // MARK: - Companion session chips

    @ViewBuilder private var quickSwitcher: some View {
        if !sessions.isEmpty {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: HXSpacing.sm) {
                    ForEach(sessions) { session in
                        sessionChip(session)
                    }
                }
                .padding(.horizontal, HXSpacing.lg)
                .padding(.vertical, 2)
            }
        }
    }

    private func sessionChip(_ session: ConversationSessionItem) -> some View {
        let selected = selectedSessionID == session.sessionId
        return Button {
            guard !selected else { return }
            Task { await selectSession(session.sessionId) }
        } label: {
            HStack(spacing: 6) {
                Circle()
                    .fill(modeColor(for: session.mode))
                    .frame(width: 6, height: 6)
                Text(modeLabel(for: session.mode))
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(selected ? HXColor.accent : HXColor.textSecondary)
                    .lineLimit(1)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(
                selected ? HXColor.accentLight : HXColor.cardBackground,
                in: Capsule(style: .continuous)
            )
            .overlay(
                Capsule(style: .continuous)
                    .stroke(selected ? HXColor.accent.opacity(0.25) : HXColor.cardStroke, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }

    private func modeLabel(for mode: String) -> String {
        switch mode {
        case "onboarding":
            return "建立档案"
        case "listening_record":
            return "倾听记录"
        default:
            return "陪聊"
        }
    }

    private func modeColor(for mode: String) -> Color {
        switch mode {
        case "onboarding":
            return Color(red: 0.66, green: 0.45, blue: 0.85)
        case "listening_record":
            return Color(red: 0.30, green: 0.59, blue: 0.79)
        default:
            return HXColor.accent
        }
    }

    // MARK: - Profile strip (companion only)

    private var profileSummaryStrip: some View {
        HStack(spacing: HXSpacing.md) {
            Image(systemName: "sparkles")
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(HXColor.accent)

            VStack(alignment: .leading, spacing: 2) {
                Text("婚恋档案摘要")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(HXColor.textPrimary)
                Text(summaryStripSubtitle)
                    .font(.caption)
                    .foregroundStyle(HXColor.textTertiary)
                    .lineLimit(1)
            }

            Spacer(minLength: HXSpacing.sm)
        }
        .padding(.horizontal, HXSpacing.md)
        .padding(.vertical, 11)
        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .shadow(color: HXColor.cardShadow.opacity(0.5), radius: 7, x: 0, y: 3)
        .padding(.horizontal, HXSpacing.lg)
        .onTapGesture {
            aiMode = .plan
        }
    }

    private var summaryStripSubtitle: String {
        if let latest = recentUpdates.first {
            return "最近更新 · " + recentUpdateText(latest)
        }
        if hasSummaryContent, let profile = relationshipProfile {
            let tags = Array((profile.selfProfile + profile.idealPartnerProfile + profile.relationshipPriorities).prefix(3))
            if !tags.isEmpty { return tags.joined(separator: " · ") }
        }
        return "完成档案建立后，展示你的结构化画像"
    }

    private func recentUpdateText(_ item: TraitRefreshCandidateItem) -> String {
        let value = item.proposedValueText?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let value, !value.isEmpty {
            return "\(traitKeyLabel(item.traitKey)): \(DisplayLabels.traitValue(value, forKey: item.traitKey))"
        }
        if let number = item.proposedValueNumber {
            return "\(traitKeyLabel(item.traitKey)): \(String(format: "%.0f%%", max(0, min(number, 1)) * 100))"
        }
        return traitKeyLabel(item.traitKey)
    }

    private func traitKeyLabel(_ key: String) -> String {
        DisplayLabels.traitKey(key)
    }

    private var hasSummaryContent: Bool {
        guard let profile = relationshipProfile else { return false }
        return !profile.selfProfile.isEmpty
            || !profile.idealPartnerProfile.isEmpty
            || !profile.relationshipPriorities.isEmpty
    }

    // MARK: - Conversation

    private var conversationCard: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: HXSpacing.sm) {
                    if let continuationHintText {
                        continuationHintCard(text: continuationHintText)
                    }

                    if isLoadingConversation {
                        ProgressView("正在加载对话…")
                            .tint(HXColor.textSecondary)
                            .frame(maxWidth: .infinity, alignment: .center)
                            .padding(.vertical, 24)
                    } else if messages.isEmpty {
                        VStack(alignment: .leading, spacing: HXSpacing.lg) {
                            VStack(alignment: .leading, spacing: 8) {
                                Text(emptyTitle)
                                    .font(.system(size: 22, weight: .semibold, design: .serif))
                                    .foregroundStyle(HXColor.textPrimary)

                                Text(emptySubtitle)
                                    .font(.subheadline)
                                    .foregroundStyle(HXColor.textSecondary)
                                    .lineSpacing(2)
                            }

                            if aiMode == .companion {
                                DailyQuestionCard(store: store)
                                discoverTopicsSection
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.vertical, 28)
                    } else {
                        ForEach(messages) { message in
                            bubble(message)
                                .id(message.id)
                        }
                    }

                    Color.clear
                        .frame(height: 1)
                        .id("conversation-bottom")
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, HXSpacing.lg)
                .padding(.vertical, HXSpacing.md)
            }
            .onAppear {
                scrollConversationToBottom(using: proxy, animated: false)
            }
            .onChange(of: messages.count) { _, _ in
                scrollConversationToBottom(using: proxy)
            }
            .onChange(of: messages.last?.content) { _, _ in
                scrollConversationToBottom(using: proxy)
            }
            .refreshable {
                await reloadCurrentSurfaceIfPossible()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    @ViewBuilder private var discoverTopicsSection: some View {
        if !discoverTopics.isEmpty {
            VStack(alignment: .leading, spacing: HXSpacing.sm) {
                Text("试试这些话题")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textSecondary)

                ForEach(discoverTopics) { topic in
                    Button {
                        draft = topic.prompt
                        inputFocused = true
                    } label: {
                        HStack(spacing: HXSpacing.sm) {
                            Image(systemName: iconForTopicCategory(topic.category))
                                .font(.footnote.weight(.semibold))
                                .foregroundStyle(HXColor.accent)
                            Text(topic.text)
                                .font(.subheadline)
                                .foregroundStyle(HXColor.textPrimary)
                                .multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            Image(systemName: "arrow.up.right")
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(HXColor.textTertiary)
                        }
                        .padding(HXSpacing.md)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(HXColor.accentSoftFill, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func iconForTopicCategory(_ category: String) -> String {
        switch category {
        case "progress": return "map"
        case "emotion": return "heart.text.square"
        case "coach": return "lightbulb"
        default: return "bubble.left.and.bubble.right"
        }
    }

    private func loadDiscoverTopics() async {
        guard discoverTopics.isEmpty else { return }
        if let response = try? await store.aiService.discoverTopics() {
            discoverTopics = response.topics
        }
    }

    // MARK: - Composer

    private var composerSection: some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm) {
            HStack(spacing: HXSpacing.sm) {
                HStack(spacing: HXSpacing.sm) {
                    Image(systemName: "sparkles")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(HXColor.accent)

                    IMESafeChatTextField(
                        text: $draft,
                        placeholder: composerPlaceholder,
                        isFocused: $inputFocused,
                        isSubmitEnabled: canSendComposerText,
                        onSubmit: {
                            Task { await sendComposerText() }
                        }
                    )
                    .onChange(of: draft) { _, newValue in
                        if aiMode == .companion {
                            persistCompanionDraft(newValue)
                        }
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(.horizontal, HXSpacing.md)
                .frame(height: 48)
                .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .shadow(color: HXColor.cardShadow.opacity(0.5), radius: 7, x: 0, y: 3)

                Button {
                    Task { await toggleMic() }
                } label: {
                    Image(systemName: isRecording ? "stop.fill" : (isTranscribing ? "ellipsis" : "mic.fill"))
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(isRecording ? Color.white : HXColor.textPrimary)
                        .frame(width: 46, height: 46)
                        .background {
                            RoundedRectangle(cornerRadius: 16, style: .continuous)
                                .fill(isRecording ? AnyShapeStyle(HXColor.accentGradient) : AnyShapeStyle(HXColor.cardBackground))
                        }
                        .shadow(color: HXColor.cardShadow.opacity(0.5), radius: 7, x: 0, y: 3)
                }
                .buttonStyle(.plain)
                .disabled(isStreaming || isLoadingConversation || isTranscribing)
                .accessibilityLabel(isRecording ? "结束说话" : "语音输入")

                Button {
                    Task { await sendComposerText() }
                } label: {
                    Image(systemName: isStreaming ? "ellipsis" : "arrow.up")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 46, height: 46)
                        .background(HXColor.accentGradient, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .shadow(color: HXColor.accent.opacity(0.3), radius: 8, x: 0, y: 4)
                }
                .disabled(!canSendComposerText || isStreaming || isLoadingConversation || isRecording || isTranscribing)
            }

            HStack(spacing: 4) {
                ForEach(ComposerVoiceKind.allCases) { kind in
                    Button {
                        switchVoiceKind(kind)
                    } label: {
                        Text(kind.title)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(voiceKind == kind ? HXColor.textPrimary : HXColor.textTertiary)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .frame(maxWidth: .infinity)
                            .background(
                                Group {
                                    if voiceKind == kind {
                                        Capsule(style: .continuous).fill(HXColor.cardBackground)
                                    } else {
                                        Color.clear
                                    }
                                }
                            )
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(kind.title)
                }
            }
            .padding(4)
            .background(HXColor.cardBackgroundMuted, in: Capsule(style: .continuous))

            Text(voiceKind.hint)
                .font(.caption2.weight(.medium))
                .foregroundStyle(HXColor.textTertiary)

            if voiceKind == .listening, showFinishedSpeakingButton {
                Button {
                    Task { await finishListeningUtterance() }
                } label: {
                    Text("我说完了")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background(HXColor.accentGradient, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(.plain)
                .disabled(isStreaming || isTranscribing)
            }

            HStack {
                if aiMode == .companion {
                    Button {
                        Task { await startNewConversation() }
                    } label: {
                        Text("开始新对话")
                            .font(.system(size: 14, weight: .medium))
                            .foregroundStyle(HXColor.textSecondary)
                            .padding(.horizontal, 4)
                    }
                    .buttonStyle(.plain)
                }

                Spacer()

                Label("对话仅你与助手 可见", systemImage: "lock.fill")
                    .font(.caption2.weight(.medium))
                    .foregroundStyle(HXColor.textTertiary)
            }
        }
        .padding(.horizontal, HXSpacing.lg)
    }

    private var canSendComposerText: Bool {
        !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private var showFinishedSpeakingButton: Bool {
        isRecording
            || isTranscribing
            || !pendingListenText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            || liveUserBubbleID != nil
    }

    private var emptyTitle: String {
        switch aiMode {
        case .archive:
            return store.hasCompletedOnboarding ? "继续完善你的档案" : "一起建立你的婚恋档案"
        case .companion:
            if selectedSessionID == nil {
                return "把今天真实的状态说出来"
            }
            if activeSessionMode == "onboarding" {
                return "这是你的建档成长记录"
            }
            if activeSessionMode == "listening_record" {
                return "这是你的倾听记录历史"
            }
            return "这个会话里还没有消息"
        case .plan, .idealGirlfriend:
            return ""
        }
    }

    private var emptySubtitle: String {
        switch aiMode {
        case .archive:
            return "我会围绕工作、理想关系、矛盾处理等六个方面引导你，把真实的你说清楚。"
        case .companion:
            if selectedSessionID == nil {
                return "这里承载你和助手 的长期对话。输入框旁可语音，下方可切换陪聊或倾听。"
            }
            if activeSessionMode == "onboarding" || activeSessionMode == "listening_record" {
                return "这里保留历史查看；发送新消息会开始新的陪伴对话。"
            }
            return "你可以继续发送文字或语音，完整历史会持续保留在这里。"
        case .plan, .idealGirlfriend:
            return ""
        }
    }

    private var composerPlaceholder: String {
        switch aiMode {
        case .archive:
            return "说说和婚恋相关的真实想法…"
        case .companion:
            if activeSessionMode == "onboarding" || activeSessionMode == "listening_record" {
                return "发新消息会开始新的陪伴对话…"
            }
            return voiceKind == .listening ? "慢慢说，说完点「我说完了」…" : "把你现在最真实的想法发给我…"
        case .plan, .idealGirlfriend:
            return ""
        }
    }

    private var continuationHintText: String? {
        guard aiMode == .companion else { return nil }
        switch activeSessionMode {
        case "onboarding":
            return "你现在查看的是建档历史。新消息会开启新的陪伴对话。"
        case "listening_record":
            return "你现在查看的是倾听记录历史。新消息会开启新的陪伴对话；当前页的「倾听」会走倾听反馈。"
        default:
            return nil
        }
    }

    private var streamSessionIDForSend: String? {
        activeSessionMode == "companion" ? selectedSessionID : nil
    }

    private func bubble(_ msg: ChatMessage) -> some View {
        let display: String = {
            let trimmed = msg.content.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty, msg.streaming {
                return msg.role == "user" ? "正在聆听…" : "…"
            }
            return msg.content
        }()
        return HStack {
            if msg.role == "user" {
                Spacer(minLength: 44)
                Text(display)
                    .font(.system(size: 16.5, weight: .regular))
                    .foregroundStyle(HXColor.userBubbleText.opacity(
                        msg.streaming && (msg.content.isEmpty || msg.content == "正在聆听…") ? 0.72 : 1
                    ))
                    .lineSpacing(3)
                    .hxChatBubble(isUser: true)
            } else {
                Text(display)
                    .font(.system(size: 16.5, weight: .regular))
                    .foregroundStyle(HXColor.textPrimary)
                    .lineSpacing(3)
                    .hxChatBubble(isUser: false)
                Spacer(minLength: 44)
            }
        }
    }

    private func continuationHintCard(text: String) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "arrow.triangle.branch")
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(Color(red: 0.68, green: 0.47, blue: 0.84))

            Text(text)
                .font(.system(size: 13, weight: .medium))
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    // MARK: - Mode lifecycle

    private func applyDefaultModeIfNeeded() async {
        await store.refreshProfileState()
        guard !didApplyDefaultMode else { return }
        aiMode = AITabRouting.defaultMode(archiveComplete: store.hasCompletedOnboarding)
        didApplyDefaultMode = true
    }

    private func handleModeChange(_ mode: AITabMode) async {
        switch mode {
        case .archive:
            await loadArchiveSession()
        case .companion:
            await loadSessions(selecting: selectedSessionID)
        case .plan, .idealGirlfriend:
            break
        }
    }

    private func switchVoiceKind(_ kind: ComposerVoiceKind) {
        // 切 陪聊|倾听 只换模式，不自动开麦；需用户再点麦克风。
        if voiceKind == kind { return }
        Task {
            await resetInlineVoiceState(clearPending: true)
            voiceKind = kind
        }
    }

    private func resetInlineVoiceState(clearPending: Bool) async {
        if usesFileASRFallback, isRecording {
            store.speechService.cancelRecording()
        }
        await teardownStreamingASR(sendFinalChunk: false)
        isRecording = false
        isTranscribing = false
        usesFileASRFallback = false
        liveTakeFinalText = ""
        liveTakePartialText = ""
        if clearPending {
            pendingListenText = ""
            removeLiveUserBubbleIfNeeded()
        }
    }

    private func removeLiveUserBubbleIfNeeded() {
        guard let liveUserBubbleID,
              let idx = messages.firstIndex(where: { $0.id == liveUserBubbleID }) else {
            self.liveUserBubbleID = nil
            return
        }
        let content = messages[idx].content.trimmingCharacters(in: .whitespacesAndNewlines)
        if content.isEmpty || content == "正在聆听…" {
            messages.remove(at: idx)
        } else {
            messages[idx].streaming = false
        }
        self.liveUserBubbleID = nil
    }

    private func ensureLiveUserBubble(placeholder: String = "正在聆听…") {
        if let liveUserBubbleID,
           let idx = messages.firstIndex(where: { $0.id == liveUserBubbleID }) {
            if messages[idx].content.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                messages[idx].content = placeholder
            }
            messages[idx].streaming = true
            return
        }
        let id = "live-user-\(UUID().uuidString)"
        liveUserBubbleID = id
        messages.append(ChatMessage(id: id, role: "user", content: placeholder, streaming: true))
    }

    private func updateLiveUserBubble(text: String, streaming: Bool) {
        ensureLiveUserBubble(placeholder: text)
        guard let liveUserBubbleID,
              let idx = messages.firstIndex(where: { $0.id == liveUserBubbleID }) else { return }
        messages[idx].content = text
        messages[idx].streaming = streaming
    }

    private func finalizeLiveUserBubble(text: String) {
        updateLiveUserBubble(text: text, streaming: false)
        liveUserBubbleID = nil
    }

    /// Prefer SAUC streaming ASR (live partials in bubble); fall back to file ASR if bootstrap fails.
    private func toggleMic() async {
        if isRecording {
            await stopMicAndHandleTranscript()
            return
        }
        guard !isStreaming, !isTranscribing else { return }

        let granted = await streamingAudioCapture.requestPermission()
        guard granted else {
            store.errorMessage = "未获得麦克风权限"
            return
        }

        liveTakeFinalText = ""
        liveTakePartialText = ""
        usesFileASRFallback = false

        if voiceKind == .listening {
            let prev = pendingListenText.trimmingCharacters(in: .whitespacesAndNewlines)
            ensureLiveUserBubble(placeholder: prev.isEmpty ? "正在聆听…" : prev)
        } else {
            ensureLiveUserBubble(placeholder: "正在聆听…")
        }

        do {
            try await startStreamingASRCapture()
            isRecording = true
            // Clear a prior fallback notice once streaming ASR is healthy again.
            if store.errorMessage?.contains("实时转写暂不可用") == true {
                store.errorMessage = nil
            }
        } catch {
            // Honest fallback: file ASR still works, but only shows「正在聆听…」until stop.
            let saucReason = error.localizedDescription
            do {
                try await startFileASRFallback()
                isRecording = true
                usesFileASRFallback = true
                // Surface why live partials are missing — otherwise looks like "streaming disappeared".
                store.errorMessage = "实时转写暂不可用（\(saucReason)），说完后再显示文字"
            } catch {
                removeLiveUserBubbleIfNeeded()
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func startStreamingASRCapture() async throws {
        try await store.ensureAuthenticated()

        if listeningSessionID == nil || listeningSessionID?.isEmpty == true {
            let opened = try await store.withAuthRetry {
                try await store.voiceControlPlaneClient.openSession(mode: .listeningRecord, matchID: nil)
            }
            listeningSessionID = opened.sessionID
        }

        let sessionID = listeningSessionID ?? ""
        let bootstrap = try await store.withAuthRetry {
            try await store.voiceControlPlaneClient.bootstrap(
                sessionID: sessionID,
                mode: .listeningRecord,
                matchID: nil
            )
        }
        listeningSessionID = bootstrap.sessionID

        let session = bootstrap.providerSession
        guard let wsURL = session.wsURL, !wsURL.isEmpty,
              let apiKey = session.apiKey, !apiKey.isEmpty,
              let resourceID = session.resourceID, !resourceID.isEmpty else {
            throw VoiceControlPlaneError(code: "PROVIDER_SESSION_INCOMPLETE", message: "流式语音识别连接参数不完整")
        }

        let config = StreamingASRClient.Config(
            wsURL: wsURL,
            apiKey: apiKey,
            resourceID: resourceID,
            uid: store.currentUserID.map(String.init) ?? "0"
        )

        let chunkMs = 200
        let bytesPerSecond = 16000 * 2
        let chunkSize = bytesPerSecond * chunkMs / 1000
        streamingChunkBuffer.removeAll(keepingCapacity: false)

        streamingAudioCapture.onAudioChunk = { data in
            streamingChunkBuffer.append(data)
            if streamingChunkBuffer.count >= chunkSize {
                let chunk = streamingChunkBuffer
                streamingChunkBuffer.removeAll(keepingCapacity: true)
                Task {
                    await streamingASRClient.sendAudioChunk(chunk, isLast: false)
                }
            }
        }

        try await streamingASRClient.start(config: config)
        startStreamingASREventLoop()
        try streamingAudioCapture.start()
        streamingASRConnected = true
    }

    private func startFileASRFallback() async throws {
        let granted = await store.speechService.requestPermission()
        guard granted else {
            throw VoiceControlPlaneError(code: "MIC_DENIED", message: "未获得麦克风权限")
        }
        try store.speechService.startRecording()
    }

    private func startStreamingASREventLoop() {
        streamingASREventTask?.cancel()
        streamingASREventTask = Task { @MainActor in
            let stream = await streamingASRClient.events()
            do {
                for try await event in stream {
                    await handleStreamingASREvent(event)
                }
            } catch {
                guard !Task.isCancelled, isRecording, streamingASRConnected else { return }
                store.errorMessage = "流式语音识别中断，请重试"
                await teardownStreamingASR(sendFinalChunk: false)
                isRecording = false
                removeLiveUserBubbleIfNeeded()
            }
        }
    }

    @MainActor
    private func handleStreamingASREvent(_ event: StreamingASRClient.Event) async {
        switch event {
        case let .partial(text):
            let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return }
            liveTakePartialText = trimmed
            refreshLiveUserBubbleFromTake(streaming: true)

        case let .final(text):
            let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return }
            if liveTakeFinalText.isEmpty {
                liveTakeFinalText = trimmed
            } else if !liveTakeFinalText.contains(trimmed) {
                liveTakeFinalText += " \(trimmed)"
            }
            liveTakePartialText = ""
            refreshLiveUserBubbleFromTake(streaming: true)

        case .completed:
            break

        case let .error(message):
            store.errorMessage = message
            await teardownStreamingASR(sendFinalChunk: false)
            isRecording = false
            removeLiveUserBubbleIfNeeded()
        }
    }

    private func refreshLiveUserBubbleFromTake(streaming: Bool) {
        let take = composedTakeText()
        let prev = voiceKind == .listening
            ? pendingListenText.trimmingCharacters(in: .whitespacesAndNewlines)
            : ""
        let display: String
        if take.isEmpty {
            display = prev.isEmpty ? "正在聆听…" : prev
        } else if prev.isEmpty {
            display = take
        } else {
            display = "\(prev) \(take)"
        }
        updateLiveUserBubble(text: display, streaming: streaming)
    }

    private func composedTakeText() -> String {
        let finals = liveTakeFinalText.trimmingCharacters(in: .whitespacesAndNewlines)
        let partial = liveTakePartialText.trimmingCharacters(in: .whitespacesAndNewlines)
        if finals.isEmpty { return partial }
        if partial.isEmpty { return finals }
        if finals.contains(partial) { return finals }
        return "\(finals) \(partial)"
    }

    private func teardownStreamingASR(sendFinalChunk: Bool) async {
        streamingAudioCapture.stop()
        streamingAudioCapture.onAudioChunk = nil

        if sendFinalChunk, streamingASRConnected || !streamingChunkBuffer.isEmpty {
            let finalChunk = streamingChunkBuffer
            streamingChunkBuffer.removeAll(keepingCapacity: false)
            if !finalChunk.isEmpty {
                await streamingASRClient.sendAudioChunk(finalChunk, isLast: true)
            } else {
                await streamingASRClient.sendAudioChunk(Data(), isLast: true)
            }
            try? await Task.sleep(for: .milliseconds(450))
        } else {
            streamingChunkBuffer.removeAll(keepingCapacity: false)
        }

        streamingASRConnected = false
        streamingASREventTask?.cancel()
        streamingASREventTask = nil
        await streamingASRClient.close()
    }

    private func stopMicAndHandleTranscript() async {
        guard isRecording else { return }
        isRecording = false
        isTranscribing = true

        let trimmed: String
        if usesFileASRFallback {
            do {
                let text = try await store.withAuthRetry {
                    try await store.speechService.stopAndTranscribe()
                }
                trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
            } catch {
                isTranscribing = false
                usesFileASRFallback = false
                store.speechService.cancelRecording()
                removeLiveUserBubbleIfNeeded()
                store.errorMessage = error.localizedDescription
                return
            }
            usesFileASRFallback = false
        } else {
            await teardownStreamingASR(sendFinalChunk: true)
            trimmed = composedTakeText().trimmingCharacters(in: .whitespacesAndNewlines)
            liveTakeFinalText = ""
            liveTakePartialText = ""
        }

        isTranscribing = false
        guard !trimmed.isEmpty else {
            removeLiveUserBubbleIfNeeded()
            store.errorMessage = "没有识别到有效语音，请再试一次"
            return
        }

        if voiceKind == .listening {
            let prev = pendingListenText.trimmingCharacters(in: .whitespacesAndNewlines)
            let merged = prev.isEmpty ? trimmed : "\(prev) \(trimmed)"
            pendingListenText = merged
            updateLiveUserBubble(text: merged, streaming: true)
        } else {
            finalizeLiveUserBubble(text: trimmed)
            await sendMessage(text: trimmed, alreadyAppendedUser: true)
        }
    }

    private func finishListeningUtterance() async {
        guard voiceKind == .listening else { return }
        if isRecording {
            await stopMicAndHandleTranscript()
        }
        let pending = pendingListenText.trimmingCharacters(in: .whitespacesAndNewlines)
        if !pending.isEmpty {
            await sendListeningReflection(pending)
            return
        }
        if let liveUserBubbleID,
           let msg = messages.first(where: { $0.id == liveUserBubbleID }) {
            let caption = msg.content.trimmingCharacters(in: .whitespacesAndNewlines)
            if !caption.isEmpty, caption != "正在聆听…" {
                await sendListeningReflection(caption)
                return
            }
        }
        store.errorMessage = "请先说话或输入文字"
    }

    private func sendComposerText() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        draft = ""
        if aiMode == .companion {
            persistCompanionDraft("")
        }
        if voiceKind == .listening {
            let prev = pendingListenText.trimmingCharacters(in: .whitespacesAndNewlines)
            let merged = prev.isEmpty ? text : "\(prev)\n\(text)"
            pendingListenText = merged
            await sendListeningReflection(merged)
            return
        }
        await sendMessage(text: text, alreadyAppendedUser: false)
    }

    private func reloadCurrentSurfaceIfPossible() async {
        switch aiMode {
        case .archive:
            await loadArchiveSession()
        case .companion:
            await reloadCurrentSessionIfPossible()
        case .plan, .idealGirlfriend:
            break
        }
    }

    // MARK: - Archive (完善档案) data

    private func loadArchiveSession() async {
        isLoadingConversation = true
        let gen = selectionGeneration
        defer { if selectionGeneration == gen { isLoadingConversation = false } }

        do {
            let session = try await store.onboardService.getSession()
            guard selectionGeneration == gen else { return }
            archiveSessionID = session.sessionId
            skipNextArchiveCoverageTip = true
            archiveCoveredTopics = session.coveredTopics
            archiveCanExtract = session.canExtract
            activeSessionMode = "onboarding"
            selectedSessionID = session.sessionId
            title = "完善档案"
            subtitle = "围绕六个方面慢慢了解你"
            var loaded: [ChatMessage] = session.history.map {
                ChatMessage(id: UUID().uuidString, role: $0.role, content: $0.content)
            }
            if loaded.isEmpty {
                let opening = session.openingMessage.trimmingCharacters(in: .whitespacesAndNewlines)
                if !opening.isEmpty {
                    loaded = [ChatMessage(id: "archive-opening", role: "assistant", content: opening)]
                }
            }
            messages = loaded
        } catch {
            guard selectionGeneration == gen else { return }
            store.errorMessage = error.localizedDescription
        }
    }

    private func loadProfileSummary() async {
        async let profileTask = store.userService.relationshipProfile()
        async let updatesTask = store.userService.traitRefreshCandidates(status: "pending", limit: 5)

        if let profile = try? await profileTask {
            relationshipProfile = profile
        }
        if let updates = try? await updatesTask {
            recentUpdates = updates.candidates
        }
    }

    private func loadSessions(selecting preferredSessionID: String?) async {
        isLoadingSessions = true
        let gen = selectionGeneration
        defer { if selectionGeneration == gen { isLoadingSessions = false } }
        do {
            let loadedSessions = try await store.conversationService.listSessions(limit: 20)
            guard selectionGeneration == gen else { return }
            sessions = loadedSessions

            let nextSessionID = preferredSessionID
                ?? selectedSessionID
                ?? loadedSessions.first?.sessionId

            if let nextSessionID,
               loadedSessions.contains(where: { $0.sessionId == nextSessionID }) {
                await selectSession(nextSessionID)
            } else {
                await startNewConversation(clearDraft: false)
            }
        } catch {
            guard selectionGeneration == gen else { return }
            store.errorMessage = error.localizedDescription
        }
    }

    private func selectSession(_ sessionID: String) async {
        guard !sessionID.isEmpty else { return }
        isLoadingConversation = true
        let gen = selectionGeneration
        defer { if selectionGeneration == gen { isLoadingConversation = false } }

        do {
            let detail = try await store.conversationService.getSession(sessionID)
            guard selectionGeneration == gen else { return }
            selectedSessionID = detail.sessionId
            activeSessionMode = detail.mode
            title = displayTitle(for: detail)
            subtitle = detailSubtitle(for: detail)
            messages = detail.turns.map { ChatMessage(id: "c-\($0.turnId)", role: $0.role, content: $0.content) }
        } catch {
            guard selectionGeneration == gen else { return }
            if isConversationNotFoundError(error) {
                await startNewConversation(clearDraft: false)
            } else {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func isConversationNotFoundError(_ error: Error) -> Bool {
        let raw = error.localizedDescription
        return raw.contains("404") && raw.contains("CONVERSATION_SESSION_NOT_FOUND")
    }

    private func startNewConversation(clearDraft: Bool = true) async {
        selectionGeneration += 1
        selectedSessionID = nil
        activeSessionMode = "companion"
        messages.removeAll()
        title = "助手陪伴对话"
        subtitle = "文字和语音都留在同一对话里。"
        listeningSessionID = nil
        await resetInlineVoiceState(clearPending: true)
        if clearDraft {
            draft = ""
        }
    }

    private func sendMessage(text: String, alreadyAppendedUser: Bool) async {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, !isStreaming else { return }

        inputFocused = false
        isStreaming = true
        if alreadyAppendedUser {
            if let idx = messages.lastIndex(where: { $0.role == "user" }) {
                messages[idx].content = trimmed
                messages[idx].streaming = false
            }
        } else {
            messages.append(ChatMessage(role: "user", content: trimmed))
        }
        liveUserBubbleID = nil
        messages.append(ChatMessage(role: "assistant", content: "", streaming: true))

        do {
            let stream: AsyncThrowingStream<StreamEvent, Error>
            switch aiMode {
            case .archive:
                stream = try store.onboardService.streamChat(message: trimmed, sessionID: archiveSessionID)
            case .companion:
                stream = try store.companionService.streamChat(message: trimmed, sessionID: streamSessionIDForSend)
            case .plan, .idealGirlfriend:
                isStreaming = false
                return
            }

            for try await event in stream {
                switch event {
                case let .delta(chunk):
                    appendAssistantChunk(chunk)
                case let .meta(meta):
                    applyCoverageMeta(meta.coveredTopics, canExtract: meta.canExtract, sessionId: meta.sessionId)
                case .done:
                    finishStreamingMessage()
                case let .error(message):
                    replaceStreamingAssistant(with: message)
                    finishStreamingMessage()
                }
            }
            finishStreamingMessage()
            if aiMode == .companion {
                await reloadCurrentSessionIfPossible()
                await loadSessions(selecting: selectedSessionID)
            } else if aiMode == .archive {
                if archiveCoveredTopics.isEmpty {
                    await loadArchiveSession()
                }
            }
        } catch {
            replaceStreamingAssistant(with: "助手暂时不可用，请稍后重试")
            finishStreamingMessage()
            store.errorMessage = error.localizedDescription
        }
    }

    /// 倾听：`listening_record` open + `/voice/text-turn` 总结反馈，结果写回当前对话区。
    private func sendListeningReflection(_ text: String) async {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, !isStreaming else { return }

        inputFocused = false
        isStreaming = true
        pendingListenText = ""
        finalizeLiveUserBubble(text: trimmed)
        messages.append(ChatMessage(role: "assistant", content: "", streaming: true))

        do {
            try await store.ensureAuthenticated()
            if listeningSessionID == nil || listeningSessionID?.isEmpty == true {
                let opened = try await store.withAuthRetry {
                    try await store.voiceControlPlaneClient.openSession(mode: .listeningRecord, matchID: nil)
                }
                listeningSessionID = opened.sessionID
                if let covered = opened.conversationContext?.coveredTopics {
                    applyCoverageMeta(covered, canExtract: opened.conversationContext?.canExtract, sessionId: nil, suppressTip: true)
                }
            }

            let turnID = UUID().uuidString
            let sessionID = listeningSessionID ?? ""
            let stream = store.voiceControlPlaneClient.textTurn(
                sessionID: sessionID,
                text: trimmed,
                turnID: turnID
            )

            for try await envelope in stream {
                switch envelope.type {
                case "delta":
                    if let chunk = envelope.text, !chunk.isEmpty {
                        appendAssistantChunk(chunk)
                    }
                case "meta":
                    if let sid = envelope.sessionId, !sid.isEmpty {
                        listeningSessionID = sid
                    }
                    if let meta = envelope.onboardingMeta {
                        applyCoverageMeta(meta.coveredTopics, canExtract: meta.canExtract, sessionId: nil)
                    } else {
                        applyCoverageMeta(envelope.coveredTopics, canExtract: envelope.canExtract, sessionId: envelope.sessionId)
                    }
                    if let assistant = envelope.assistantMessage?.trimmingCharacters(in: .whitespacesAndNewlines),
                       !assistant.isEmpty,
                       (messages.last?.content ?? "").isEmpty {
                        replaceStreamingAssistant(with: assistant)
                    }
                case "done":
                    finishStreamingMessage()
                case "error":
                    replaceStreamingAssistant(with: envelope.message ?? "这一轮没听清，可以再说一次。")
                    finishStreamingMessage()
                default:
                    break
                }
            }
            finishStreamingMessage()
            if let last = messages.last, last.role == "assistant",
               last.content.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                replaceStreamingAssistant(with: "我在。可以继续说。")
            }
            // Keep the just-streamed transcript on screen (ha2 mini behavior).
            // Only refresh session chips; do not selectSession/reload which would wipe bubbles.
            if aiMode == .companion {
                if let sid = listeningSessionID, !sid.isEmpty {
                    selectedSessionID = sid
                    activeSessionMode = "listening_record"
                }
                await refreshSessionChips()
            }
        } catch {
            replaceStreamingAssistant(with: "这一轮没听清，可以再说一次。")
            finishStreamingMessage()
            store.errorMessage = error.localizedDescription
        }
    }

    private func refreshSessionChips() async {
        do {
            sessions = try await store.conversationService.listSessions(limit: 20)
        } catch {
            // Soft-fail: transcript already rendered; chips can catch up next load.
        }
    }

    private func applyCoverageMeta(
        _ covered: [String]?,
        canExtract: Bool?,
        sessionId: String?,
        suppressTip: Bool = false
    ) {
        if aiMode == .archive {
            if let newSessionID = sessionId, !newSessionID.isEmpty {
                archiveSessionID = newSessionID
                selectedSessionID = newSessionID
            }
            if let canExtract {
                archiveCanExtract = canExtract
            }
            activeSessionMode = "onboarding"
        } else if let newSessionID = sessionId, !newSessionID.isEmpty {
            selectedSessionID = newSessionID
            if voiceKind == .listening {
                listeningSessionID = newSessionID
                activeSessionMode = "listening_record"
            } else {
                activeSessionMode = "companion"
            }
        }

        guard let covered else { return }
        let oldSet = Set(archiveCoveredTopics)
        let newly = Set(covered).subtracting(oldSet).intersection(Self.archiveAllTopics)
        archiveCoveredTopics = covered
        if !suppressTip,
           !skipNextArchiveCoverageTip,
           let first = Self.archiveAllTopics.first(where: { newly.contains($0) }) {
            presentArchiveCoverageTip(for: first)
        }
        skipNextArchiveCoverageTip = false
    }

    private func appendAssistantChunk(_ chunk: String) {
        guard let idx = messages.indices.last else { return }
        messages[idx].content += chunk
        messages[idx].streaming = true
    }

    private func replaceStreamingAssistant(with content: String) {
        guard let idx = messages.indices.last else { return }
        messages[idx].content = content
        messages[idx].streaming = false
    }

    private func finishStreamingMessage() {
        isStreaming = false
        if let idx = messages.indices.last {
            messages[idx].streaming = false
        }
    }

    private func reloadCurrentSessionIfPossible() async {
        guard aiMode == .companion else { return }
        guard let selectedSessionID, !selectedSessionID.isEmpty else { return }
        await selectSession(selectedSessionID)
    }

    // MARK: - History management

    private func deleteSessionFromHistory(_ sessionID: String) async {
        do {
            _ = try await store.conversationService.deleteSession(sessionID)
            sessions.removeAll { $0.sessionId == sessionID }
            if selectedSessionID == sessionID {
                await startNewConversation(clearDraft: false)
            }
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func clearAllSessionsFromHistory() async {
        do {
            _ = try await store.conversationService.clearAllSessions()
            store.resetOnboardingProgressAfterHistoryClear()
            sessions.removeAll()
            await startNewConversation(clearDraft: false)
            didApplyDefaultMode = false
            await applyDefaultModeIfNeeded()
            if aiMode == .companion {
                await loadSessions(selecting: nil)
            } else if aiMode == .archive {
                await loadArchiveSession()
            }
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    // MARK: - Draft persistence (companion)

    private static let companionDraftKey = "harmonix_draft_companion"

    private func persistCompanionDraft(_ text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty {
            UserDefaults.standard.removeObject(forKey: Self.companionDraftKey)
        } else {
            UserDefaults.standard.set(text, forKey: Self.companionDraftKey)
        }
    }

    private func restoreCompanionDraft() {
        guard draft.isEmpty,
              let saved = UserDefaults.standard.string(forKey: Self.companionDraftKey),
              !saved.isEmpty else { return }
        draft = saved
    }

    private func displayTitle(for detail: ConversationSessionDetailResponse) -> String {
        if let title = detail.title?.trimmingCharacters(in: .whitespacesAndNewlines), !title.isEmpty {
            return title
        }
        switch detail.mode {
        case "onboarding":
            return "认识真实的你"
        case "listening_record":
            return "倾听记录"
        default:
            return "助手陪伴对话"
        }
    }

    private func detailSubtitle(for detail: ConversationSessionDetailResponse) -> String {
        let modeText: String
        switch detail.mode {
        case "onboarding":
            modeText = "建档历史"
        case "listening_record":
            modeText = "倾听记录历史"
        default:
            modeText = "陪伴历史"
        }
        if detail.turns.isEmpty {
            return "这是当前选中的 \(modeText)，还没有可展示的消息。"
        }
        return "当前查看 \(modeText)，共 \(detail.turns.count) 条消息。"
    }

    private func scrollConversationToBottom(using proxy: ScrollViewProxy, animated: Bool = true) {
        let action = {
            proxy.scrollTo("conversation-bottom", anchor: .bottom)
        }

        if animated {
            withAnimation(.easeOut(duration: 0.22)) {
                action()
            }
        } else {
            action()
        }
    }
}
