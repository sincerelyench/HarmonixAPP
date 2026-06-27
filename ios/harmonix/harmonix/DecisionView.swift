import SwiftUI

struct DecisionView: View {
    @Bindable var store: AppStore
    let matchID: Int
    let candidateUserID: Int

    @State private var isLoading = false
    @State private var loadFailed = false
    @State private var isSubmittingHeartbeat = false
    @State private var decision: MatchDecisionResponse?
    @State private var actionMessage: String?
    @State private var actionMessageIsError = false
    @State private var navigateToHeartbeatChat = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: HXSpacing.md) {
                headerCard

                if let decision {
                    if decision.status == "mutual" {
                        mutualBanner
                    }
                    scoreCard(decision)
                    reasonCard(decision)
                    checksCard(decision)
                    if decision.status != "heartbeat" {
                        heartbeatButton(decision)
                    }
                    if let actionMessage {
                        actionMessageBanner(actionMessage)
                    }
                    if decision.status == "heartbeat" {
                        heartbeatChatEntry
                    }
                } else if isLoading {
                    ProgressView("正在加载决策信息...")
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.vertical, 40)
                } else if loadFailed {
                    HXInlineRetry(message: "无法加载决策信息，请检查网络后重试") {
                        Task { await loadDecision() }
                    }
                    .padding(.top, 20)
                }
            }
            .padding(HXSpacing.lg)
        }
        .background(HXColor.pageBackground)
        .navigationTitle("匹配决策")
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(isPresented: $navigateToHeartbeatChat) {
            RelationshipChatView(store: store, preselectedMatchID: matchID)
        }
        .task {
            await loadDecision()
        }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("用户 \(candidateUserID)")
                .font(.title3.weight(.bold))
                .foregroundStyle(HXColor.textPrimary)
            Text("查看当前关系是否已经进入心动推进阶段")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)

            Text("进入心动后，你可以在心动工作台与对方真实双向聊天，并随时调用 AI 辅助做开场、润色与关系推进建议。")
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
                .lineSpacing(2)
        }
        .hxElevatedCard()
    }

    private var mutualBanner: some View {
        HStack(spacing: HXSpacing.sm) {
            Image(systemName: "heart.fill")
                .font(.subheadline)
                .foregroundStyle(HXColor.statusGreen)
            Text("对方已回应心动，可以进入心动工作台继续推进")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(HXColor.statusGreen)
        }
        .padding(HXSpacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.statusGreenBg, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func scoreCard(_ decision: MatchDecisionResponse) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            Text("匹配分").hxSectionTitle()

            HStack(alignment: .firstTextBaseline, spacing: HXSpacing.sm) {
                Text(scoreText(decision.score ?? 0))
                    .font(.system(size: 36, weight: .bold, design: .rounded))
                    .foregroundStyle(scoreColor(decision.score ?? 0))

                Text(statusText(decision.status, eligible: decision.eligibleForHeartbeat))
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
            }

            if let breakdown = decision.scoreBreakdown, !breakdown.isEmpty {
                HStack(spacing: HXSpacing.sm) {
                    ForEach(breakdown.keys.sorted(), id: \.self) { key in
                        VStack(spacing: HXSpacing.xs) {
                            Text(scoreBreakdownLabel(key))
                                .font(.caption2)
                                .foregroundStyle(HXColor.textTertiary)
                            Text(String(format: "%.0f%%", (breakdown[key] ?? 0) * 100))
                                .font(.caption.weight(.bold).monospacedDigit())
                                .foregroundStyle(HXColor.textPrimary)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, HXSpacing.sm)
                        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: HXRadius.capsule, style: .continuous))
                    }
                }
            }
        }
        .hxElevatedCard()
    }

    private func reasonCard(_ decision: MatchDecisionResponse) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            Text("AI 解释").hxSectionTitle()

            Text(decision.explanation.whyCompatible)
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)

            if !decision.explanation.growthAreas.isEmpty {
                Text("需要关注：\(decision.explanation.growthAreas.joined(separator: " · "))")
                    .font(.caption)
                    .foregroundStyle(HXColor.accent)
            }

            if !decision.explanation.riskFlags.isEmpty {
                Text("风险提示：\(decision.explanation.riskFlags.joined(separator: " · "))")
                    .font(.caption)
                    .foregroundStyle(HXColor.statusRed)
            }
        }
        .hxElevatedCard()
    }

    private func checksCard(_ decision: MatchDecisionResponse) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            Text("规则检查").hxSectionTitle()

            ForEach(decision.ruleChecks.keys.sorted(), id: \.self) { key in
                HStack {
                    Image(systemName: (decision.ruleChecks[key] ?? false) ? "checkmark.circle.fill" : "xmark.circle")
                        .foregroundStyle((decision.ruleChecks[key] ?? false) ? HXColor.statusGreen : HXColor.statusGray)
                    Text(ruleCheckLabel(key))
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                    Spacer()
                }
            }
        }
        .hxElevatedCard()
    }

    private func heartbeatButton(_ decision: MatchDecisionResponse) -> some View {
        Button {
            Task { await sendHeartbeat() }
        } label: {
            HStack(spacing: 6) {
                if isSubmittingHeartbeat {
                    ProgressView()
                        .controlSize(.small)
                        .tint(.white)
                }
                Text(heartbeatButtonTitle(decision))
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(HXPrimaryButtonStyle())
        .disabled(!decision.eligibleForHeartbeat || isSubmittingHeartbeat)
    }

    private var heartbeatChatEntry: some View {
        NavigationLink {
            RelationshipChatView(store: store, preselectedMatchID: matchID)
        } label: {
            Text("进入心动工作台")
                .frame(maxWidth: .infinity)
        }
        .buttonStyle(HXSecondaryButtonStyle())
    }

    private func actionMessageBanner(_ message: String) -> some View {
        Text(message)
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(actionMessageIsError ? HXColor.statusRed : HXColor.statusGreen)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                actionMessageIsError ? HXColor.statusRedBg : HXColor.statusGreenBg,
                in: RoundedRectangle(cornerRadius: 14, style: .continuous)
            )
    }

    private func loadDecision() async {
        isLoading = true
        defer { isLoading = false }
        do {
            decision = try await store.decisionService.getDecision(matchID: matchID)
            loadFailed = false
        } catch {
            loadFailed = (decision == nil)
            if decision != nil {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func sendHeartbeat() async {
        guard !isSubmittingHeartbeat else { return }
        isSubmittingHeartbeat = true
        defer { isSubmittingHeartbeat = false }
        do {
            let response = try await store.decisionService.confirmHeartbeat(matchID: matchID)
            if response.status == "heartbeat" {
                store.setHasHeartbeat(true)
                actionMessage = "已进入心动阶段，可以开始关系推进准备。"
                actionMessageIsError = false
                navigateToHeartbeatChat = true
            } else {
                actionMessage = "心动发送成功，等待对方回应。"
                actionMessageIsError = false
            }
            await loadDecision()
            await store.refreshHeartbeatState()
        } catch {
            actionMessage = error.localizedDescription
            actionMessageIsError = true
            store.errorMessage = error.localizedDescription
        }
    }

    private func heartbeatButtonTitle(_ decision: MatchDecisionResponse) -> String {
        if isSubmittingHeartbeat {
            return "发送中..."
        }
        if !decision.eligibleForHeartbeat {
            return "继续深入了解，心动条件尚未满足"
        }
        if decision.status == "mutual" {
            return "确认心动，开始专属旅程"
        }
        return "发送心动"
    }

    private func statusText(_ status: String, eligible: Bool) -> String {
        if status == "heartbeat" { return "已进入心动阶段" }
        if status == "mutual" { return "双方已互感兴趣" }
        if eligible { return "已满足发送心动条件" }
        return "尚未满足发送心动条件"
    }

    private func scoreText(_ score: Double) -> String {
        let pct = max(0, min(score, 1)) * 100
        return String(format: "%.0f%%", pct)
    }

    private func scoreColor(_ score: Double) -> Color {
        let pct = score * 100
        if pct >= 85 { return HXColor.statusGreen }
        if pct >= 70 { return HXColor.accent }
        return HXColor.textSecondary
    }

    private func scoreBreakdownLabel(_ key: String) -> String {
        switch key {
        case "attachment_style": return "依恋风格"
        case "trait_similarity": return "特质相似"
        case "value_alignment": return "价值观"
        case "lifestyle_fit": return "生活方式"
        case "relationship_goal": return "关系目标"
        default: return key
        }
    }

    private func ruleCheckLabel(_ key: String) -> String {
        switch key {
        case "score_threshold": return "匹配分达标 (>=80%)"
        case "both_active": return "双方档案已激活"
        case "mutual_interested": return "双方已互感兴趣"
        case "stage_ready": return "阶段允许心跳"
        default: return key
        }
    }
}
