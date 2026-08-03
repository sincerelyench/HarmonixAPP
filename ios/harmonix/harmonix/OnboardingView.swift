import Combine
import SwiftUI

private let allOnboardingTopics = [
    "work_identity",
    "relationship_vision",
    "conflict_approach",
    "lifestyle_values",
    "family_timeline",
    "self_awareness",
]

private let onboardingNudgeMap: [String: String] = [
    "work_identity": "我最近的工作和生活节奏",
    "relationship_vision": "我期待怎样的亲密关系",
    "conflict_approach": "我遇到分歧时怎么处理",
    "lifestyle_values": "我的生活方式和核心价值观",
    "family_timeline": "我对婚姻和家庭的时间期待",
    "self_awareness": "我对自己性格的认识",
]

enum ExtractionStage: Equatable {
    case collecting
    case extracting
    case preparing
    case failed(String)

    var label: String {
        switch self {
        case .collecting: return "正在整理对话"
        case .extracting: return "正在提炼你的性格与关系偏好"
        case .preparing: return "正在生成匹配画像，马上带你去看结果"
        case .failed(let msg): return msg
        }
    }

    var stepIndex: Int {
        switch self {
        case .collecting: return 0
        case .extracting: return 1
        case .preparing: return 2
        case .failed: return -1
        }
    }
}

struct OnboardingView: View {
    private static let chatTimeFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "zh_CN")
        formatter.dateFormat = "HH:mm"
        return formatter
    }()

    private let meterTimer = Timer.publish(every: 0.08, on: .main, in: .common).autoconnect()

    @Bindable var store: AppStore

    @State private var sessionID: String?
    @State private var canExtract = false
    @State private var coveredTopics: [String] = []
    @State private var insights: [OnboardInsight] = []
    @State private var messageCount = 0
    @State private var messages: [ChatMessage] = []
    @State private var draft = ""
    @State private var isStreaming = false
    @State private var isRecording = false
    @State private var isTranscribing = false
    @State private var isExtracting = false
    @State private var extractionStage: ExtractionStage = .collecting
    @State private var recordingLevel: CGFloat = 0.18
    @State private var waveformPhase: CGFloat = 0
    @State private var showVoiceEntry = false
    @FocusState private var inputFocused: Bool

    var body: some View {
        NavigationStack {
            ZStack {
                LinearGradient(
                    colors: [HXColor.pageBackground, HXColor.elevatedBackground],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
                .ignoresSafeArea()

                Circle()
                    .fill(HXColor.accent.opacity(0.10))
                    .frame(width: 260, height: 260)
                    .blur(radius: 32)
                    .offset(x: -100, y: -300)

                Circle()
                    .fill(Color(red: 0.91, green: 0.63, blue: 0.73).opacity(0.08))
                    .frame(width: 260, height: 260)
                    .blur(radius: 32)
                    .offset(x: 100, y: 300)

                VStack(spacing: 0) {
                    headerBar
                    conversationPanel
                    bottomComposerArea
                }
                .padding(.top, HXSpacing.sm)
            }
            .toolbar(.hidden, for: .navigationBar)
            .contentShape(Rectangle())
            .onTapGesture {
                inputFocused = false
            }
            .fullScreenCover(isPresented: $showVoiceEntry) {
                VoiceChatView(
                    store: store,
                    initialMode: .onboarding,
                    entryContext: .onboarding(openingMessage: onboardingOpeningMessage)
                )
            }
        }
        .task {
            await loadSession()
            if !showVoiceEntry {
                showVoiceEntry = true
            }
        }
        .onChange(of: store.voiceSyncStatus) { _, newValue in
            switch newValue {
            case .syncing:
                break
            case .succeeded:
                Task {
                    await loadSession()
                    store.voiceSyncStatus = .idle
                }
            case .failed(let msg):
                store.errorMessage = msg
                store.voiceSyncStatus = .idle
            case .idle:
                break
            }
        }
        .onReceive(meterTimer) { _ in
            refreshRecordingMeter()
        }
        .onDisappear {
            if isRecording {
                store.speechService.cancelRecording()
                isRecording = false
            }
            recordingLevel = 0.18
        }
    }

    private var conversationPanel: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: HXSpacing.sm) {
                    if store.voiceSyncStatus == .syncing {
                        syncBanner
                    }
                    if messages.count <= 1 {
                        coachCard
                    }
                    topicProgressCard
                    ForEach(Array(messages.enumerated()), id: \.element.id) { index, msg in
                        let next = index + 1 < messages.count ? messages[index + 1] : nil
                        bubble(msg, showTime: next == nil || next?.role != msg.role)
                            .id(msg.id)
                    }
                    if !insights.isEmpty {
                        insightDeck
                    }
                }
                .padding(.horizontal, HXSpacing.lg)
                .padding(.top, HXSpacing.sm)
                .padding(.bottom, HXSpacing.lg)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: messages.count) { _, _ in
                if let last = messages.last {
                    withAnimation(.easeOut(duration: 0.25)) {
                        proxy.scrollTo(last.id, anchor: .bottom)
                    }
                }
            }
            .onTapGesture {
                inputFocused = false
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay {
                if messages.isEmpty {
                    emptyStateView
                        .padding(.horizontal, HXSpacing.xl)
                }
            }
        }
    }

    private var bottomComposerArea: some View {
        VStack(spacing: HXSpacing.md) {
            if isExtracting {
                extractionCard
            } else if case .failed = extractionStage {
                extractionFailedCard
            }

            if canExtract && !isExtracting && extractionStage.stepIndex >= 0 {
                Button {
                    Task { await extract() }
                } label: {
                    HStack(spacing: HXSpacing.md) {
                        Image(systemName: "sparkles")
                        Text("✨ 提炼我的特质，开始匹配")
                    }
                }
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(HXColor.inverseTextPrimary)
                .padding(.vertical, HXSpacing.md)
                .frame(maxWidth: .infinity)
                .background(HXColor.accent, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }

            if !isStreaming && !inputFocused && !isRecording && !isTranscribing && !isExtracting {
                let chips = nudgeChips
                if !chips.isEmpty {
                    sparkChips(chips)
                }
            }

            if isRecording || isTranscribing {
                recordingStatusCard
            }

            HStack(spacing: HXSpacing.md) {
                HStack(spacing: HXSpacing.sm) {
                    Image(systemName: "sparkles")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(HXColor.accent)

                    TextField(
                        "",
                        text: $draft,
                        prompt: Text("说点关于你的事…")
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
                .shadow(color: HXColor.cardShadow.opacity(0.5), radius: 7, x: 0, y: 3)

                Button {
                    Task { await toggleRecording() }
                } label: {
                    Image(systemName: isRecording ? "stop.fill" : "mic.fill")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(isRecording ? HXColor.inverseTextPrimary : HXColor.textPrimary)
                        .frame(width: 46, height: 46)
                        .background(
                            isRecording ? HXColor.statusRed : HXColor.cardBackground,
                            in: RoundedRectangle(cornerRadius: 16, style: .continuous)
                        )
                        .shadow(color: HXColor.cardShadow.opacity(0.5), radius: 7, x: 0, y: 3)
                }
                .disabled(isStreaming || isTranscribing || isExtracting)

                Button {
                    Task { await send() }
                } label: {
                    Image(systemName: "arrow.up")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(HXColor.inverseTextPrimary)
                        .frame(width: 46, height: 46)
                        .background(HXColor.accent, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isStreaming || isExtracting)
            }

            privacyBadge
        }
        .padding(.horizontal, 16)
        .padding(.top, 10)
        .padding(.bottom, 12)
        .background(
            LinearGradient(
                colors: [Color.clear, HXColor.pageBackground.opacity(0.92), HXColor.pageBackground],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea(edges: .bottom)
        )
    }

    @ViewBuilder
    private var recordingStatusCard: some View {
        if isRecording {
            HStack(spacing: 12) {
                ZStack {
                    Circle()
                        .fill(Color(red: 0.97, green: 0.80, blue: 0.82).opacity(0.45))
                        .frame(width: 38, height: 38)
                        .scaleEffect(1 + recordingLevel * 0.22)

                    Circle()
                        .fill(Color(red: 0.84, green: 0.34, blue: 0.33))
                        .frame(width: 28, height: 28)

                    Image(systemName: "waveform")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(.white)
                }

                VStack(alignment: .leading, spacing: 4) {
                    Text("正在听你说")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text("点按麦克风结束，波形会跟着你的声音变化")
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                }

                Spacer(minLength: 8)

                OnboardingRecordingMeter(level: recordingLevel, phase: waveformPhase)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .stroke(HXColor.cardStroke, lineWidth: 1)
            )
        } else if isTranscribing {
            HStack(spacing: 10) {
                ProgressView()
                    .controlSize(.small)
                Text("正在转写语音…")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textSecondary)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 11)
            .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(HXColor.cardStroke, lineWidth: 1)
            )
        }
    }

    private func sparkChips(_ chips: [String]) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 9) {
                ForEach(chips, id: \.self) { chip in
                    Button {
                        Task { await sendChip(chip) }
                    } label: {
                        Text(chip)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HXColor.accent)
                            .lineLimit(1)
                            .fixedSize()
                            .padding(.vertical, 9)
                            .padding(.horizontal, 14)
                            .background(HXColor.accentSoftFill, in: Capsule(style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 2)
        }
    }

    private var headerBar: some View {
        HXChatNavBar(
            "认识真实的你",
            progress: Double(coveredTopics.count) / Double(max(1, allOnboardingTopics.count)),
            progressLabel: "\(coveredTopics.count)/\(allOnboardingTopics.count)"
        ) {
            HStack(spacing: HXSpacing.sm) {
                Button {
                    showVoiceEntry = true
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: "phone.connection.fill")
                            .font(.system(size: 12, weight: .bold))
                        Text("进入语音")
                            .font(.system(size: 13, weight: .semibold))
                    }
                    .foregroundStyle(.white)
                    .padding(.horizontal, 13)
                    .padding(.vertical, 8)
                    .background(HXColor.accentGradient, in: Capsule(style: .continuous))
                    .shadow(color: HXColor.accent.opacity(0.25), radius: 6, x: 0, y: 3)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("进入语音倾听模式")

                #if DEBUG
                Button {
                    inputFocused = false
                    store.skipOnboardingForDebug()
                } label: {
                    Text("跳过")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(HXColor.textTertiary)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 7)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("跳过（调试）")
                #endif
            }
        }
    }

    private var coachCard: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "ear")
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(HXColor.accent)
                .padding(.top, 2)
            Text("默认从语音开始，像倾诉一样自然地说。你每多讲一点，我就更懂你的需求、故事和理想对象。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 15)
        .padding(.vertical, 13)
        .background(HXColor.accentSoftFill, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private var topicProgressCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("了解进度")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textSecondary)
                Spacer()
                Text("\(coveredTopics.count)/\(allOnboardingTopics.count)")
                    .font(.caption.weight(.semibold).monospacedDigit())
                    .foregroundStyle(HXColor.accent)
            }

            HStack(spacing: 5) {
                ForEach(allOnboardingTopics, id: \.self) { topic in
                    Capsule(style: .continuous)
                        .fill(coveredTopics.contains(topic) ? HXColor.accent : HXColor.accent.opacity(0.14))
                        .frame(height: 6)
                }
            }

            let captured = allOnboardingTopics.filter { coveredTopics.contains($0) }
            if !captured.isEmpty {
                Text(captured.compactMap { onboardingTopicLabel($0) }.joined(separator: " · "))
                    .font(.caption2)
                    .foregroundStyle(HXColor.textTertiary)
                    .lineLimit(2)
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .background(HXColor.cardBackgroundMuted.opacity(0.72), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .animation(.easeOut(duration: 0.25), value: coveredTopics)
    }

    private var insightDeck: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 7) {
                Image(systemName: "sparkles")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(HXColor.accent)
                Text("AI 对你的认知增加了")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textSecondary)
            }

            ForEach(Array(insights.suffix(3))) { insight in
                VStack(alignment: .leading, spacing: 6) {
                    Text(insight.dimension)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                    Text(insight.text)
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(HXColor.textPrimary)
                        .lineSpacing(3)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.horizontal, 13)
                .padding(.vertical, 11)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(HXColor.accentSoftFill, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(HXColor.accent.opacity(0.14), lineWidth: 1)
                )
            }
        }
        .padding(.top, 4)
        .transition(.move(edge: .bottom).combined(with: .opacity))
    }

    private var privacyBadge: some View {
        Label("对话仅你与 AI 可见", systemImage: "lock.fill")
            .font(.caption2.weight(.medium))
            .foregroundStyle(HXColor.textTertiary)
            .frame(maxWidth: .infinity, alignment: .center)
            .accessibilityLabel("隐私提示：对话仅你与 AI 可见")
    }

    private func onboardingTopicLabel(_ topic: String) -> String? {
        let labels = [
            "work_identity": "工作与日常",
            "relationship_vision": "理想关系",
            "conflict_approach": "处理矛盾",
            "lifestyle_values": "生活与价值观",
            "family_timeline": "家庭期待",
            "self_awareness": "自我认识",
        ]
        return labels[topic]
    }

    private var syncBanner: some View {
        HStack(spacing: 8) {
            ProgressView()
                .controlSize(.small)
            Text("语音记录正在同步，完成后自动更新")
                .font(.caption.weight(.medium))
                .foregroundStyle(HXColor.textSecondary)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity)
        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private var emptyStateView: some View {
        VStack(spacing: 10) {
            Image(systemName: "waveform")
                .font(.system(size: 24, weight: .medium))
                .foregroundStyle(HXColor.accent.opacity(0.8))

            Text("先用语音说一段真实的自己")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(HXColor.textPrimary)

            Text("也可以直接在下面打字")
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 24)
    }

    private var extractionCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                ProgressView()
                    .tint(HXColor.accent)
                Text("正在为你生成特质档案")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(HXColor.textPrimary)
                Spacer()
            }

            Text("我们会基于刚刚的对话提炼你的性格、价值观和关系期待，这通常需要几秒")
                .font(.caption)
                .foregroundStyle(HXColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)

            VStack(alignment: .leading, spacing: 10) {
                extractionStepRow(step: 0, label: "收集对话")
                extractionStepRow(step: 1, label: "提炼特质")
                extractionStepRow(step: 2, label: "准备匹配")
            }
        }
        .padding(16)
        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(HXColor.accent.opacity(0.2), lineWidth: 1)
        )
    }

    private func extractionStepRow(step: Int, label: String) -> some View {
        HStack(spacing: 10) {
            let completed = extractionStage.stepIndex > step
            let current = extractionStage.stepIndex == step

            ZStack {
                Circle()
                    .fill(current ? HXColor.accent.opacity(0.18) : (completed ? HXColor.accent.opacity(0.10) : Color.clear))
                    .frame(width: 22, height: 22)
                if completed {
                    Image(systemName: "checkmark")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(HXColor.accent)
                } else if current {
                    Circle()
                        .fill(HXColor.accent)
                        .frame(width: 8, height: 8)
                } else {
                    Circle()
                        .stroke(HXColor.textTertiary.opacity(0.4), lineWidth: 1)
                        .frame(width: 8, height: 8)
                }
            }

            Text(label)
                .font(.caption)
                .foregroundStyle(current || completed ? HXColor.textPrimary : HXColor.textTertiary)
        }
    }

    private var extractionFailedCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 10) {
                Image(systemName: "exclamationmark.triangle.fill")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(HXColor.statusRed)
                Text("特质提炼未完成")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(HXColor.textPrimary)
                Spacer()
            }

            if case .failed(let msg) = extractionStage {
                Text(msg)
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            Button("再试一次") {
                withAnimation {
                    extractionStage = .collecting
                }
                Task { await extract() }
            }
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(HXColor.accent)
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(HXColor.accent.opacity(0.08), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
        }
        .padding(16)
        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(HXColor.cardStroke, lineWidth: 1)
        )
    }

    private var nudgeChips: [String] {
        let missing = allOnboardingTopics.filter { !coveredTopics.contains($0) }
        return Array(missing.prefix(2).compactMap { onboardingNudgeMap[$0] })
    }

    private func bubble(_ msg: ChatMessage, showTime: Bool) -> some View {
        HStack {
            if msg.role == "assistant" {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .bottom, spacing: 5) {
                        Text(msg.content)
                            .font(.system(size: 16.5, weight: .regular))
                            .foregroundStyle(HXColor.textPrimary)
                            .lineSpacing(3)
                        if msg.streaming {
                            Circle()
                                .fill(HXColor.accent.opacity(0.7))
                                .frame(width: 6, height: 6)
                        }
                    }
                    .hxChatBubble(isUser: false)
                    if showTime {
                        Text(timeText(msg.createdAt))
                            .font(.caption2)
                            .foregroundStyle(HXColor.textTertiary)
                            .padding(.leading, 6)
                    }
                }
                Spacer(minLength: 44)
            } else {
                Spacer(minLength: 44)
                VStack(alignment: .trailing, spacing: 4) {
                    Text(msg.content)
                        .font(.system(size: 16.5, weight: .regular))
                        .foregroundStyle(HXColor.userBubbleText)
                        .lineSpacing(3)
                        .hxChatBubble(isUser: true)
                    if showTime {
                        Text(timeText(msg.createdAt))
                            .font(.caption2)
                            .foregroundStyle(HXColor.textTertiary)
                            .padding(.trailing, 6)
                    }
                }
            }
        }
    }

    private func timeText(_ date: Date) -> String {
        Self.chatTimeFormatter.string(from: date)
    }

    private func loadSession() async {
        do {
            let resp = try await store.onboardService.getSession()
            sessionID = resp.sessionId
            canExtract = resp.canExtract
            coveredTopics = resp.coveredTopics
            insights = resp.insights ?? []
            messageCount = resp.messageCount

            if !resp.history.isEmpty {
                messages = resp.history.enumerated().map { (index, item) in
                    ChatMessage(id: "h-\(index)", role: item.role, content: item.content)
                }
            } else {
                messages = [ChatMessage(id: "h-0", role: "assistant", content: resp.openingMessage)]
            }
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func send() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }

        draft = ""
        isStreaming = true
        messages.append(ChatMessage(role: "user", content: text))
        messages.append(ChatMessage(role: "assistant", content: "", streaming: true))

        do {
            let stream = try store.onboardService.streamChat(message: text, sessionID: sessionID)
            for try await event in stream {
                switch event {
                case let .delta(chunk):
                    appendChunk(chunk)
                case let .meta(meta):
                    canExtract = meta.canExtract ?? canExtract
                    coveredTopics = meta.coveredTopics ?? coveredTopics
                    if let updatedInsights = meta.insights {
                        withAnimation(.easeOut(duration: 0.28)) {
                            insights = updatedInsights
                        }
                    }
                    messageCount = meta.messageCount ?? messageCount
                case .done:
                    finishStream()
                case let .error(message):
                    replaceStreamingMessage(with: message)
                    finishStream()
                }
            }
            finishStream()
        } catch {
            replaceStreamingMessage(with: "AI 暂时不可用，请稍后重试")
            finishStream()
            store.errorMessage = error.localizedDescription
        }
    }

    private func appendChunk(_ chunk: String) {
        guard let idx = messages.indices.last else { return }
        messages[idx].content += chunk
        messages[idx].streaming = true
    }

    private func replaceStreamingMessage(with content: String) {
        guard let idx = messages.indices.last else { return }
        messages[idx].content = content
        messages[idx].streaming = false
    }

    private func finishStream() {
        isStreaming = false
        if let idx = messages.indices.last {
            messages[idx].streaming = false
        }
    }

    private func extract() async {
        isExtracting = true
        extractionStage = .collecting

        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 2_500_000_000)
            if isExtracting, extractionStage == .collecting {
                withAnimation { extractionStage = .extracting }
            }
        }
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 5_000_000_000)
            if isExtracting, extractionStage == .extracting {
                withAnimation { extractionStage = .preparing }
            }
        }

        do {
            let resp = try await store.onboardService.extract(sessionID: sessionID)
            isExtracting = false
            store.completeOnboarding(with: resp.traits)
        } catch {
            isExtracting = false
            let msg = friendlyExtractionError(error)
            extractionStage = .failed(msg)
            store.errorMessage = msg
        }
    }

    private func friendlyExtractionError(_ error: Error) -> String {
        let raw = error.localizedDescription

        if raw.contains("USER_ONBOARD_AI_UNAVAILABLE") {
            return "AI 现在有点忙，特质提炼还没完成。你可以稍等几秒再试。"
        }
        if raw.contains("USER_ONBOARD_VALIDATION_FAILED") {
            return "现在的信息还不够完整，再多聊一点，我们才能更准确地提炼你的特质。"
        }
        if raw.contains("ONBOARD_SESSION_UNAVAILABLE") {
            return "当前对话还没准备好，请退出后重新进入或稍后再试。"
        }

        if let apiError = error as? APIError {
            switch apiError {
            case .invalidResponse:
                return "服务器返回异常，请稍后重试"
            case .unauthorized:
                return "登录状态失效，请重新登录"
            case .decodingFailed:
                return "返回数据解析失败，请稍后重试"
            default:
                break
            }
        }

        return raw
    }

    private func sendChip(_ chip: String) async {
        draft = chip
        await send()
    }

    private func toggleRecording() async {
        if isRecording {
            await stopRecordingAndTranscribe(autoSend: false)
        } else {
            await startRecordingIfPossible()
        }
    }

    private func startRecordingIfPossible() async {
        guard !isStreaming && !isTranscribing else { return }
        let granted = await store.speechService.requestPermission()
        guard granted else {
            store.errorMessage = "未获得麦克风权限"
            return
        }

        do {
            try store.speechService.startRecording()
            isRecording = true
            recordingLevel = 0.2
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func stopRecordingAndTranscribe(autoSend: Bool) async {
        guard isRecording else { return }
        isRecording = false
        isTranscribing = true
        recordingLevel = 0.24
        do {
            let text = try await store.speechService.stopAndTranscribe()
            isTranscribing = false
            recordingLevel = 0.18
            draft = text
            if autoSend {
                await send()
            }
        } catch {
            isTranscribing = false
            recordingLevel = 0.18
            store.errorMessage = error.localizedDescription
        }
    }

    private func refreshRecordingMeter() {
        waveformPhase += 0.35

        if isRecording {
            let power = store.speechService.currentAveragePower()
            let clamped = max(-48, min(power, 0))
            let normalized = CGFloat(pow(10, clamped / 40))
            let target = max(0.12, min(normalized * 1.15, 1))
            recordingLevel = recordingLevel * 0.62 + target * 0.38
        } else if isTranscribing {
            let pulse = CGFloat((sin(Double(waveformPhase) * 1.7) + 1) * 0.5)
            recordingLevel = 0.22 + pulse * 0.18
        }
    }

    private var onboardingOpeningMessage: String? {
        let opening = messages.first { $0.role == "assistant" }?.content.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return opening.isEmpty ? "你好，我们继续聊聊你的真实想法。" : opening
    }
}

private struct OnboardingRecordingMeter: View {
    let level: CGFloat
    let phase: CGFloat

    private let barCount = 7

    var body: some View {
        HStack(alignment: .center, spacing: 4) {
            ForEach(0 ..< barCount, id: \.self) { index in
                RoundedRectangle(cornerRadius: 999, style: .continuous)
                    .fill(barGradient)
                    .frame(width: 4, height: barHeight(for: index))
            }
        }
        .frame(height: 30)
        .animation(.easeOut(duration: 0.12), value: level)
        .animation(.easeOut(duration: 0.12), value: phase)
    }

    private func barHeight(for index: Int) -> CGFloat {
        let distance = abs(CGFloat(index) - CGFloat(barCount - 1) / 2)
        let envelope = max(0.42, 1 - distance * 0.16)
        let wobble = CGFloat((sin(Double(phase) * 2.2 + Double(index) * 0.72) + 1) * 0.5)
        return 8 + (level * envelope * 18) + wobble * 4
    }

    private var barGradient: LinearGradient {
        LinearGradient(
            colors: [
                Color(red: 0.93, green: 0.47, blue: 0.44),
                Color(red: 0.77, green: 0.32, blue: 0.40),
            ],
            startPoint: .top,
            endPoint: .bottom
        )
    }
}
