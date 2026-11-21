import SwiftUI

private struct RelationshipMessage: Identifiable {
    let id: String
    let role: String
    var text: String
    var streaming: Bool
    var read: Bool = false
}

/// D2: a single heartbeat AI-toolbox tool. Each tool maps to a backend
/// `intent` and, when tapped, fills the composer draft only — it never
/// auto-sends. The AI stays a sidecar.
private struct HeartbeatTool: Identifiable {
    let id: String      // backend intent value
    let title: String
    let icon: String
}

/// Soft next-step chips for the matched-user workspace (dialogue / status /
/// task guidance from the PRD). They only open AI draft intents.
private struct HeartbeatNextStep: Identifiable {
    let id: String
    let title: String
    let intent: String
}

struct RelationshipChatView: View {
    @Bindable var store: AppStore
    var preselectedMatchID: Int? = nil

    private let relativeTimeFormatter: RelativeDateTimeFormatter = {
        let formatter = RelativeDateTimeFormatter()
        formatter.unitsStyle = .short
        return formatter
    }()

    private let iso8601Formatter = ISO8601DateFormatter()

    // D2: full toolbox — 开场白 / 回复 / 冷场急救 / 约会建议 / 关系推进建议.
    private let tools: [HeartbeatTool] = [
        HeartbeatTool(id: "opening", title: "开场白", icon: "text.bubble"),
        HeartbeatTool(id: "reply", title: "回复", icon: "arrowshape.turn.up.left"),
        HeartbeatTool(id: "repair", title: "冷场急救", icon: "bolt.heart"),
        HeartbeatTool(id: "date_idea", title: "约会建议", icon: "calendar.badge.plus"),
        HeartbeatTool(id: "relationship_advice", title: "关系推进建议", icon: "arrow.up.heart"),
    ]

    @State private var isLoading = false
    @State private var isSending = false
    @State private var isLoadingSession = false
    @State private var matches: [HeartbeatMatchItem] = []
    @State private var selectedMatchID: Int?
    @State private var draft = ""
    @State private var messages: [RelationshipMessage] = []
    // D2: which tool intent is currently generating (nil when idle).
    @State private var generatingIntent: String?
    // Chat coaching: polishing the user's current draft via /chat/suggest.
    @State private var isPolishing = false
    @FocusState private var inputFocused: Bool

    var body: some View {
        NavigationStack {
            VStack(spacing: HXSpacing.md) {
                workspaceOverview
                matchSelector
                chatList
                suggestionRow
                composer
            }
            .padding(.horizontal, HXSpacing.md)
            .padding(.top, HXSpacing.sm)
            .background(HXColor.pageBackground)
            .navigationTitle("心动")
            .navigationBarTitleDisplayMode(.inline)
            .task {
                await loadHeartbeatMatches()
            }
            .onChange(of: store.selectedMainTab) { _, tab in
                if tab == .heartbeat {
                    Task { await loadHeartbeatMatches() }
                }
            }
        }
    }

    private var workspaceOverview: some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            Text("和真实的人慢慢靠近")
                .hxHeadline()

            Text("双方确认后的私人空间：真实对话、关系状态与 助手辅助草稿。助手不会替你发送，也不会伪装成对方。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)

            HStack(spacing: HXSpacing.sm) {
                overviewChip(title: "心动对象", value: "\(matches.count)")
                overviewChip(title: "关系状态", value: selectedMatch == nil ? "待选择" : "心动中")
            }

            if let match = selectedMatch {
                VStack(alignment: .leading, spacing: 6) {
                    Text(peerDisplayName(match))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text(statusSummary(for: match))
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(2)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 2)

                nextStepRow

                HStack(spacing: HXSpacing.sm) {
                    Button("成功结束") {
                        Task { await endHeartbeat(reason: "success") }
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                    Button("我退出") {
                        Task { await endHeartbeat(reason: "exit") }
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                }
            }
        }
        .hxCard()
    }

    /// Deterministic next-step prompts for the matched-user workspace.
    /// These only trigger AI draft intents — they never change match status.
    private var nextStepRow: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("下一步（建议，非匹配状态）")
                .font(.caption2)
                .foregroundStyle(HXColor.textTertiary)

            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(nextSteps) { step in
                        Button {
                            Task { await generateSuggestion(step.intent) }
                        } label: {
                            Text(step.title)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(HXColor.textPrimary)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 7)
                                .background(HXColor.cardBackgroundMuted, in: Capsule())
                        }
                        .buttonStyle(.plain)
                        .disabled(selectedMatchID == nil || generatingIntent != nil)
                    }
                }
            }
            .scrollIndicators(.hidden)
        }
    }

    private var matchSelector: some View {
        Group {
            if isLoading {
                ProgressView("加载心动对象...")
                    .frame(maxWidth: .infinity)
            } else if matches.isEmpty {
                HXEmptyState(
                    systemImage: "heart.text.square",
                    title: "暂无心动对象",
                    message: "当双方确认后，这里会出现关系推进工作台。"
                )
            } else {
                ScrollView(.horizontal) {
                    HStack(spacing: 8) {
                        ForEach(matches) { match in
                            Button {
                                Task { await selectMatch(match.id) }
                            } label: {
                                Text(match.peerNickname?.isEmpty == false ? match.peerNickname ?? "对象 \(match.peerUserId)" : "对象 \(match.peerUserId)")
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(selectedMatchID == match.id ? HXColor.inverseTextPrimary : HXColor.textPrimary)
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 8)
                                    .background(
                                        selectedMatchID == match.id
                                            ? HXColor.accent
                                            : HXColor.cardBackground,
                                        in: Capsule()
                                    )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .scrollIndicators(.hidden)
            }
        }
    }

    private var chatList: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 10) {
                    if selectedMatchID == nil, !matches.isEmpty {
                        Text("请选择一个心动对象，先整理你真正想发给对方的话")
                            .font(.subheadline)
                            .foregroundStyle(HXColor.textSecondary)
                    }

                    if isLoadingSession {
                        ProgressView("加载消息中...")
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 20)
                    }

                    ForEach(messages) { message in
                        messageBubble(message)
                        .id(message.id)
                    }
                }
                .padding(.vertical, 12)
            }
            .mask(
                GeometryReader { geo in
                    LinearGradient(
                        stops: [
                            .init(color: .white.opacity(0.15), location: 0),
                            .init(color: .white, location: min(36 / max(geo.size.height, 1), 1)),
                            .init(color: .white, location: 1)
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                }
            )
            .onChange(of: messages.count) { _, _ in
                if let last = messages.last {
                    withAnimation(.easeOut(duration: 0.2)) {
                        proxy.scrollTo(last.id, anchor: .bottom)
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(HXColor.surfaceGlassPrimary, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
    }

    private var suggestionRow: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("助手工具箱 · 只写入草稿，不会替你发送")
                .font(.caption2)
                .foregroundStyle(HXColor.textTertiary)

            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    polishChip
                    ForEach(tools) { tool in
                        Button {
                            Task { await generateSuggestion(tool.id) }
                        } label: {
                            HStack(spacing: 4) {
                                if generatingIntent == tool.id {
                                    ProgressView()
                                        .scaleEffect(0.7)
                                } else {
                                    Image(systemName: tool.icon)
                                        .font(.caption2.weight(.bold))
                                }
                                Text(tool.title)
                            }
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(HXColor.accent)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 7)
                            .background(HXColor.accentSoftFill, in: Capsule())
                            .overlay(Capsule().stroke(HXColor.accent.opacity(0.25), lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                        .disabled(selectedMatchID == nil || generatingIntent != nil)
                    }
                }
            }
            .scrollIndicators(.hidden)
        }
    }

    private var composer: some View {
        HStack(spacing: 8) {
            IMESafeChatTextField(
                text: $draft,
                placeholder: "输入要发给对方的消息...",
                isFocused: $inputFocused,
                isSubmitEnabled: selectedMatchID != nil
                    && !isSending
                    && !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ) {
                Task { await send() }
            }
                .padding(.horizontal, 12)
                .frame(height: 44)
                .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .onChange(of: draft) { _, newValue in
                    if let id = selectedMatchID {
                        saveDraft(newValue, for: id)
                    }
                }

            Button {
                Task { await send() }
            } label: {
                Text(isSending ? "..." : "发送")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HXColor.inverseTextPrimary)
                    .frame(width: 58, height: 44)
                    .background(HXColor.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .buttonStyle(.plain)
            .disabled(selectedMatchID == nil || isSending || draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
        .padding(.bottom, 6)
    }

    private var selectedMatch: HeartbeatMatchItem? {
        guard let selectedMatchID else { return nil }
        return matches.first { $0.id == selectedMatchID }
    }

    private var nextSteps: [HeartbeatNextStep] {
        if messages.isEmpty {
            return [
                HeartbeatNextStep(id: "opening", title: "写开场白", intent: "opening"),
                HeartbeatNextStep(id: "date", title: "约会建议", intent: "date_idea"),
            ]
        }
        let hasPeer = messages.contains { $0.role == "peer" }
        if !hasPeer {
            return [
                HeartbeatNextStep(id: "followup", title: "跟进一句", intent: "reply"),
                HeartbeatNextStep(id: "repair", title: "冷场急救", intent: "repair"),
            ]
        }
        return [
            HeartbeatNextStep(id: "reply", title: "帮我回复", intent: "reply"),
            HeartbeatNextStep(id: "date", title: "约会建议", intent: "date_idea"),
            HeartbeatNextStep(id: "advance", title: "关系推进", intent: "relationship_advice"),
        ]
    }

    private func peerDisplayName(_ match: HeartbeatMatchItem) -> String {
        let nick = (match.peerNickname ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return nick.isEmpty ? "对象 \(match.peerUserId)" : nick
    }

    private func statusSummary(for match: HeartbeatMatchItem) -> String {
        let preview = (match.lastMessage ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if preview.isEmpty {
            return "状态：心动中 · 还没有消息，可以从开场白开始"
        }
        if let raw = match.lastMessageAt, !raw.isEmpty {
            return "状态：心动中 · 最近：\(preview)（\(relativeTimeText(from: raw))）"
        }
        return "状态：心动中 · 最近：\(preview)"
    }

    private func endHeartbeat(reason: String) async {
        guard let matchID = selectedMatchID else { return }
        do {
            _ = try await store.heartbeatService.endHeartbeat(matchID: matchID, reason: reason)
            await loadHeartbeatMatches()
            await store.refreshHeartbeatState()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func loadHeartbeatMatches() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let response = try await store.heartbeatService.listMatches()
            // Product: only one 心动对象 — keep the first (server also limits to 1).
            matches = Array(response.matches.prefix(1))
            store.setHasHeartbeat(!matches.isEmpty)

            if let preferred = preselectedMatchID,
               response.matches.contains(where: { $0.id == preferred }) {
                await selectMatch(preferred)
                return
            }

            if let current = selectedMatchID, response.matches.contains(where: { $0.id == current }) {
                await selectMatch(current)
                return
            }
            if let first = response.matches.first {
                await selectMatch(first.id)
            } else {
                selectedMatchID = nil
                messages = []
            }
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func selectMatch(_ matchID: Int) async {
        selectedMatchID = matchID
        draft = loadDraft(for: matchID)
        await loadMessages(matchID: matchID)
    }

    private func loadMessages(matchID: Int) async {
        isLoadingSession = true
        defer { isLoadingSession = false }
        do {
            let response = try await store.heartbeatService.listMessages(matchID: matchID)
            messages = response.messages.map { item in
                RelationshipMessage(
                    id: "heartbeat-\(item.id)",
                    role: item.senderUserId == store.currentUserID ? "user" : "peer",
                    text: item.content,
                    streaming: false,
                    read: item.readAt != nil
                )
            }
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func send() async {
        guard !isSending,
              let matchID = selectedMatchID else { return }

        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }

        isSending = true
        draft = ""

        do {
            let response = try await store.heartbeatService.sendMessage(matchID: matchID, content: text)
            messages.append(message(from: response.message))
            clearDraft(for: matchID)
            await loadHeartbeatMatches()
        } catch {
            // Restore the unsent draft so the user doesn't lose it on failure.
            draft = text
            store.errorMessage = error.localizedDescription
        }

        isSending = false
    }

    // MARK: - Draft persistence (per match)

    private func draftKey(for matchID: Int) -> String {
        "harmonix_draft_heartbeat_\(matchID)"
    }

    private func saveDraft(_ text: String, for matchID: Int) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty {
            UserDefaults.standard.removeObject(forKey: draftKey(for: matchID))
        } else {
            UserDefaults.standard.set(text, forKey: draftKey(for: matchID))
        }
    }

    private func loadDraft(for matchID: Int) -> String {
        UserDefaults.standard.string(forKey: draftKey(for: matchID)) ?? ""
    }

    private func clearDraft(for matchID: Int) {
        UserDefaults.standard.removeObject(forKey: draftKey(for: matchID))
    }

    @ViewBuilder private var polishChip: some View {
        if !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            Button {
                Task { await polishDraft() }
            } label: {
                HStack(spacing: 4) {
                    if isPolishing {
                        ProgressView().scaleEffect(0.7)
                    } else {
                        Image(systemName: "wand.and.stars")
                            .font(.caption2.weight(.bold))
                    }
                    Text("润色草稿")
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(HXColor.inverseTextPrimary)
                .padding(.horizontal, 10)
                .padding(.vertical, 7)
                .background(HXColor.accent, in: Capsule())
            }
            .buttonStyle(.plain)
            .disabled(selectedMatchID == nil || isPolishing || generatingIntent != nil)
        }
    }

    private func polishDraft() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let matchID = selectedMatchID, !text.isEmpty, !isPolishing else { return }
        isPolishing = true
        defer { isPolishing = false }
        do {
            let response = try await store.aiService.suggestReply(matchID: matchID, userMessage: text)
            // Sidecar: write the refined text to the draft only, never auto-send.
            draft = response.suggestion.trimmingCharacters(in: .whitespacesAndNewlines)
            store.showToast("已根据你的草稿生成建议", style: .info)
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func generateSuggestion(_ intent: String) async {
        guard let matchID = selectedMatchID, generatingIntent == nil else { return }
        generatingIntent = intent
        defer { generatingIntent = nil }
        do {
            let response = try await store.heartbeatService.suggestReply(
                matchID: matchID,
                intent: intent,
                draft: draft.isEmpty ? nil : draft
            )
            // D2: AI is a sidecar — fill the draft only, never auto-send.
            draft = response.suggestion.trimmingCharacters(in: .whitespacesAndNewlines)
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func relativeTimeText(from raw: String) -> String {
        guard let date = parseISO8601(raw) else { return "刚刚" }
        return relativeTimeFormatter.localizedString(for: date, relativeTo: Date())
    }

    private func parseISO8601(_ raw: String) -> Date? {
        if let date = iso8601Formatter.date(from: raw) {
            return date
        }
        let fallback = ISO8601DateFormatter()
        return fallback.date(from: raw)
    }

    private var lastReadUserMessageID: String? {
        messages.last { $0.role == "user" && $0.read }?.id
    }

    private func messageBubble(_ message: RelationshipMessage) -> some View {
        HStack {
            if message.role == "user" {
                Spacer(minLength: 30)
                VStack(alignment: .trailing, spacing: 4) {
                    Text("我")
                        .font(.caption2)
                        .foregroundStyle(HXColor.textTertiary)

                    Text(message.text)
                        .font(.subheadline)
                        .foregroundStyle(HXColor.userBubbleText)
                        .lineSpacing(3)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 10)
                        .background(HXColor.userBubbleGradient, in: RoundedRectangle(cornerRadius: 18, style: .continuous))

                    if message.id == lastReadUserMessageID {
                        Text("已读")
                            .font(.caption2)
                            .foregroundStyle(HXColor.textTertiary)
                    }
                }
            } else if message.role == "peer" {
                VStack(alignment: .leading, spacing: 4) {
                    Text("对方")
                        .font(.caption2)
                        .foregroundStyle(HXColor.textTertiary)

                    Text(message.text)
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textPrimary)
                        .lineSpacing(3)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 10)
                        .background(HXColor.assistantBubbleFill, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
                Spacer(minLength: 30)
            } else {
                VStack(alignment: .leading, spacing: 4) {
                    Text("助手辅助建议")
                        .font(.caption2)
                        .foregroundStyle(HXColor.textTertiary)

                    Text(message.text)
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textPrimary)
                        .lineSpacing(3)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 10)
                        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                Spacer(minLength: 30)
            }
        }
    }

    private func message(from item: HeartbeatMessageItem) -> RelationshipMessage {
        RelationshipMessage(
            id: "heartbeat-\(item.id)",
            role: item.senderUserId == store.currentUserID ? "user" : "peer",
            text: item.content,
            streaming: false
        )
    }

    private func overviewChip(title: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
            Text(value)
                .font(.caption.weight(.semibold))
                .foregroundStyle(HXColor.textPrimary)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(HXColor.cardBackgroundMuted, in: Capsule())
    }
}
