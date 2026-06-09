import SwiftUI

struct UnifiedChatView: View {
    @Bindable var store: AppStore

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
    // C2: structured profile summary + recent cognitive updates shown above the chat.
    @State private var relationshipProfile: RelationshipProfileResponse?
    @State private var recentUpdates: [TraitRefreshCandidateItem] = []
    @State private var showCompanionVoice = false
    @State private var showListeningVoice = false
    @FocusState private var inputFocused: Bool

    var body: some View {
        NavigationStack {
            ZStack {
                LinearGradient(
                    colors: [HXColor.pageBackground, HXColor.pageBackground.opacity(0.8)],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
                .ignoresSafeArea()

                VStack(spacing: 14) {
                    topBar
                    profileSummaryCard
                    conversationCard
                    composerSection
                }
                .padding(.horizontal, 16)
                .padding(.top, 10)
                .padding(.bottom, 12)
            }
            .toolbar(.hidden, for: .navigationBar)
            .contentShape(Rectangle())
            .onTapGesture {
                inputFocused = false
            }
            .fullScreenCover(isPresented: $showCompanionVoice) {
                VoiceChatView(store: store, companionSessionID: voiceEntrySessionID, initialMode: .companion)
            }
            .fullScreenCover(isPresented: $showListeningVoice) {
                VoiceChatView(store: store, initialMode: .listeningRecord)
            }
        }
        .task {
            // Consume any session handoff (e.g. from a voice session) set before this
            // view became active, so we open directly on the latest written session.
            let pending = store.pendingSessionID
            store.pendingSessionID = nil
            await loadSessions(selecting: pending)
        }
        .task {
            await loadProfileSummary()
        }
        .onChange(of: store.pendingSessionID) { _, newValue in
            if let sessionID = newValue {
                store.pendingSessionID = nil
                Task { await loadSessions(selecting: sessionID) }
            }
        }
        .onAppear {
            // Re-fetch the current session on reappear (tab switch / pop back) so turns
            // added elsewhere (e.g. a voice session) show without a manual refresh.
            Task { await reloadCurrentSessionIfPossible() }
        }
    }

    private var topBar: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(title)
                        .font(.system(size: 28, weight: .bold, design: .rounded))
                        .foregroundStyle(HXColor.textPrimary)

                    Text(subtitle)
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(2)
                }

                Spacer(minLength: 12)

                Button {
                    showCompanionVoice = true
                } label: {
                    Label("通话", systemImage: "phone.connection.fill")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(HXColor.surfaceGlassSecondary, in: Capsule())
                        .overlay(
                            Capsule()
                                .stroke(HXColor.glassStroke, lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    insightPill(title: activeSessionBadgeTitle, value: activeSessionBadgeValue)
                    insightPill(title: "历史会话", value: "\(sessions.count)")
                    insightPill(title: "当前消息", value: "\(messages.count)")
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(HXColor.surfaceGlassPrimary, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
    }

    // MARK: - C2: structured profile summary

    private var profileSummaryCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center) {
                Text("婚恋档案摘要")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(HXColor.textPrimary)
                Spacer(minLength: 8)
                NavigationLink {
                    ImprovementPlanView(store: store)
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: "chart.line.uptrend.xyaxis")
                            .font(.system(size: 12, weight: .bold))
                        Text("提升计划")
                            .font(.system(size: 13, weight: .semibold))
                    }
                    .foregroundStyle(HXColor.accent)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(HXColor.surfaceGlassSecondary, in: Capsule())
                    .overlay(Capsule().stroke(HXColor.glassStroke, lineWidth: 1))
                }
                .buttonStyle(.plain)
            }

            if hasSummaryContent, let profile = relationshipProfile {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(alignment: .top, spacing: 10) {
                        summaryTagGroup(title: "我理解的你", tags: profile.selfProfile)
                        summaryTagGroup(title: "理想对象", tags: profile.idealPartnerProfile)
                        summaryTagGroup(title: "婚恋优先级", tags: profile.relationshipPriorities)
                    }
                    .padding(.vertical, 2)
                }
            } else {
                Text("完成档案建立后，这里会展示你的结构化画像，而不只是会话统计。")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
            }

            if let latest = recentUpdates.first {
                recentUpdateRow(latest: latest, moreCount: max(0, recentUpdates.count - 1))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(HXColor.surfaceGlassPrimary, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
    }

    private func summaryTagGroup(title: String, tags: [String]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title)
                .font(.caption2.weight(.semibold))
                .foregroundStyle(HXColor.textTertiary)
            if tags.isEmpty {
                Text("待补充")
                    .font(.caption.weight(.medium))
                    .foregroundStyle(HXColor.textTertiary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(HXColor.surfaceGlassSecondary, in: Capsule())
            } else {
                HStack(spacing: 6) {
                    ForEach(Array(tags.prefix(3)), id: \.self) { tag in
                        Text(tag)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(HXColor.textPrimary)
                            .lineLimit(1)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .background(HXColor.surfaceGlassSecondary, in: Capsule())
                            .overlay(Capsule().stroke(HXColor.glassStroke, lineWidth: 1))
                    }
                }
            }
        }
        .frame(minWidth: 120, alignment: .leading)
    }

    private func recentUpdateRow(latest: TraitRefreshCandidateItem, moreCount: Int) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Image(systemName: "sparkles")
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(HXColor.accent)
                .padding(.top, 1)
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    Text("最近认知更新")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(HXColor.textTertiary)
                    if moreCount > 0 {
                        Text("+\(moreCount)")
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(HXColor.accent)
                    }
                }
                Text(recentUpdateText(latest))
                    .font(.caption.weight(.medium))
                    .foregroundStyle(HXColor.textSecondary)
                    .lineLimit(2)
            }
            Spacer(minLength: 0)
        }
        .padding(.top, 2)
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

    private var conversationCard: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 12) {
                    if let continuationHintText {
                        continuationHintCard(text: continuationHintText)
                    }

                    if isLoadingConversation {
                        ProgressView("正在加载对话…")
                            .tint(HXColor.textSecondary)
                            .frame(maxWidth: .infinity, alignment: .center)
                            .padding(.vertical, 24)
                    } else if messages.isEmpty {
                        VStack(alignment: .leading, spacing: 8) {
                            Text(emptyTitle)
                                .font(.system(size: 20, weight: .bold, design: .rounded))
                                .foregroundStyle(HXColor.textPrimary)

                            Text(emptySubtitle)
                                .font(.subheadline)
                                .foregroundStyle(HXColor.textSecondary)
                                .lineSpacing(2)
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
                .padding(.horizontal, 6)
                .padding(.vertical, 14)
            }
            .onAppear {
                scrollConversationToBottom(using: proxy, animated: false)
            }
            .onChange(of: messages.count) { _, _ in
                scrollConversationToBottom(using: proxy)
            }
            .refreshable {
                await reloadCurrentSessionIfPossible()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 26, style: .continuous)
                .fill(HXColor.surfaceGlassPrimary)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 26, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
    }

    private var composerSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 10) {
                HStack(spacing: 8) {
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
                }
                .frame(maxWidth: .infinity)
                .padding(.horizontal, 14)
                .frame(height: 48)
                .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(HXColor.cardStroke, lineWidth: 1)
                )

                Button {
                    showListeningVoice = true
                } label: {
                    Image(systemName: "waveform")
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                        .frame(width: 46, height: 46)
                        .background(HXColor.surfaceGlassSecondary, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 16, style: .continuous)
                                .stroke(HXColor.glassStroke, lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)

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

            Button {
                startNewConversation()
            } label: {
                Text("开始新对话")
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(HXColor.textSecondary)
                    .padding(.horizontal, 4)
            }
            .buttonStyle(.plain)
        }
    }

    private var emptyTitle: String {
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
    }

    private var emptySubtitle: String {
        if selectedSessionID == nil {
            return "这里承载你和 AI 的长期对话。可以直接打字，也可以从右侧语音入口进入实时交流。"
        }
        if activeSessionMode == "onboarding" || activeSessionMode == "listening_record" {
            return "这里保留历史查看；发送新消息会开始新的陪伴对话。"
        }
        return "你可以继续发送文字，完整历史会持续保留在这里。"
    }

    private var composerPlaceholder: String {
        if activeSessionMode == "onboarding" || activeSessionMode == "listening_record" {
            return "发新消息会开始新的陪伴对话…"
        }
        return "把你现在最真实的想法发给我…"
    }

    private var continuationHintText: String? {
        switch activeSessionMode {
        case "onboarding":
            return "你现在查看的是 onboarding 历史。这里保留的是你建立婚恋档案的过程，新消息会开启新的陪伴对话。"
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
                Spacer(minLength: 40)
                Text(msg.content)
                    .font(.system(size: 17, weight: .semibold, design: .rounded))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 11)
                    .background(HXColor.accentGradient, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                    .shadow(color: HXColor.accent.opacity(0.28), radius: 8, x: 0, y: 4)
            } else {
                Text(msg.content)
                    .font(.system(size: 17, weight: .medium, design: .rounded))
                    .foregroundStyle(HXColor.textPrimary)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 11)
                    .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 18, style: .continuous)
                            .stroke(HXColor.cardStroke, lineWidth: 1)
                    )
                    .shadow(color: HXColor.cardShadow, radius: 6, x: 0, y: 3)
                Spacer(minLength: 40)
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

    private func loadProfileSummary() async {
        // C2: load the structured profile + recent cognitive updates for the AI Tab
        // summary. Both are non-critical; failures degrade gracefully to the
        // "档案建立后展示" empty state without surfacing an error alert.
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
            let stream = try store.companionService.streamChat(message: text, sessionID: streamSessionIDForSend)
            for try await event in stream {
                switch event {
                case let .delta(chunk):
                    appendAssistantChunk(chunk)
                case let .meta(meta):
                    if let newSessionID = meta.sessionId, !newSessionID.isEmpty {
                        selectedSessionID = newSessionID
                        activeSessionMode = "companion"
                    }
                case .done:
                    finishStreamingMessage()
                case let .error(message):
                    replaceStreamingAssistant(with: message)
                    finishStreamingMessage()
                }
            }
            finishStreamingMessage()
            await reloadCurrentSessionIfPossible()
            await loadSessions(selecting: selectedSessionID)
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
        guard let selectedSessionID, !selectedSessionID.isEmpty else { return }
        await selectSession(selectedSessionID)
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

    private var activeSessionBadgeTitle: String {
        switch activeSessionMode {
        case "onboarding":
            return "当前视角"
        case "listening_record":
            return "当前视角"
        default:
            return "对话模式"
        }
    }

    private var activeSessionBadgeValue: String {
        switch activeSessionMode {
        case "onboarding":
            return "档案建立"
        case "listening_record":
            return "倾听沉淀"
        default:
            return "长期陪伴"
        }
    }

    private func insightPill(title: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(.caption2)
                .foregroundStyle(HXColor.textTertiary)
            Text(value)
                .font(.caption.weight(.semibold))
                .foregroundStyle(HXColor.textPrimary)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(HXColor.surfaceGlassSecondary, in: Capsule())
        .overlay(
            Capsule()
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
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
