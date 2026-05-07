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
        }
        .task {
            await loadSessions(selecting: nil)
        }
        .onChange(of: store.pendingSessionID) { _, newValue in
            if let sessionID = newValue {
                store.pendingSessionID = nil
                Task { await loadSessions(selecting: sessionID) }
            }
        }
    }

    private var topBar: some View {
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

            NavigationLink {
                VoiceChatView(store: store, companionSessionID: voiceEntrySessionID, initialMode: .companion)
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
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(HXColor.surfaceGlassPrimary, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .stroke(HXColor.glassStroke, lineWidth: 1)
        )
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

                NavigationLink {
                    VoiceChatView(store: store, initialMode: .listeningRecord)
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
                        .foregroundStyle(HXColor.inverseTextPrimary)
                        .frame(width: 46, height: 46)
                        .background(HXColor.accent, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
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
            return "想聊点什么？"
        }
        if activeSessionMode == "onboarding" {
            return "这是 onboarding 历史"
        }
        if activeSessionMode == "listening_record" {
            return "这是倾听记录历史"
        }
        return "这个会话里还没有消息"
    }

    private var emptySubtitle: String {
        if selectedSessionID == nil {
            return "直接发一条消息，或者用右侧语音入口开始实时对话。"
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
        return "继续说点什么…"
    }

    private var continuationHintText: String? {
        switch activeSessionMode {
        case "onboarding":
            return "你现在查看的是 onboarding 历史。发送新消息会开启新的陪伴对话，原有成长记录会继续保留。"
        case "listening_record":
            return "你现在查看的是倾听记录历史。发送新消息会开启新的陪伴对话，原有记录会继续保留。"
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
                    .foregroundStyle(HXColor.inverseTextPrimary)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 11)
                    .background(HXColor.accent, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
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
        title = "合拍语音助手"
        subtitle = "把想说的话留在这里，语音页只负责实时交流。"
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
        return detail.mode == "onboarding" ? "认识真实的你" : "合拍语音助手"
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
