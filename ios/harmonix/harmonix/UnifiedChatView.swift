import SwiftUI

struct UnifiedChatView: View {
    @Bindable var store: AppStore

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
    @State private var subtitle = "把想说的话留在这里，语音页只负责实时交流。"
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

    @State private var presentedVoice: PresentedVoice?
    @State private var showHistory = false
    @FocusState private var inputFocused: Bool

    private enum PresentedVoice: Identifiable {
        case companion(sessionID: String?)
        case listening
        case archive

        var id: String {
            switch self {
            case .companion: return "companion"
            case .listening: return "listening"
            case .archive: return "archive"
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
                    case .archive, .companion:
                        if aiMode == .companion {
                            profileSummaryStrip
                            quickSwitcher
                        } else if archiveCanExtract {
                            archiveExtractStrip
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
            .fullScreenCover(item: $presentedVoice) { voice in
                switch voice {
                case let .companion(sessionID):
                    VoiceChatView(store: store, companionSessionID: sessionID, initialMode: .companion)
                case .listening:
                    VoiceChatView(store: store, initialMode: .listeningRecord)
                case .archive:
                    VoiceChatView(
                        store: store,
                        initialMode: .onboarding,
                        entryContext: .onboarding(openingMessage: nil)
                    )
                }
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
            Task { await handleModeChange(newMode) }
        }
        .onAppear {
            Task { await reloadCurrentSurfaceIfPossible() }
        }
        .onChange(of: store.hasCompletedOnboarding) { _, complete in
            // Only auto-route when user has not manually switched yet this visit
            // and we still sit on the pre-default mode path after a profile sync.
            guard !didApplyDefaultMode else { return }
            aiMode = AITabRouting.defaultMode(archiveComplete: complete)
        }
    }

    // MARK: - Header

    private var headerBar: some View {
        HXChatNavBar(headerTitle) {
            HStack(spacing: HXSpacing.sm) {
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

                    Button {
                        openVoiceForCurrentMode()
                    } label: {
                        HStack(spacing: 5) {
                            Image(systemName: "phone.connection.fill")
                                .font(.system(size: 12, weight: .bold))
                            Text("通话")
                                .font(.system(size: 13, weight: .semibold))
                        }
                        .foregroundStyle(HXColor.textPrimary)
                        .padding(.horizontal, 13)
                        .padding(.vertical, 8)
                        .background(HXColor.cardBackground, in: Capsule(style: .continuous))
                        .shadow(color: HXColor.cardShadow.opacity(0.5), radius: 6, x: 0, y: 3)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var headerTitle: String {
        switch aiMode {
        case .archive: return "完善档案"
        case .companion: return title
        case .plan: return "吸引力提升"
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
                    Text(mode.title)
                        .font(.system(size: 13, weight: .semibold))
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

    // MARK: - Archive extract affordance (no permanent dimension checklist)

    private var archiveExtractStrip: some View {
        Text("档案已够提炼，可以说「帮我整理画像」继续")
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(HXColor.accent)
            .padding(.horizontal, HXSpacing.lg)
            .padding(.vertical, 4)
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func presentArchiveCoverageTip(for topicKey: String) {
        let label = Self.archiveTopicLabels[topicKey] ?? topicKey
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
            return "\(traitKeyLabel(item.traitKey)): \(value)"
        }
        if let number = item.proposedValueNumber {
            return "\(traitKeyLabel(item.traitKey)): \(String(format: "%.0f%%", max(0, min(number, 1)) * 100))"
        }
        return traitKeyLabel(item.traitKey)
    }

    private func traitKeyLabel(_ key: String) -> String {
        let map: [String: String] = [
            "attachment": "依恋风格",
            "extroversion": "性格倾向",
            "communication": "沟通风格",
            "values": "价值观",
            "marriage_priority": "婚恋优先级",
            "love_language": "爱的语言",
            "conflict_style": "冲突处理",
            "financial": "金钱观",
        ]
        return map[key.lowercased()] ?? key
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

                    TextField(
                        "",
                        text: $draft,
                        prompt: Text(composerPlaceholder)
                            .font(.system(size: 17, weight: .medium))
                            .foregroundStyle(HXColor.textTertiary)
                    )
                    .textFieldStyle(.plain)
                    .font(.system(size: 17, weight: .medium))
                    .foregroundStyle(HXColor.textPrimary)
                    .tint(HXColor.accent)
                    .focused($inputFocused)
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

                if aiMode == .companion {
                    Button {
                        presentedVoice = .listening
                    } label: {
                        Image(systemName: "waveform")
                            .font(.system(size: 18, weight: .semibold))
                            .foregroundStyle(HXColor.textPrimary)
                            .frame(width: 46, height: 46)
                            .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                            .shadow(color: HXColor.cardShadow.opacity(0.5), radius: 7, x: 0, y: 3)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("倾听记录")
                }

                Button {
                    Task { await sendMessage() }
                } label: {
                    Image(systemName: isStreaming ? "ellipsis" : "arrow.up")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 46, height: 46)
                        .background(HXColor.accentGradient, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .shadow(color: HXColor.accent.opacity(0.3), radius: 8, x: 0, y: 4)
                }
                .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isStreaming || isLoadingConversation)
            }
<<<<<<< Updated upstream

            HStack {
                Button {
                    startNewConversation()
                } label: {
                    Text("开始新对话")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(HXColor.textSecondary)
                        .padding(.horizontal, 4)
                }
                .buttonStyle(.plain)

                Spacer()

                Label("对话仅你与 AI 可见", systemImage: "lock.fill")
                    .font(.caption2.weight(.medium))
                    .foregroundStyle(HXColor.textTertiary)
            }
=======
>>>>>>> Stashed changes
        }
        .padding(.horizontal, HXSpacing.lg)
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
                return "这是你的 onboarding 成长记录"
            }
            if activeSessionMode == "listening_record" {
                return "这是你的倾听记录历史"
            }
            return "这个会话里还没有消息"
        case .plan:
            return ""
        }
    }

    private var emptySubtitle: String {
        switch aiMode {
        case .archive:
            return "我会围绕工作、理想关系、矛盾处理等六个方面引导你，把真实的你说清楚。"
        case .companion:
            if selectedSessionID == nil {
                return "这里承载你和 AI 的长期对话。可以直接打字，也可以从右侧语音入口进入实时交流。"
            }
            if activeSessionMode == "onboarding" || activeSessionMode == "listening_record" {
                return "这里保留历史查看；发送新消息会开始新的陪伴对话。"
            }
            return "你可以继续发送文字，完整历史会持续保留在这里。"
        case .plan:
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
            return "把你现在最真实的想法发给我…"
        case .plan:
            return ""
        }
    }

    private var continuationHintText: String? {
        guard aiMode == .companion else { return nil }
        switch activeSessionMode {
        case "onboarding":
            return "你现在查看的是 onboarding 历史。新消息会开启新的陪伴对话。"
        case "listening_record":
            return "你现在查看的是倾听记录历史。语音页负责实时交流，这里负责沉淀真正需要回看的内容。"
        default:
            return nil
        }
    }

    private var voiceEntrySessionID: String? {
        activeSessionMode == "companion" ? selectedSessionID : nil
    }

    private var streamSessionIDForSend: String? {
        activeSessionMode == "companion" ? selectedSessionID : nil
    }

    private func bubble(_ msg: ChatMessage) -> some View {
        HStack {
            if msg.role == "user" {
                Spacer(minLength: 44)
                Text(msg.content)
                    .font(.system(size: 16.5, weight: .regular))
                    .foregroundStyle(HXColor.userBubbleText)
                    .lineSpacing(3)
                    .hxChatBubble(isUser: true)
            } else {
                Text(msg.content)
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
        case .plan:
            break
        }
    }

    private func openVoiceForCurrentMode() {
        // Product default for「通话」/语音助手: companion (陪聊), not listening/onboarding.
        // Archive tab still opens companion; incomplete-archive steering lives in companion prompts.
        // Explicit「倾听记录」entry remains via presentedVoice = .listening.
        switch aiMode {
        case .archive, .companion:
            presentedVoice = .companion(sessionID: voiceEntrySessionID)
        case .plan:
            break
        }
    }

    private func reloadCurrentSurfaceIfPossible() async {
        switch aiMode {
        case .archive:
            await loadArchiveSession()
        case .companion:
            await reloadCurrentSessionIfPossible()
        case .plan:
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
            subtitle = "围绕六个领域补齐匹配档案"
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
                startNewConversation(clearDraft: false)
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
                startNewConversation(clearDraft: false)
            } else {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func isConversationNotFoundError(_ error: Error) -> Bool {
        let raw = error.localizedDescription
        return raw.contains("404") && raw.contains("CONVERSATION_SESSION_NOT_FOUND")
    }

    private func startNewConversation(clearDraft: Bool = true) {
        selectionGeneration += 1
        selectedSessionID = nil
        activeSessionMode = "companion"
        messages.removeAll()
        title = "AI 陪伴对话"
        subtitle = "这里负责长期聊天和关系梳理，语音页只负责实时交流。"
        if clearDraft {
            draft = ""
        }
    }

    private func sendMessage() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !isStreaming else { return }

        inputFocused = false
        draft = ""
        isStreaming = true
        messages.append(ChatMessage(role: "user", content: text))
        messages.append(ChatMessage(role: "assistant", content: "", streaming: true))

        do {
            let stream: AsyncThrowingStream<StreamEvent, Error>
            switch aiMode {
            case .archive:
                stream = try store.onboardService.streamChat(message: text, sessionID: archiveSessionID)
            case .companion:
                stream = try store.companionService.streamChat(message: text, sessionID: streamSessionIDForSend)
            case .plan:
                isStreaming = false
                return
            }

            for try await event in stream {
                switch event {
                case let .delta(chunk):
                    appendAssistantChunk(chunk)
                case let .meta(meta):
                    if aiMode == .archive {
                        if let newSessionID = meta.sessionId, !newSessionID.isEmpty {
                            archiveSessionID = newSessionID
                            selectedSessionID = newSessionID
                        }
                        if let covered = meta.coveredTopics {
                            let oldSet = Set(archiveCoveredTopics)
                            let newly = Set(covered).subtracting(oldSet)
                                .intersection(Self.archiveAllTopics)
                            archiveCoveredTopics = covered
                            if !skipNextArchiveCoverageTip,
                               let first = Self.archiveAllTopics.first(where: { newly.contains($0) }) {
                                presentArchiveCoverageTip(for: first)
                            }
                            skipNextArchiveCoverageTip = false
                        }
                        if let canExtract = meta.canExtract {
                            archiveCanExtract = canExtract
                        }
                        activeSessionMode = "onboarding"
                    } else if let newSessionID = meta.sessionId, !newSessionID.isEmpty {
                        selectedSessionID = newSessionID
                        activeSessionMode = "companion"
                        if let covered = meta.coveredTopics {
                            let oldSet = Set(archiveCoveredTopics)
                            let newly = Set(covered).subtracting(oldSet)
                                .intersection(Self.archiveAllTopics)
                            archiveCoveredTopics = covered
                            if !skipNextArchiveCoverageTip,
                               let first = Self.archiveAllTopics.first(where: { newly.contains($0) }) {
                                presentArchiveCoverageTip(for: first)
                            }
                            skipNextArchiveCoverageTip = false
                        }
                    }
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
                // Keep local transcript; refresh coverage from session if needed.
                if archiveCoveredTopics.isEmpty {
                    await loadArchiveSession()
                }
            }
        } catch {
            replaceStreamingAssistant(with: "AI 暂时不可用，请稍后重试")
            finishStreamingMessage()
            store.errorMessage = error.localizedDescription
        }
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
                startNewConversation(clearDraft: false)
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
            startNewConversation(clearDraft: false)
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
            return "AI 倾听记录"
        default:
            return "AI 陪伴对话"
        }
    }

    private func detailSubtitle(for detail: ConversationSessionDetailResponse) -> String {
        let modeText: String
        switch detail.mode {
        case "onboarding":
            modeText = "onboarding 历史"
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
