import SwiftUI

private enum MatchesSubTab: String, CaseIterable, Identifiable {
    case candidates
    case expressed
    case received

    var id: String { rawValue }

    var title: String {
        switch self {
        case .candidates: return "合拍候选"
        case .expressed: return "已表达"
        case .received: return "收到的心动"
        }
    }
}

/// Gender recall preference. `defaultHetero` maps to nil on the wire, which the
/// backend resolves to the heterosexual opposite-gender default.
private enum GenderPreference: String, CaseIterable, Identifiable {
    case defaultHetero
    case male
    case female
    case any

    var id: String { rawValue }

    var label: String {
        switch self {
        case .defaultHetero: return "异性默认"
        case .male: return "男生"
        case .female: return "女生"
        case .any: return "不限"
        }
    }

    var wireValue: String? {
        switch self {
        case .defaultHetero: return nil
        case .male: return "male"
        case .female: return "female"
        case .any: return "any"
        }
    }

    static func from(_ wire: String?) -> GenderPreference {
        switch wire {
        case "male": return .male
        case "female": return .female
        case "any": return .any
        default: return .defaultHetero
        }
    }
}

struct MatchesView: View {
    @Bindable var store: AppStore

    @State private var subTab: MatchesSubTab = .candidates
    @State private var isLoadingCandidates = false
    @State private var candidatesLoadFailed = false
    @State private var isLoadingReceived = false
    @State private var isLoadingExpressed = false
    @State private var candidates: [MatchItem] = []
    @State private var receivedItems: [ReceivedInterestItem] = []
    @State private var expressedItems: [ExpressedInterestItem] = []
    @State private var localExpressedMatchIDs: Set<Int> = []
    @State private var expressedEndpointUnavailable = false
    @State private var pendingConfirmIDs: Set<Int> = []
    @State private var pendingDeclineIDs: Set<Int> = []
    @State private var feedbackMatchID: Int?
    @State private var declineReasonMatchID: Int?
    @State private var declineReasonText = ""
    @State private var feedbackText = ""
    @State private var feedbackSelectedTags: Set<String> = []
    @State private var isSubmittingFeedback = false
    @State private var isPreferencesPresented = false
    @State private var isLoadingPreferences = false
    @State private var isSavingPreferences = false
    @State private var preferencesMinAge = ""
    @State private var preferencesMaxAge = ""
    @State private var preferencesGender: GenderPreference = .defaultHetero
    @State private var preferencesLocations = ""
    @State private var preferencesDealbreakers = ""
    @State private var preferencesPriorityTags = ""
    @State private var preferencesError: String?
    @State private var billingStatus: MatchBillingStatusResponse?
    @State private var billingCatalog: MatchBillingCatalogResponse?
    @State private var isBillingPresented = false
    @State private var isBillingBusy = false
    @State private var harmonyChatMatch: MatchItem?

    private let feedbackTagOptions = [
        "性格不符", "距离太远", "年龄差距大", "价值观不同",
        "兴趣爱好差异", "外貌不符合偏好", "生活方式不同", "暂时不想恋爱",
    ]

    @State private var feedbackTags: [String] = []

    var body: some View {
        NavigationStack {
            VStack(spacing: HXSpacing.lg) {
                // Editorial header with screen title
                HXScreenHeader(
                    "合拍",
                    subtitle: "结构化画像 + 确定性匹配，不是随机刷卡。"
                )

                // Tab selector
                HXSegmented(selection: $subTab, options: [
                    (label: MatchesSubTab.candidates.title, value: MatchesSubTab.candidates),
                    (label: MatchesSubTab.expressed.title, value: MatchesSubTab.expressed),
                    (label: MatchesSubTab.received.title, value: MatchesSubTab.received)
                ])
                .padding(.horizontal, HXSpacing.lg)

                // Overview metrics card
                overviewMetricsCard
                    .padding(.horizontal, HXSpacing.lg)

                // Content sections
                switch subTab {
                case .candidates:
                    candidatesSection
                case .expressed:
                    expressedSection
                case .received:
                    receivedSection
                }
            }
            .padding(.top, HXSpacing.lg)
            .background(HXColor.pageBackground)
            .task {
                await loadCandidates()
                await loadExpressedIfNeeded()
                await loadReceivedIfNeeded()
                await loadFeedbackTags()
                await loadBilling()
            }
            .onChange(of: subTab) { _, next in
                if next == .received {
                    Task { await loadReceivedIfNeeded(force: true) }
                } else if next == .expressed {
                    Task { await loadExpressedIfNeeded(force: true) }
                }
            }
            .refreshable {
                await loadCandidates()
                await loadBilling()
                if subTab == .received {
                    await loadReceivedIfNeeded(force: true)
                } else if subTab == .expressed {
                    await loadExpressedIfNeeded(force: true)
                }
            }
            .sheet(isPresented: Binding(
                get: { feedbackMatchID != nil },
                set: { if !$0 { feedbackMatchID = nil } }
            )) {
                feedbackSheet
            }
            .sheet(isPresented: Binding(
                get: { declineReasonMatchID != nil },
                set: { if !$0 { declineReasonMatchID = nil; declineReasonText = "" } }
            )) {
                declineReasonSheet
            }
            .sheet(isPresented: $isPreferencesPresented) {
                preferencesSheet
            }
            .sheet(isPresented: $isBillingPresented) {
                billingSheet
            }
            .sheet(item: $harmonyChatMatch) { match in
                HarmonyChatView(store: store, match: match) {
                    harmonyChatMatch = nil
                }
            }
        }
    }

    private var overviewMetricsCard: some View {
        VStack(alignment: .leading, spacing: HXSpacing.lg) {
            HStack(alignment: .center, spacing: HXSpacing.lg) {
                summaryBadge(title: "候选", value: "\(freshCandidates.count)")
                summaryBadge(title: "已表达", value: "\(expressedDisplayCount)")
                summaryBadge(title: "收到的心动", value: "\(receivedItems.count)")
                Spacer(minLength: HXSpacing.md)
                Button {
                    isPreferencesPresented = true
                } label: {
                    Label("匹配偏好", systemImage: "slider.horizontal.3")
                        .font(.caption.weight(.semibold))
                }
                .buttonStyle(HXSecondaryButtonStyle())
                .fixedSize()
                Button {
                    isBillingPresented = true
                } label: {
                    Label("套餐", systemImage: "creditcard")
                        .font(.caption.weight(.semibold))
                }
                .buttonStyle(HXSecondaryButtonStyle())
                .fixedSize()
            }
            if let billingStatus {
                Text(
                    billingStatus.hasActiveCoverage
                    ? "\(billingStatus.activePlanTitle ?? "会员")已生效\(billingStatus.refundPromise ? " · 含退款承诺（演示/待人工）" : " · 无退款承诺")"
                    : "按次 ¥\(Int(billingStatus.perActionPriceYuan))：看照片 / 增加对象（演示支付）"
                )
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
            }
        }
        .hxElevatedCard(padding: HXSpacing.lg)
    }

    private var candidatesSection: some View {
        Group {
            if isLoadingCandidates && freshCandidates.isEmpty {
                ProgressView("正在加载匹配候选...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .padding(.top, 50)
                    .tint(HXColor.accent)
            } else if freshCandidates.isEmpty && candidatesLoadFailed {
                HXInlineRetry(message: "无法加载匹配候选，请检查网络后重试") {
                    Task { await loadCandidates() }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .padding(.top, 40)
            } else if freshCandidates.isEmpty {
                HXEmptyState(
                    systemImage: "person.2.badge.gearshape",
                    title: "暂时没有新候选",
                    message: "已表达兴趣的人会移到「已表达」标签。完成更多表达后会出现新的匹配候选。"
                )
            } else {
                ScrollView {
                    LazyVStack(spacing: HXSpacing.lg) {
                        ForEach(Array(freshCandidates.enumerated()), id: \.element.id) { index, match in
                            candidateCard(match, index: index)
                        }
                    }
                    .padding(.horizontal, HXSpacing.lg)
                    .padding(.bottom, HXSpacing.xxl)
                }
                .scrollIndicators(.hidden)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var preferencesSheet: some View {
        NavigationStack {
            VStack(spacing: 0) {
                ScrollView {
                    VStack(alignment: .leading, spacing: HXSpacing.lg) {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("匹配偏好")
                                .font(.system(size: 28, weight: .semibold))
                                .foregroundStyle(HXColor.textPrimary)
                            Text("用于召回和排序候选。评分仍由确定性规则计算，系统不参与排序决策。")
                                .font(.system(size: 14, weight: .medium))
                                .foregroundStyle(HXColor.textSecondary)
                                .lineSpacing(3)
                        }

                        preferencePanel(
                            icon: "person.2",
                            title: "想遇见谁",
                            subtitle: "默认按你的资料推荐异性，也可以指定性别或不限。"
                        ) {
                            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                                ForEach(GenderPreference.allCases) { option in
                                    genderPreferenceButton(option)
                                }
                            }
                        }

                        preferencePanel(
                            icon: "calendar",
                            title: "年龄范围",
                            subtitle: "留空表示不限制；只接受 18-100 之间的数字。"
                        ) {
                            HStack(spacing: 10) {
                                preferenceField(title: "最小年龄", text: $preferencesMinAge, placeholder: "18")
                                    .keyboardType(.numberPad)
                                preferenceField(title: "最大年龄", text: $preferencesMaxAge, placeholder: "40")
                                    .keyboardType(.numberPad)
                            }
                        }

                        preferencePanel(
                            icon: "mappin.and.ellipse",
                            title: "城市和关键词",
                            subtitle: "用逗号分隔多个偏好，系统会做确定性匹配和加权。"
                        ) {
                            VStack(spacing: HXSpacing.md) {
                                preferenceMultilineField(
                                    title: "偏好城市",
                                    text: $preferencesLocations,
                                    placeholder: "上海，北京，深圳"
                                )
                                preferenceMultilineField(
                                    title: "优先标签",
                                    text: $preferencesPriorityTags,
                                    placeholder: "成长型，稳定沟通，家庭观一致"
                                )
                                preferenceMultilineField(
                                    title: "明确不接受",
                                    text: $preferencesDealbreakers,
                                    placeholder: "异地，长期冷战，婚育目标不一致"
                                )
                            }
                        }

                        if let preferencesError {
                            Label(preferencesError, systemImage: "exclamationmark.circle.fill")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(HXColor.statusRed)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 10)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(HXColor.statusRed.opacity(0.10), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                    }
                    .padding(.horizontal, HXSpacing.lg)
                    .padding(.top, HXSpacing.lg)
                    .padding(.bottom, 112)
                }
                .scrollIndicators(.hidden)

                VStack(spacing: 10) {
                    Button {
                        Task { await savePreferences() }
                    } label: {
                        HStack(spacing: 8) {
                            if isSavingPreferences {
                                ProgressView().tint(.white)
                            }
                            Text(isSavingPreferences ? "保存中..." : "保存匹配偏好")
                                .frame(maxWidth: .infinity)
                        }
                    }
                    .buttonStyle(HXPrimaryButtonStyle())
                    .disabled(isLoadingPreferences || isSavingPreferences)
                }
                .padding(.horizontal, HXSpacing.lg)
                .padding(.top, HXSpacing.md)
                .padding(.bottom, HXSpacing.lg)
                .background(.ultraThinMaterial)
            }
            .background(HXColor.pageBackground)
            .navigationTitle("")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("关闭") {
                        isPreferencesPresented = false
                    }
                    .foregroundStyle(HXColor.accent)
                }
            }
            .task {
                await loadPreferences()
            }
            .overlay {
                if isLoadingPreferences {
                    ProgressView("正在加载偏好...")
                        .padding(16)
                        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
            }
        }
    }

    private var billingSheet: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: HXSpacing.lg) {
                    Text("合拍套餐")
                        .font(.system(size: 28, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text("三年保障包含退款承诺；永久会员无退款；按次解锁 ¥\(Int(billingStatus?.perActionPriceYuan ?? 10))。全部为演示支付，非真实微信支付。")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(3)

                    if let billingStatus, billingStatus.hasActiveCoverage {
                        Text(billingStatus.notice ?? "会员已生效")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HXColor.accent)
                    }

                    ForEach(billingCatalog?.plans.filter { $0.code != "per_action" } ?? []) { plan in
                        Button {
                            Task { await buyPlan(plan.code) }
                        } label: {
                            VStack(alignment: .leading, spacing: 8) {
                                HStack {
                                    Text(plan.title)
                                        .font(.headline)
                                        .foregroundStyle(HXColor.textPrimary)
                                    Spacer()
                                    Text("¥\(Int(plan.priceYuan))")
                                        .font(.headline)
                                        .foregroundStyle(HXColor.accent)
                                }
                                Text(plan.subtitle)
                                    .font(.caption)
                                    .foregroundStyle(HXColor.textSecondary)
                                    .multilineTextAlignment(.leading)
                                Text(plan.refundPromise ? "含三年未婚退款承诺（演示/待人工）" : "无退款承诺")
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(plan.refundPromise ? HXColor.accent : HXColor.textTertiary)
                            }
                            .padding(HXSpacing.lg)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        .disabled(isBillingBusy)
                    }

                    Button {
                        Task { await addMatchSlot() }
                    } label: {
                        Text("增加合拍对象 · ¥\(Int(billingStatus?.perActionPriceYuan ?? 10))（演示支付）")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                    .disabled(isBillingBusy || (billingStatus?.hasActiveCoverage == true))
                }
                .padding(HXSpacing.lg)
            }
            .background(HXColor.pageBackground)
            .navigationTitle("")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("关闭") { isBillingPresented = false }
                        .foregroundStyle(HXColor.accent)
                }
            }
            .task { await loadBilling() }
            .overlay {
                if isBillingBusy {
                    ProgressView("演示支付中...")
                        .padding(16)
                        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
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
                HXEmptyState(
                    systemImage: "heart.text.square",
                    title: "还没有收到心动",
                    message: "当对方先确认感兴趣后，会显示在这里。"
                )
            } else {
                ScrollView {
                    LazyVStack(spacing: HXSpacing.lg) {
                        ForEach(receivedItems) { item in
                            receivedCard(item)
                        }
                    }
                    .padding(.horizontal, HXSpacing.lg)
                    .padding(.bottom, HXSpacing.xxl)
                }
                .scrollIndicators(.hidden)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var expressedSection: some View {
        Group {
            if isLoadingExpressed && expressedItems.isEmpty {
                ProgressView("正在加载已表达的人...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .padding(.top, 50)
                    .tint(HXColor.accent)
            } else if expressedItems.isEmpty && fallbackExpressedMatches.isEmpty {
                HXEmptyState(
                    systemImage: "paperplane",
                    title: "还没有表达过兴趣",
                    message: "点击候选里的确认感兴趣后，会在这里追踪对方是否查看和回应。"
                )
            } else {
                ScrollView {
                    LazyVStack(spacing: HXSpacing.lg) {
                        ForEach(expressedItems) { item in
                            expressedCard(item)
                        }
                        ForEach(fallbackExpressedMatches, id: \.id) { match in
                            fallbackExpressedCard(match)
                        }
                    }
                    .padding(.horizontal, HXSpacing.lg)
                    .padding(.bottom, HXSpacing.xxl)
                }
                .scrollIndicators(.hidden)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func candidateCard(_ match: MatchItem, index: Int) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            // Identity header: small avatar + name + status (info-forward, not photo-forward)
            HStack(alignment: .top, spacing: HXSpacing.md) {
                HXAvatar(
                    urlString: isPhotoUnlocked(match) ? match.profile?.photoURL : nil,
                    name: profileDisplayName(match.profile, fallbackUserID: match.candidateUserId),
                    size: 52
                )

                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline, spacing: HXSpacing.sm) {
                        Text(profileDisplayName(match.profile, fallbackUserID: match.candidateUserId))
                            .font(.headline)
                            .foregroundStyle(HXColor.textPrimary)
                        if match.profile?.isVerified == true {
                            Image(systemName: "checkmark.seal.fill")
                                .font(.caption2)
                                .foregroundStyle(HXColor.accent)
                        }
                        Spacer(minLength: HXSpacing.sm)
                        Text(statusLabel(match.status))
                            .hxStatusBadge(color: statusColor(match.status))
                    }

                    if let profile = match.profile, let meta = profileMetaText(profile) {
                        Text(meta)
                            .font(.caption)
                            .foregroundStyle(HXColor.textTertiary)
                    }

                    if let label = match.profile?.photoPresentationLabel, !label.isEmpty {
                        Text(label)
                            .font(.caption2)
                            .foregroundStyle(HXColor.textSecondary)
                    }

                    HStack(spacing: HXSpacing.sm) {
                        Text("匹配 \(scoreText(match.score))")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HXColor.accent)
                        Text("· 意向顺位第 \(index + 1) 位")
                            .font(.caption)
                            .foregroundStyle(HXColor.textTertiary)
                    }
                }
            }

            // AI reasoning
            if let reason = DisplayLabels.matchReason(match.aiReasonText) {
                Text(reason)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
                    .lineLimit(3)
            }

            preferenceChips(match.profile)

            scoreBreakdownStrip(match.scoreBreakdown)

            if let deadlineLine = deadlineText(match.waitDeadline) {
                HStack(spacing: HXSpacing.xs) {
                    Image(systemName: deadlineLine.urgent ? "exclamationmark.triangle.fill" : "clock")
                        .font(.caption2)
                    Text(deadlineLine.text)
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(deadlineLine.urgent ? HXColor.statusRed : HXColor.textTertiary)
            }

            Divider()
                .padding(.vertical, HXSpacing.xs)

            // Action buttons
            VStack(spacing: HXSpacing.md) {
                if !isPhotoUnlocked(match) {
                    Button {
                        Task { await unlockPhoto(candidateUserID: match.candidateUserId) }
                    } label: {
                        Text(photoUnlockButtonTitle)
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                    .disabled(isBillingBusy)
                }

                Button {
                    harmonyChatMatch = match
                } label: {
                    Text(match.chatRequestedByMe ? "继续聊天" : "申请聊天")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXSecondaryButtonStyle())

                Button {
                    Task { await confirm(matchID: match.id) }
                } label: {
                    Text(pendingConfirmIDs.contains(match.id) ? "处理中..." : "确认感兴趣")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXPrimaryButtonStyleCompact())
                .disabled(pendingConfirmIDs.contains(match.id))

                Button {
                    openFeedback(matchID: match.id)
                } label: {
                    Label("不合适 / 告诉助手", systemImage: "bubble.left.and.text.bubble.right")
                        .font(.caption.weight(.medium))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXSecondaryButtonStyle())
            }
        }
        .hxElevatedCard()
    }

    private func fallbackExpressedCard(_ match: MatchItem) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            HStack(alignment: .top, spacing: HXSpacing.md) {
                HXAvatar(
                    urlString: match.profile?.photoURL,
                    name: profileDisplayName(match.profile, fallbackUserID: match.candidateUserId),
                    size: 52
                )

                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline, spacing: HXSpacing.sm) {
                        Text(profileDisplayName(match.profile, fallbackUserID: match.candidateUserId))
                            .font(.headline)
                            .foregroundStyle(HXColor.textPrimary)
                        if match.profile?.isVerified == true {
                            Image(systemName: "checkmark.seal.fill")
                                .font(.caption2)
                                .foregroundStyle(HXColor.accent)
                        }
                        Spacer(minLength: HXSpacing.sm)
                        Text("等待回应")
                            .hxStatusBadge(color: HXColor.accent)
                    }

                    if let profile = match.profile, let meta = profileMetaText(profile) {
                        Text(meta)
                            .font(.caption)
                            .foregroundStyle(HXColor.textTertiary)
                    }

                    HStack(spacing: HXSpacing.sm) {
                        Text("匹配 \(scoreText(match.score))")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HXColor.accent)
                        Label(
                            expressedEndpointUnavailable ? "等待后端同步查看状态" : "等待对方查看",
                            systemImage: "eye.slash"
                        )
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.textTertiary)
                    }
                }
            }

            if let reason = DisplayLabels.matchReason(match.aiReasonText) {
                Text(reason)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
                    .lineLimit(3)
            }

            preferenceChips(match.profile)

            NavigationLink {
                DecisionView(store: store, matchID: match.id, candidateUserID: match.candidateUserId)
            } label: {
                Label("查看决策", systemImage: "doc.text.magnifyingglass")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(HXPrimaryButtonStyleCompact())
        }
        .hxElevatedCard()
    }

    private func receivedCard(_ item: ReceivedInterestItem) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            // Identity header: small avatar + name + status
            HStack(alignment: .top, spacing: HXSpacing.md) {
                HXAvatar(
                    urlString: item.profile?.photoURL,
                    name: profileDisplayName(item.profile, fallbackUserID: item.requesterUserId),
                    size: 52
                )

                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline, spacing: HXSpacing.sm) {
                        Text(profileDisplayName(item.profile, fallbackUserID: item.requesterUserId))
                            .font(.headline)
                            .foregroundStyle(HXColor.textPrimary)
                        if item.profile?.isVerified == true {
                            Image(systemName: "checkmark.seal.fill")
                                .font(.caption2)
                                .foregroundStyle(HXColor.accent)
                        }
                        Spacer(minLength: HXSpacing.sm)
                        Text(statusLabel(item.status))
                            .hxStatusBadge(color: statusColor(item.status))
                    }

                    if let profile = item.profile, let meta = profileMetaText(profile) {
                        Text(meta)
                            .font(.caption)
                            .foregroundStyle(HXColor.textTertiary)
                    }

                    if let score = item.score {
                        Text("匹配 \(scoreText(score))")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HXColor.accent)
                    }
                }
            }

            // AI reasoning
            if let reason = DisplayLabels.matchReason(item.aiReasonText) {
                Text(reason)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
                    .lineLimit(3)
            }

            preferenceChips(item.profile)

            if let deadlineLine = deadlineText(item.waitDeadline) {
                HStack(spacing: HXSpacing.xs) {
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

            Button {
                declineReasonText = ""
                declineReasonMatchID = item.matchId
            } label: {
                Text(pendingDeclineIDs.contains(item.matchId) ? "处理中..." : "婉拒")
                    .font(.caption.weight(.medium))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(HXSecondaryButtonStyle())
            .disabled(pendingDeclineIDs.contains(item.matchId))
        }
        .hxElevatedCard()
    }

    private func expressedCard(_ item: ExpressedInterestItem) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            HStack(alignment: .top, spacing: HXSpacing.md) {
                HXAvatar(
                    urlString: item.profile?.photoURL,
                    name: profileDisplayName(item.profile, fallbackUserID: item.targetUserId),
                    size: 52
                )

                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline, spacing: HXSpacing.sm) {
                        Text(profileDisplayName(item.profile, fallbackUserID: item.targetUserId))
                            .font(.headline)
                            .foregroundStyle(HXColor.textPrimary)
                        if item.profile?.isVerified == true {
                            Image(systemName: "checkmark.seal.fill")
                                .font(.caption2)
                                .foregroundStyle(HXColor.accent)
                        }
                        Spacer(minLength: HXSpacing.sm)
                        Text(expressedResponseLabel(item))
                            .hxStatusBadge(color: expressedResponseColor(item))
                    }

                    if let profile = item.profile, let meta = profileMetaText(profile) {
                        Text(meta)
                            .font(.caption)
                            .foregroundStyle(HXColor.textTertiary)
                    }

                    HStack(spacing: HXSpacing.sm) {
                        if let score = item.score {
                            Text("匹配 \(scoreText(score))")
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(HXColor.accent)
                        }
                        Label(item.seenByOther ? "对方已查看" : "等待对方查看", systemImage: item.seenByOther ? "eye" : "eye.slash")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(item.seenByOther ? HXColor.statusGreen : HXColor.textTertiary)
                    }
                }
            }

            if let rejection = item.rejectionReason?.trimmingCharacters(in: .whitespacesAndNewlines), !rejection.isEmpty {
                Text("对方婉拒时说：\(rejection)")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
                    .lineLimit(4)
            }

            if let reason = DisplayLabels.matchReason(item.aiReasonText) {
                Text(reason)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
                    .lineLimit(3)
            }

            preferenceChips(item.profile)

            if let deadlineLine = deadlineText(item.waitDeadline) {
                HStack(spacing: HXSpacing.xs) {
                    Image(systemName: deadlineLine.urgent ? "exclamationmark.triangle.fill" : "clock")
                    .font(.caption2)
                    Text(deadlineLine.text)
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(deadlineLine.urgent ? HXColor.statusRed : HXColor.textTertiary)
            }

            NavigationLink {
                DecisionView(store: store, matchID: item.matchId, candidateUserID: item.targetUserId)
            } label: {
                Label("查看决策", systemImage: "doc.text.magnifyingglass")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(HXPrimaryButtonStyleCompact())
        }
        .hxElevatedCard()
    }

    // MARK: - B1 candidate / requester profile rendering

    @ViewBuilder
    private func profileHeaderTitle(profile: CandidateProfile?, fallbackUserID: Int) -> some View {
        HStack(spacing: 6) {
            Text(profileDisplayName(profile, fallbackUserID: fallbackUserID))
                .font(.headline)
                .foregroundStyle(HXColor.textPrimary)
            if profile?.isVerified == true {
                Image(systemName: "checkmark.seal.fill")
                    .font(.caption)
                    .foregroundStyle(HXColor.accent)
            }
        }
    }

    @ViewBuilder
    private func profileMetaLine(_ profile: CandidateProfile?) -> some View {
        if let profile, let meta = profileMetaText(profile) {
            Text(meta)
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
        }
    }

    @ViewBuilder
    private func preferenceChips(_ profile: CandidateProfile?) -> some View {
        if let profile,
           !profile.matchedPreferences.isEmpty || !profile.riskFlags.isEmpty {
            HXChipFlow(spacing: 6) {
                ForEach(profile.matchedPreferences, id: \.self) { text in
                    HXTagChip(text: text, kind: .matched)
                }
                ForEach(profile.riskFlags, id: \.self) { text in
                    HXTagChip(text: text, kind: .risk)
                }
            }
        }
    }

    private func profileDisplayName(_ profile: CandidateProfile?, fallbackUserID: Int) -> String {
        if let name = profile?.nickname, !name.isEmpty {
            return name
        }
        return "用户 \(fallbackUserID)"
    }

    private func profileMetaText(_ profile: CandidateProfile) -> String? {
        var parts: [String] = []
        if let age = profile.age { parts.append("\(age)岁") }
        if let occupation = profile.occupation, !occupation.isEmpty { parts.append(occupation) }
        if let location = profile.location, !location.isEmpty {
            parts.append(DisplayLabels.location(location))
        }
        if let distance = profile.distanceLabel, !distance.isEmpty { parts.append(distance) }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    private var feedbackSheet: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 12) {
                Text("告诉助手 你的感受")
                    .font(.title3.weight(.bold))
                    .foregroundStyle(HXColor.textPrimary)

                Text("你的反馈将帮助系统更好理解你的偏好")
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)

                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 10) {
                        ForEach(resolvedFeedbackTags, id: \.self) { tag in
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

    /// Fresh candidates = matches the user has NOT yet acted on (not confirmed,
    /// not declined) and still pending. Confirmed ones move to the 已表达 tab.
    /// Sorted by compatibility score so the strongest new matches surface first.
    private var freshCandidates: [MatchItem] {
        candidates
            .filter { !isLocallyExpressed($0) && !$0.declinedByMe && $0.status == "pending" }
            .sorted { $0.score > $1.score }
    }

    private var fallbackExpressedMatches: [MatchItem] {
        let apiIDs = Set(expressedItems.map(\.matchId))
        return candidates
            .filter { isLocallyExpressed($0) && !apiIDs.contains($0.id) }
            .sorted { $0.score > $1.score }
    }

    private var expressedDisplayCount: Int {
        expressedItems.count + fallbackExpressedMatches.count
    }

    private func isLocallyExpressed(_ match: MatchItem) -> Bool {
        match.confirmedByMe || localExpressedMatchIDs.contains(match.id)
    }

    private func loadCandidates() async {
        isLoadingCandidates = true
        defer { isLoadingCandidates = false }
        do {
            let response = try await store.matchService.getMatches()
            candidates = response.matches
            await store.refreshHeartbeatState()
            candidatesLoadFailed = false
        } catch {
            candidatesLoadFailed = candidates.isEmpty
            if !candidates.isEmpty {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private var resolvedFeedbackTags: [String] {
        feedbackTags.isEmpty ? feedbackTagOptions : feedbackTags
    }

    private func loadFeedbackTags() async {
        // Non-critical: keep the built-in defaults if the server list is unavailable.
        guard feedbackTags.isEmpty else { return }
        do {
            let response = try await store.matchService.feedbackTags()
            if !response.tags.isEmpty {
                feedbackTags = response.tags
            }
        } catch {
            // Silently fall back to feedbackTagOptions.
        }
    }

    private var photoUnlockButtonTitle: String {
        let price = Int(billingStatus?.perActionPriceYuan ?? 10)
        return "申请看照片 · ¥\(price)（演示支付）"
    }

    private func isPhotoUnlocked(_ match: MatchItem) -> Bool {
        if match.photoUnlocked { return true }
        if billingStatus?.hasActiveCoverage == true { return true }
        return billingStatus?.unlockedCandidateIds.contains(match.candidateUserId) == true
    }

    private func loadBilling() async {
        do {
            async let status = store.matchService.billingStatus()
            async let catalog = store.matchService.billingCatalog()
            billingStatus = try await status
            billingCatalog = try await catalog
        } catch {
            // Non-fatal for older backends; keep paywall CTA with default ¥10.
        }
    }

    private func buyPlan(_ planCode: String) async {
        if isBillingBusy { return }
        isBillingBusy = true
        defer { isBillingBusy = false }
        do {
            let response = try await store.matchService.purchasePlan(planCode: planCode)
            billingStatus = response.status
            store.showToast(response.notice)
            await loadCandidates()
            isBillingPresented = false
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func unlockPhoto(candidateUserID: Int) async {
        if isBillingBusy { return }
        isBillingBusy = true
        defer { isBillingBusy = false }
        do {
            let response = try await store.matchService.purchaseAction(
                action: "unlock_photo",
                candidateUserId: candidateUserID
            )
            billingStatus = response.status
            store.showToast(response.notice)
            await loadCandidates()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func addMatchSlot() async {
        if isBillingBusy { return }
        isBillingBusy = true
        defer { isBillingBusy = false }
        do {
            let response = try await store.matchService.purchaseAction(
                action: "add_match_slot",
                candidateUserId: nil
            )
            billingStatus = response.status
            store.showToast(response.notice)
            await loadCandidates()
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

    private func loadExpressedIfNeeded(force: Bool = false) async {
        if isLoadingExpressed { return }
        if !force && !expressedItems.isEmpty { return }
        isLoadingExpressed = true
        defer { isLoadingExpressed = false }
        do {
            let response = try await store.matchService.getExpressedInterests()
            expressedEndpointUnavailable = false
            for item in response.expressed {
                if let reason = item.rejectionReason {
                    PlanOfferStore.noteRejectionReason(reason)
                }
            }
            expressedItems = response.expressed.sorted { lhs, rhs in
                let lhsScore = lhs.score ?? 0
                let rhsScore = rhs.score ?? 0
                if lhs.otherConfirmed != rhs.otherConfirmed { return lhs.otherConfirmed }
                if lhs.otherDeclined != rhs.otherDeclined { return !lhs.otherDeclined }
                return lhsScore > rhsScore
            }
        } catch {
            if isHTTPNotFound(error) {
                expressedEndpointUnavailable = true
                return
            }
            store.errorMessage = error.localizedDescription
        }
    }

    private func loadPreferences() async {
        if isLoadingPreferences { return }
        isLoadingPreferences = true
        preferencesError = nil
        defer { isLoadingPreferences = false }

        do {
            let response = try await store.matchService.preferences()
            preferencesMinAge = response.minAge.map(String.init) ?? ""
            preferencesMaxAge = response.maxAge.map(String.init) ?? ""
            preferencesGender = GenderPreference.from(response.preferredGender)
            preferencesLocations = response.preferredLocations.joined(separator: "，")
            preferencesDealbreakers = response.dealbreakers.joined(separator: "，")
            preferencesPriorityTags = response.priorityTags.joined(separator: "，")
        } catch {
            preferencesError = error.localizedDescription
        }
    }

    private func savePreferences() async {
        if isSavingPreferences { return }
        preferencesError = nil

        let minAge = parseAge(preferencesMinAge)
        let maxAge = parseAge(preferencesMaxAge)
        if minAge == -1 || maxAge == -1 {
            preferencesError = "年龄只能填写 18-100 之间的数字"
            return
        }
        if minAge > 0, maxAge > 0, minAge > maxAge {
            preferencesError = "最小年龄不能大于最大年龄"
            return
        }

        isSavingPreferences = true
        defer { isSavingPreferences = false }

        do {
            let response = try await store.matchService.patchPreferences(MatchPreferencesPatch(
                minAge: minAge > 0 ? minAge : nil,
                maxAge: maxAge > 0 ? maxAge : nil,
                preferredGender: preferencesGender.wireValue,
                preferredLocations: parsePreferenceList(preferencesLocations),
                dealbreakers: parsePreferenceList(preferencesDealbreakers),
                priorityTags: parsePreferenceList(preferencesPriorityTags)
            ))
            preferencesMinAge = response.minAge.map(String.init) ?? ""
            preferencesMaxAge = response.maxAge.map(String.init) ?? ""
            preferencesGender = GenderPreference.from(response.preferredGender)
            preferencesLocations = response.preferredLocations.joined(separator: "，")
            preferencesDealbreakers = response.dealbreakers.joined(separator: "，")
            preferencesPriorityTags = response.priorityTags.joined(separator: "，")
            isPreferencesPresented = false
            store.showToast("偏好已保存")
        } catch {
            preferencesError = error.localizedDescription
        }
    }

    private func confirm(matchID: Int) async {
        if pendingConfirmIDs.contains(matchID) { return }
        pendingConfirmIDs.insert(matchID)
        defer { pendingConfirmIDs.remove(matchID) }

        do {
            _ = try await store.matchService.confirmMatch(matchID: matchID)
            localExpressedMatchIDs.insert(matchID)
            await loadCandidates()
            await loadExpressedIfNeeded(force: true)
            await loadReceivedIfNeeded(force: true)
            await store.refreshHeartbeatState()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private var declineReasonSheet: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: HXSpacing.md) {
                Text("可以留一句原因，对方会看到。只有能练习的相处方式才会出现提升计划。")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                TextField("例如：聊天时感觉不太会接话", text: $declineReasonText, axis: .vertical)
                    .lineLimit(3...6)
                    .textFieldStyle(.roundedBorder)
                Spacer()
            }
            .padding(HXSpacing.lg)
            .navigationTitle("婉拒")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") {
                        declineReasonMatchID = nil
                        declineReasonText = ""
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("确认婉拒") {
                        guard let matchID = declineReasonMatchID else { return }
                        let reason = declineReasonText
                        declineReasonMatchID = nil
                        declineReasonText = ""
                        Task { await decline(matchID: matchID, reason: reason) }
                    }
                }
            }
        }
        .presentationDetents([.medium])
    }

    private func decline(matchID: Int, reason: String? = nil) async {
        if pendingDeclineIDs.contains(matchID) { return }
        pendingDeclineIDs.insert(matchID)
        defer { pendingDeclineIDs.remove(matchID) }

        do {
            _ = try await store.matchService.declineMatch(matchID: matchID, reason: reason)
            await loadReceivedIfNeeded(force: true)
            await loadExpressedIfNeeded(force: true)
            await loadCandidates()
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
            store.showToast("反馈已提交，谢谢你")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func scoreText(_ score: Double) -> String {
        let pct = max(0, min(score, 1)) * 100
        return String(format: "%.0f%%", pct)
    }

    private func statusLabel(_ status: String) -> String {
        DisplayLabels.matchStatus(status)
    }

    private func statusColor(_ status: String) -> Color {
        switch status {
        case "heartbeat": return HXColor.statusRed
        case "mutual": return HXColor.statusGreen
        default: return HXColor.statusGray
        }
    }

    private func expressedResponseLabel(_ item: ExpressedInterestItem) -> String {
        if item.otherDeclined { return "已婉拒" }
        if item.otherConfirmed || item.status == "mutual" || item.status == "heartbeat" { return "也感兴趣" }
        return "等待回应"
    }

    private func expressedResponseColor(_ item: ExpressedInterestItem) -> Color {
        if item.otherDeclined { return HXColor.statusGray }
        if item.otherConfirmed || item.status == "mutual" || item.status == "heartbeat" { return HXColor.statusGreen }
        return HXColor.accent
    }

    private func isHTTPNotFound(_ error: Error) -> Bool {
        if case let APIError.httpStatus(code, _) = error, code == 404 {
            return true
        }
        return false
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

    private func scoreBreakdownStrip(_ breakdown: [String: Double]) -> some View {
        let ordered = breakdown
            .sorted { lhs, rhs in lhs.value > rhs.value }
            .prefix(3)

        return ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(Array(ordered), id: \.key) { item in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(scoreLabel(item.key))
                            .font(.caption2)
                            .foregroundStyle(HXColor.textTertiary)
                        Text(String(format: "%.0f%%", max(0, min(item.value, 1)) * 100))
                            .font(.caption.weight(.semibold).monospacedDigit())
                            .foregroundStyle(HXColor.textPrimary)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 8)
                    .background(HXColor.cardBackgroundMuted, in: Capsule())
                }
            }
        }
    }

    private func scoreLabel(_ key: String) -> String {
        DisplayLabels.scoreBreakdown(key)
    }

    private func parseAge(_ raw: String) -> Int {
        let value = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if value.isEmpty { return 0 }
        guard let age = Int(value), (18 ... 100).contains(age) else { return -1 }
        return age
    }

    private func parsePreferenceList(_ raw: String) -> [String] {
        raw
            .replacingOccurrences(of: "，", with: ",")
            .replacingOccurrences(of: "、", with: ",")
            .split(separator: ",")
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
    }

    private func preferencePanel<Content: View>(
        icon: String,
        title: String,
        subtitle: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            HStack(alignment: .top, spacing: 10) {
                ZStack {
                    Circle()
                        .fill(HXColor.accentLight)
                        .frame(width: 34, height: 34)
                    Image(systemName: icon)
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(HXColor.accent)
                }

                VStack(alignment: .leading, spacing: 3) {
                    Text(title)
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text(subtitle)
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(HXColor.textTertiary)
                        .lineSpacing(2)
                }
            }

            content()
        }
        .padding(HXSpacing.lg)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(HXColor.cardStroke, lineWidth: 1)
        )
    }

    private func genderPreferenceButton(_ option: GenderPreference) -> some View {
        let selected = preferencesGender == option
        return Button {
            preferencesGender = option
        } label: {
            HStack(spacing: 8) {
                Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(selected ? HXColor.accent : HXColor.textTertiary)
                Text(option.label)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(selected ? HXColor.textPrimary : HXColor.textSecondary)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 11)
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .background(
                selected ? HXColor.accentLight : HXColor.cardBackgroundMuted,
                in: RoundedRectangle(cornerRadius: 13, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 13, style: .continuous)
                    .stroke(selected ? HXColor.accent.opacity(0.28) : HXColor.cardStroke, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }

    private func preferenceField(title: String, text: Binding<String>, placeholder: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title)
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
            TextField("", text: text, prompt: Text(placeholder).foregroundStyle(HXColor.textTertiary))
                .font(.subheadline)
                .padding(10)
                .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
    }

    private func preferenceMultilineField(title: String, text: Binding<String>, placeholder: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(HXColor.textPrimary)
            TextField("", text: text, prompt: Text(placeholder).foregroundStyle(HXColor.textTertiary), axis: .vertical)
                .lineLimit(2 ... 4)
                .font(.subheadline)
                .padding(10)
                .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            Text("用逗号或顿号分隔")
                .font(.caption2)
                .foregroundStyle(HXColor.textTertiary)
        }
    }

    private func summaryBadge(title: String, value: String) -> some View {
        HStack(spacing: 4) {
            Text(value)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(HXColor.textPrimary)
            Text(title)
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 6)
        .background(HXColor.cardBackgroundMuted, in: Capsule())
    }
}

// MARK: - B1 chip rendering

private struct HXTagChip: View {
    enum Kind {
        case matched
        case risk

        var icon: String {
            switch self {
            case .matched: return "checkmark.circle.fill"
            case .risk: return "exclamationmark.triangle.fill"
            }
        }

        var foreground: Color {
            switch self {
            case .matched: return HXColor.statusGreen
            case .risk: return HXColor.statusRed
            }
        }

        var background: Color {
            switch self {
            case .matched: return HXColor.statusGreenBg
            case .risk: return HXColor.statusRedBg
            }
        }
    }

    let text: String
    let kind: Kind

    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: kind.icon)
                .font(.caption2)
            Text(text)
                .font(.caption2.weight(.medium))
                .lineLimit(1)
        }
        .foregroundStyle(kind.foreground)
        .padding(.horizontal, 8)
        .padding(.vertical, 5)
        .background(kind.background, in: Capsule())
    }
}

/// Lightweight wrapping flow layout for chips (iOS 16+).
private struct HXChipFlow: Layout {
    var spacing: CGFloat = 6

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout Void) -> CGSize {
        let maxWidth = proposal.width ?? .infinity
        var rowWidth: CGFloat = 0
        var rowHeight: CGFloat = 0
        var totalHeight: CGFloat = 0
        var totalWidth: CGFloat = 0

        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if rowWidth > 0, rowWidth + spacing + size.width > maxWidth {
                totalHeight += rowHeight + spacing
                totalWidth = max(totalWidth, rowWidth)
                rowWidth = size.width
                rowHeight = size.height
            } else {
                rowWidth += (rowWidth > 0 ? spacing : 0) + size.width
                rowHeight = max(rowHeight, size.height)
            }
        }
        totalHeight += rowHeight
        totalWidth = max(totalWidth, rowWidth)
        return CGSize(width: min(totalWidth, maxWidth), height: totalHeight)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout Void) {
        let maxWidth = bounds.width
        var x = bounds.minX
        var y = bounds.minY
        var rowHeight: CGFloat = 0

        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > bounds.minX, x + size.width - bounds.minX > maxWidth {
                x = bounds.minX
                y += rowHeight + spacing
                rowHeight = 0
            }
            subview.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
        }
    }
}
