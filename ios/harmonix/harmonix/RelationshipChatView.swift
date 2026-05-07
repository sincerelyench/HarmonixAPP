import SwiftUI

private struct RelationshipMessage: Identifiable {
    let id: String
    let role: String
    var text: String
    var streaming: Bool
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

    private let suggestions = [
        "聊聊彼此的周末安排",
        "问问对方最近最有成就感的事",
        "分享一个你重视的关系价值观",
    ]

    @State private var isLoading = false
    @State private var isSending = false
    @State private var isLoadingSession = false
    @State private var matches: [MatchItem] = []
    @State private var selectedMatchID: Int?
    @State private var draft = ""
    @State private var messages: [RelationshipMessage] = []
    @State private var showRelationshipBoard = false
    @State private var sessionIDByMatchID: [Int: String] = [:]
    @State private var sessionsByMatchID: [Int: [ConversationSessionItem]] = [:]
    @State private var activeSessionID: String?
    @State private var showSessionHistory = false
    @State private var isGeneratingOpening = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 10) {
                matchSelector
                sessionSelector
                chatList
                suggestionRow
                composer
            }
            .padding(.horizontal, 12)
            .padding(.top, 8)
            .background(HXColor.pageBackground)
            .navigationTitle("心动")
            .navigationBarTitleDisplayMode(.inline)
            .task {
                await loadHeartbeatMatches()
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("查看合拍") {
                        showRelationshipBoard = true
                    }
                }
            }
            .sheet(isPresented: $showRelationshipBoard) {
                MatchesView(store: store)
            }
        }
    }

    private var matchSelector: some View {
        Group {
            if isLoading {
                ProgressView("加载心动对象...")
                    .frame(maxWidth: .infinity)
            } else if matches.isEmpty {
                ContentUnavailableView(
                    "暂无心动对话",
                    systemImage: "heart.slash",
                    description: Text("当双方确认后，这里会出现专属对话")
                )
            } else {
                ScrollView(.horizontal) {
                    HStack(spacing: 8) {
                        ForEach(matches, id: \.id) { match in
                            Button {
                                Task { await selectMatch(match.id) }
                            } label: {
                                Text("用户 \(match.candidateUserId)")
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
                        Text("请选择一个心动对象开始聊天")
                            .font(.subheadline)
                            .foregroundStyle(HXColor.textSecondary)
                    }

                    if isLoadingSession {
                        ProgressView("加载对话中...")
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 20)
                    }

                    ForEach(messages) { message in
                        HStack {
                            if message.role == "user" {
                                Spacer(minLength: 30)
                                Text(message.text)
                                    .font(.subheadline)
                                    .foregroundStyle(HXColor.inverseTextPrimary)
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 10)
                                    .background(HXColor.accent, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            } else {
                                Text(message.text)
                                    .font(.subheadline)
                                    .foregroundStyle(HXColor.textPrimary)
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 10)
                                    .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                                Spacer(minLength: 30)
                            }
                        }
                        .id(message.id)
                    }
                }
                .padding(.vertical, 12)
            }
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

    private var sessionSelector: some View {
        Group {
            if selectedMatchID != nil {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 14) {
                        if !historicalSessions.isEmpty {
                            Button {
                                showSessionHistory.toggle()
                            } label: {
                                HStack(spacing: 6) {
                                    Image(systemName: showSessionHistory ? "chevron.up" : "chevron.down")
                                    Text(showSessionHistory ? "隐藏历史会话" : "查看历史会话")
                                    Text("(\(historicalSessions.count))")
                                }
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(HXColor.textSecondary)
                            }
                            .buttonStyle(.plain)
                        }

                        Button {
                            startNewSession()
                        } label: {
                            HStack(spacing: 6) {
                                Image(systemName: "plus.bubble")
                                Text("新建会话")
                            }
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(HXColor.textSecondary)
                        }
                        .buttonStyle(.plain)
                    }

                    if showSessionHistory {
                        ScrollView(.horizontal) {
                            HStack(spacing: 8) {
                                ForEach(historicalSessions, id: \.sessionId) { session in
                                    Button {
                                        activeSessionID = session.sessionId
                                        Task { await loadSession(sessionID: session.sessionId) }
                                    } label: {
                                        Text(sessionChipTitle(session))
                                            .font(.caption.weight(.semibold))
                                            .foregroundStyle(activeSessionID == session.sessionId ? HXColor.inverseTextPrimary : HXColor.textSecondary)
                                            .padding(.horizontal, 10)
                                            .padding(.vertical, 7)
                                            .background(
                                                activeSessionID == session.sessionId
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
        }
    }

    private var suggestionRow: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8) {
                Button {
                    Task { await generateOpening() }
                } label: {
                    HStack(spacing: 4) {
                        if isGeneratingOpening {
                            ProgressView()
                                .scaleEffect(0.7)
                        } else {
                            Text("✨")
                        }
                        Text(isGeneratingOpening ? "生成中…" : "助手开场白")
                    }
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Color(red: 0.84, green: 0.36, blue: 0.36))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 7)
                    .background(Color(red: 0.99, green: 0.96, blue: 0.96), in: Capsule())
                }
                .buttonStyle(.plain)
                .disabled(isGeneratingOpening || selectedMatchID == nil)

                ForEach(suggestions, id: \.self) { text in
                    Button {
                        draft = text
                    } label: {
                        Text(text)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(HXColor.textPrimary)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 7)
                            .background(HXColor.cardBackgroundMuted, in: Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .scrollIndicators(.hidden)
    }

    private var composer: some View {
        HStack(spacing: 8) {
            TextField(
                "",
                text: $draft,
                prompt: Text("说点什么...")
                    .foregroundStyle(HXColor.textTertiary)
            )
                .textFieldStyle(.plain)
                .padding(.horizontal, 12)
                .frame(height: 44)
                .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 12, style: .continuous))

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

    private func loadHeartbeatMatches() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let response = try await store.matchService.getMatches()
            let heartbeatMatches = response.matches.filter { $0.status == "heartbeat" }
            matches = heartbeatMatches
            await refreshSessionMapping(for: heartbeatMatches)

            if let preferred = preselectedMatchID,
               heartbeatMatches.contains(where: { $0.id == preferred }) {
                await selectMatch(preferred)
                return
            }

            if let current = selectedMatchID, heartbeatMatches.contains(where: { $0.id == current }) {
                await selectMatch(current)
                return
            }
            if let first = heartbeatMatches.first {
                await selectMatch(first.id)
            } else {
                selectedMatchID = nil
                activeSessionID = nil
                messages = []
            }
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func refreshSessionMapping(for currentMatches: [MatchItem]) async {
        do {
            let sessions = try await store.conversationService.listSessions(mode: "companion", limit: 100)
            let matchIDs = Set(currentMatches.map(\.id))
            var mapping: [Int: ConversationSessionItem] = [:]
            var grouped: [Int: [ConversationSessionItem]] = [:]
            for session in sessions {
                guard let matchID = session.matchId, matchIDs.contains(matchID) else { continue }
                grouped[matchID, default: []].append(session)
                if let existing = mapping[matchID] {
                    if session.updatedAt > existing.updatedAt {
                        mapping[matchID] = session
                    }
                } else {
                    mapping[matchID] = session
                }
            }

            for key in grouped.keys {
                grouped[key]?.sort { $0.updatedAt > $1.updatedAt }
            }

            sessionIDByMatchID = mapping.mapValues { $0.sessionId }
            sessionsByMatchID = grouped
        } catch {
            // Non-blocking for chat UI.
        }
    }

    private func selectMatch(_ matchID: Int) async {
        selectedMatchID = matchID
        showSessionHistory = false
        activeSessionID = sessionIDByMatchID[matchID]
        guard let sessionID = activeSessionID else {
            messages = [
                RelationshipMessage(
                    id: UUID().uuidString,
                    role: "assistant",
                    text: "你们已进入心动阶段，发条消息开始认识彼此吧。",
                    streaming: false
                ),
            ]
            return
        }
        await loadSession(sessionID: sessionID)
    }

    private func loadSession(sessionID: String) async {
        isLoadingSession = true
        defer { isLoadingSession = false }
        do {
            let detail = try await store.conversationService.getSession(sessionID)
            messages = detail.turns.enumerated().map { index, turn in
                RelationshipMessage(
                    id: "\(turn.turnId)-\(index)",
                    role: turn.role,
                    text: turn.content,
                    streaming: false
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

        let userMessage = RelationshipMessage(id: UUID().uuidString, role: "user", text: text, streaming: false)
        messages.append(userMessage)
        let pendingID = UUID().uuidString
        messages.append(RelationshipMessage(id: pendingID, role: "assistant", text: "", streaming: true))

        do {
            let stream = try store.companionService.streamChat(message: text, sessionID: activeSessionID, matchID: matchID)
            for try await event in stream {
                switch event {
                case let .delta(chunk):
                    appendChunk(chunk, pendingID: pendingID)
                case let .meta(meta):
                    if let sid = meta.sessionId, !sid.isEmpty {
                        activeSessionID = sid
                        sessionIDByMatchID[matchID] = sid
                    }
                case .done:
                    finishStream(pendingID: pendingID)
                case let .error(message):
                    replacePending(text: message, pendingID: pendingID)
                    finishStream(pendingID: pendingID)
                }
            }
            finishStream(pendingID: pendingID)
            if let sid = activeSessionID {
                await refreshSessionMapping(for: matches)
                await loadSession(sessionID: sid)
            }
        } catch {
            replacePending(text: "AI 暂时不可用，请稍后重试", pendingID: pendingID)
            finishStream(pendingID: pendingID)
            store.errorMessage = error.localizedDescription
        }

        isSending = false
    }

    private func generateOpening() async {
        guard let matchID = selectedMatchID, !isGeneratingOpening else { return }
        isGeneratingOpening = true
        do {
            let stream = try store.companionService.streamCoaching(matchID: matchID, prompt: "给我一个自然开场白")
            var result = ""
            for try await token in stream {
                result += token
            }
            draft = result.trimmingCharacters(in: .whitespacesAndNewlines)
        } catch {
            store.errorMessage = error.localizedDescription
        }
        isGeneratingOpening = false
    }

    private func appendChunk(_ chunk: String, pendingID: String) {
        guard let idx = messages.firstIndex(where: { $0.id == pendingID }) else { return }
        messages[idx].text += chunk
        messages[idx].streaming = true
    }

    private func replacePending(text: String, pendingID: String) {
        guard let idx = messages.firstIndex(where: { $0.id == pendingID }) else { return }
        messages[idx].text = text
        messages[idx].streaming = false
    }

    private func finishStream(pendingID: String) {
        guard let idx = messages.firstIndex(where: { $0.id == pendingID }) else { return }
        messages[idx].streaming = false
    }

    private func startNewSession() {
        guard let selectedMatchID else { return }
        activeSessionID = nil
        sessionIDByMatchID.removeValue(forKey: selectedMatchID)
        showSessionHistory = false
        messages = [
            RelationshipMessage(
                id: UUID().uuidString,
                role: "assistant",
                text: "我们开启一段新的对话吧，你最近最想聊什么？",
                streaming: false
            ),
        ]
    }

    private var activeSessions: [ConversationSessionItem] {
        guard let selectedMatchID else { return [] }
        return sessionsByMatchID[selectedMatchID] ?? []
    }

    private var historicalSessions: [ConversationSessionItem] {
        guard !activeSessions.isEmpty else { return [] }
        if let activeSessionID {
            return activeSessions.filter { $0.sessionId != activeSessionID }
        }
        return Array(activeSessions.dropFirst())
    }

    private func sessionChipTitle(_ session: ConversationSessionItem) -> String {
        let title = session.title?.trimmingCharacters(in: .whitespacesAndNewlines)
        let relative = relativeTimeText(from: session.lastTurnAt ?? session.updatedAt)
        if let title, !title.isEmpty {
            return "\(String(title.prefix(10))) · \(relative)"
        }
        return "历史会话 · \(relative)"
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
}
