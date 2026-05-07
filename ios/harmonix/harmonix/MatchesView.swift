import SwiftUI

private enum MatchesSubTab: String, CaseIterable, Identifiable {
    case candidates
    case received

    var id: String { rawValue }

    var title: String {
        switch self {
        case .candidates: return "合拍候选"
        case .received: return "收到的心动"
        }
    }
}

struct MatchesView: View {
    @Bindable var store: AppStore

    @State private var subTab: MatchesSubTab = .candidates
    @State private var isLoadingCandidates = false
    @State private var isLoadingReceived = false
    @State private var candidates: [MatchItem] = []
    @State private var receivedItems: [ReceivedInterestItem] = []
    @State private var orderedIDs: [Int] = []
    @State private var pendingConfirmIDs: Set<Int> = []
    @State private var pendingPriorityIDs: Set<Int> = []
    @State private var feedbackMatchID: Int?
    @State private var feedbackText = ""
    @State private var feedbackSelectedTags: Set<String> = []
    @State private var isSubmittingFeedback = false

    private let feedbackTagOptions = [
        "性格不符", "距离太远", "年龄差距大", "价值观不同",
        "兴趣爱好差异", "外貌不符合偏好", "生活方式不同", "暂时不想恋爱",
    ]

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                Picker("tab", selection: $subTab) {
                    ForEach(MatchesSubTab.allCases) { tab in
                        Text(tab.title).tag(tab)
                    }
                }
                .pickerStyle(.segmented)

                if subTab == .candidates {
                    candidatesSection
                } else {
                    receivedSection
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .background(HXColor.pageBackground)
            .navigationTitle(store.hasHeartbeat ? "心动" : "合拍")
            .navigationBarTitleDisplayMode(.inline)
            .task {
                await loadCandidates()
                await loadReceivedIfNeeded()
            }
            .onChange(of: subTab) { _, next in
                if next == .received {
                    Task { await loadReceivedIfNeeded(force: true) }
                }
            }
            .refreshable {
                await loadCandidates()
                if subTab == .received {
                    await loadReceivedIfNeeded(force: true)
                }
            }
            .sheet(isPresented: Binding(
                get: { feedbackMatchID != nil },
                set: { if !$0 { feedbackMatchID = nil } }
            )) {
                feedbackSheet
            }
        }
    }

    private var candidatesSection: some View {
        Group {
            if isLoadingCandidates && orderedCandidates.isEmpty {
                ProgressView("正在加载匹配候选...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .padding(.top, 50)
                    .tint(HXColor.accent)
            } else if orderedCandidates.isEmpty {
                ContentUnavailableView(
                    "暂时没有候选",
                    systemImage: "person.2.slash",
                    description: Text("完成更多表达后会出现新的匹配候选")
                )
            } else {
                ScrollView {
                    LazyVStack(spacing: 12) {
                        ForEach(Array(orderedCandidates.enumerated()), id: \.element.id) { index, match in
                            candidateCard(match, index: index)
                        }
                    }
                    .padding(.bottom, 20)
                }
                .scrollIndicators(.hidden)
            }
        }
    }

    private var receivedSection: some View {
        Group {
            if isLoadingReceived && receivedItems.isEmpty {
                ProgressView("正在加载收到的心动...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .padding(.top, 50)
                    .tint(HXColor.accent)
            } else if receivedItems.isEmpty {
                ContentUnavailableView(
                    "还没有收到心动",
                    systemImage: "heart.slash",
                    description: Text("当对方先确认感兴趣后，会显示在这里")
                )
            } else {
                ScrollView {
                    LazyVStack(spacing: 12) {
                        ForEach(receivedItems) { item in
                            receivedCard(item)
                        }
                    }
                    .padding(.bottom, 20)
                }
                .scrollIndicators(.hidden)
            }
        }
    }

    private func candidateCard(_ match: MatchItem, index: Int) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("用户 \(match.candidateUserId)")
                        .font(.headline)
                        .foregroundStyle(HXColor.textPrimary)

                    HStack(spacing: 6) {
                        Text("匹配度")
                            .font(.subheadline)
                        Text(scoreText(match.score))
                            .font(.subheadline.weight(.semibold))
                    }
                    .foregroundStyle(HXColor.textSecondary)
                }
                Spacer()
                Text(statusLabel(match.status))
                    .hxStatusBadge(color: statusColor(match.status))
            }

            if let reason = match.aiReasonText, !reason.isEmpty {
                Text(reason)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineLimit(3)
            }

            if let deadlineLine = deadlineText(match.waitDeadline) {
                HStack(spacing: 4) {
                    Image(systemName: deadlineLine.urgent ? "exclamationmark.triangle.fill" : "clock")
                        .font(.caption2)
                    Text(deadlineLine.text)
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(deadlineLine.urgent ? HXColor.statusRed : HXColor.textTertiary)
            }

            Divider()
                .padding(.vertical, 2)

            VStack(spacing: 8) {
                Button {
                    Task { await confirm(matchID: match.id) }
                } label: {
                    Text(pendingConfirmIDs.contains(match.id) ? "处理中..." : "确认感兴趣")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXPrimaryButtonStyleCompact())
                .disabled(pendingConfirmIDs.contains(match.id))

                HStack(spacing: 8) {
                    Button {
                        Task { await movePriority(index: index, direction: -1) }
                    } label: {
                        Image(systemName: "arrow.up")
                            .font(.caption.weight(.semibold))
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                    .disabled(index == 0 || pendingPriorityIDs.contains(match.id))

                    Button {
                        Task { await movePriority(index: index, direction: 1) }
                    } label: {
                        Image(systemName: "arrow.down")
                            .font(.caption.weight(.semibold))
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                    .disabled(index == orderedCandidates.count - 1 || pendingPriorityIDs.contains(match.id))

                    NavigationLink {
                        DecisionView(store: store, matchID: match.id, candidateUserID: match.candidateUserId)
                    } label: {
                        Label("查看决策", systemImage: "doc.text.magnifyingglass")
                            .font(.caption.weight(.medium))
                    }
                    .buttonStyle(HXSecondaryButtonStyle())

                    Button {
                        openFeedback(matchID: match.id)
                    } label: {
                        Label("告诉AI", systemImage: "bubble.left.and.text.bubble.right")
                            .font(.caption.weight(.medium))
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                }
            }
        }
        .hxCard()
    }

    private func receivedCard(_ item: ReceivedInterestItem) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("用户 \(item.requesterUserId)")
                        .font(.headline)
                        .foregroundStyle(HXColor.textPrimary)

                    HStack(spacing: 6) {
                        Text("匹配度")
                            .font(.subheadline)
                        Text(scoreText(item.score ?? 0))
                            .font(.subheadline.weight(.semibold))
                    }
                    .foregroundStyle(HXColor.textSecondary)
                }
                Spacer()
                Text(statusLabel(item.status))
                    .hxStatusBadge(color: statusColor(item.status))
            }

            if let reason = item.aiReasonText, !reason.isEmpty {
                Text(reason)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineLimit(3)
            }

            if let deadlineLine = deadlineText(item.waitDeadline) {
                HStack(spacing: 4) {
                    Image(systemName: deadlineLine.urgent ? "exclamationmark.triangle.fill" : "clock")
                        .font(.caption2)
                    Text(deadlineLine.text)
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(deadlineLine.urgent ? HXColor.statusRed : HXColor.textTertiary)
            }

            NavigationLink {
                DecisionView(store: store, matchID: item.matchId, candidateUserID: item.requesterUserId)
            } label: {
                Text("查看决策")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(HXPrimaryButtonStyleCompact())
        }
        .hxCard()
    }

    private var feedbackSheet: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 12) {
                Text("告诉 AI 你的感受")
                    .font(.title3.weight(.bold))
                    .foregroundStyle(HXColor.textPrimary)

                Text("你的反馈将帮助系统更好理解你的偏好")
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)

                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 10) {
                        ForEach(feedbackTagOptions, id: \.self) { tag in
                            Button {
                                toggleFeedbackTag(tag)
                            } label: {
                                HStack {
                                    Text(tag)
                                        .font(.subheadline)
                                        .foregroundStyle(
                                            feedbackSelectedTags.contains(tag)
                                                ? HXColor.accent
                                                : HXColor.textPrimary
                                        )
                                    Spacer()
                                    if feedbackSelectedTags.contains(tag) {
                                        Image(systemName: "checkmark.circle.fill")
                                            .foregroundStyle(HXColor.statusGreen)
                                    }
                                }
                                .padding(.horizontal, 12)
                                .padding(.vertical, 10)
                                .background(
                                    feedbackSelectedTags.contains(tag)
                                        ? HXColor.accentLight
                                        : HXColor.cardBackground,
                                    in: RoundedRectangle(cornerRadius: 12, style: .continuous)
                                )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }

                TextField(
                    "",
                    text: $feedbackText,
                    prompt: Text("也可以补充一句你的真实想法")
                        .foregroundStyle(HXColor.textTertiary),
                    axis: .vertical
                )
                .lineLimit(3 ... 6)
                .padding(10)
                .background(
                    HXColor.cardBackground,
                    in: RoundedRectangle(cornerRadius: 12, style: .continuous)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(HXColor.cardStroke, lineWidth: 1)
                )

                Button {
                    Task { await submitFeedback() }
                } label: {
                    Text(isSubmittingFeedback ? "提交中..." : "提交反馈")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXPrimaryButtonStyle())
                .disabled(isSubmittingFeedback)
            }
            .padding(16)
            .background(HXColor.pageBackground)
            .navigationTitle("反馈")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("关闭") {
                        closeFeedback()
                    }
                    .foregroundStyle(HXColor.accent)
                }
            }
        }
    }

    private var orderedCandidates: [MatchItem] {
        if orderedIDs.isEmpty {
            return candidates
        }
        let orderMap = Dictionary(uniqueKeysWithValues: orderedIDs.enumerated().map { ($1, $0) })
        return candidates.sorted { lhs, rhs in
            let li = orderMap[lhs.id] ?? .max
            let ri = orderMap[rhs.id] ?? .max
            if li == ri {
                return lhs.score > rhs.score
            }
            return li < ri
        }
    }

    private func loadCandidates() async {
        isLoadingCandidates = true
        defer { isLoadingCandidates = false }
        do {
            let response = try await store.matchService.getMatches()
            candidates = response.matches
            syncOrder(with: response.matches)
            let hasHeartbeat = response.matches.contains { $0.status == "heartbeat" }
            store.setHasHeartbeat(hasHeartbeat)
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func loadReceivedIfNeeded(force: Bool = false) async {
        if isLoadingReceived { return }
        if !force && !receivedItems.isEmpty { return }
        isLoadingReceived = true
        defer { isLoadingReceived = false }
        do {
            let response = try await store.matchService.getReceivedInterests()
            receivedItems = response.received
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func syncOrder(with matches: [MatchItem]) {
        let ids = matches.map(\.id)
        if orderedIDs.count == ids.count && Set(orderedIDs) == Set(ids) {
            return
        }

        let sorted = matches
            .sorted { lhs, rhs in
                let lp = lhs.interestPriority ?? Int.max
                let rp = rhs.interestPriority ?? Int.max
                if lp == rp {
                    return lhs.score > rhs.score
                }
                return lp < rp
            }
            .map(\.id)
        orderedIDs = sorted
    }

    private func movePriority(index: Int, direction: Int) async {
        let next = index + direction
        guard next >= 0, next < orderedCandidates.count else { return }
        let sourceID = orderedCandidates[index].id
        var ids = orderedIDs
        guard let sourcePos = ids.firstIndex(of: sourceID) else { return }

        let targetID = orderedCandidates[next].id
        guard let targetPos = ids.firstIndex(of: targetID) else { return }

        pendingPriorityIDs.insert(sourceID)
        ids.swapAt(sourcePos, targetPos)
        orderedIDs = ids

        do {
            let newRank = targetPos + 1
            _ = try await store.matchService.updatePriority(matchID: sourceID, priority: newRank)
        } catch {
            store.errorMessage = error.localizedDescription
            await loadCandidates()
        }

        pendingPriorityIDs.remove(sourceID)
    }

    private func confirm(matchID: Int) async {
        if pendingConfirmIDs.contains(matchID) { return }
        pendingConfirmIDs.insert(matchID)
        defer { pendingConfirmIDs.remove(matchID) }

        do {
            _ = try await store.matchService.confirmMatch(matchID: matchID)
            await loadCandidates()
            await loadReceivedIfNeeded(force: true)
            await store.refreshHeartbeatState()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func openFeedback(matchID: Int) {
        feedbackMatchID = matchID
        feedbackText = ""
        feedbackSelectedTags.removeAll()
    }

    private func closeFeedback() {
        feedbackMatchID = nil
        feedbackText = ""
        feedbackSelectedTags.removeAll()
        isSubmittingFeedback = false
    }

    private func toggleFeedbackTag(_ tag: String) {
        if feedbackSelectedTags.contains(tag) {
            feedbackSelectedTags.remove(tag)
        } else {
            feedbackSelectedTags.insert(tag)
        }
    }

    private func submitFeedback() async {
        guard !isSubmittingFeedback, let matchID = feedbackMatchID else { return }
        isSubmittingFeedback = true
        defer { isSubmittingFeedback = false }

        do {
            let text = feedbackText.trimmingCharacters(in: .whitespacesAndNewlines)
            let tags = feedbackSelectedTags.isEmpty ? nil : Array(feedbackSelectedTags)
            _ = try await store.matchService.submitFeedback(
                matchID: matchID,
                text: text.isEmpty ? nil : text,
                tags: tags
            )
            closeFeedback()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func scoreText(_ score: Double) -> String {
        let pct = max(0, min(score, 1)) * 100
        return String(format: "%.0f%%", pct)
    }

    private func statusLabel(_ status: String) -> String {
        switch status {
        case "heartbeat": return "心动"
        case "mutual": return "双向确认"
        case "pending": return "待确认"
        default: return status
        }
    }

    private func statusColor(_ status: String) -> Color {
        switch status {
        case "heartbeat": return HXColor.statusRed
        case "mutual": return HXColor.statusGreen
        default: return HXColor.statusGray
        }
    }

    private func deadlineText(_ raw: String?) -> (text: String, urgent: Bool)? {
        guard let raw, !raw.isEmpty else { return nil }
        let formatter = ISO8601DateFormatter()
        let target = formatter.date(from: raw) ?? ISO8601DateFormatter().date(from: raw)
        guard let target else { return nil }

        let seconds = target.timeIntervalSince(Date())
        let days = Int(ceil(seconds / 86400))
        if days < 0 {
            return ("已过等待时限", true)
        }
        if days == 0 {
            return ("等待回应截止：今天", true)
        }
        return ("等待回应截止：\(days) 天后", days <= 2)
    }
}
