import PhotosUI
import SwiftUI

struct ProfileView: View {
    @Bindable var store: AppStore

    @State private var isLoading = false
    @State private var loadFailed = false
    @State private var profile: UserProfileResponse?
    @State private var relationshipProfile: RelationshipProfileResponse?
    @State private var verifyStatus: VerifyStatusResponse?
    @State private var sessions: [ConversationSessionItem] = []

    @State private var isEditingBasic = false
    @State private var isEditingRelationship = false
    @State private var avatarItem: PhotosPickerItem?
    @State private var isUploadingAvatar = false
    @State private var pendingTraitRefreshCount = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: HXSpacing.lg) {
                    if profile == nil && loadFailed {
                        HXInlineRetry(message: "无法加载个人资料，请检查网络后重试") {
                            Task { await load() }
                        }
                    } else {
                        headerCard
                        archiveOverviewCard
                        traitsCard
                        traitRefreshEntry
                        verifySummaryCard
                        historyCard
                        NavigationLink {
                            ImprovementPlanView(store: store)
                        } label: {
                            Label("查看吸引力和关系提升计划", systemImage: "chart.line.uptrend.xyaxis")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(HXSecondaryButtonStyle())
                        NavigationLink {
                            MemoryInsightsView(store: store)
                        } label: {
                            Label("查看记忆洞察", systemImage: "brain.head.profile")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(HXSecondaryButtonStyle())
                        NavigationLink {
                            VerifyView(store: store)
                        } label: {
                            Label("进入可信度管理", systemImage: "checkmark.seal")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(HXPrimaryButtonStyle())
                    }
                }
                .padding(HXSpacing.lg)
            }
            .scrollIndicators(.hidden)
            .background(HXColor.pageBackground)
            .navigationTitle("我的")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    NavigationLink {
                        SettingsView(store: store)
                    } label: {
                        Image(systemName: "gearshape")
                            .foregroundStyle(HXColor.accent)
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        isEditingBasic = true
                    } label: {
                        Image(systemName: "square.and.pencil")
                            .foregroundStyle(HXColor.accent)
                    }
                }
            }
            .task {
                await load()
            }
            .refreshable {
                await load()
            }
            .onChange(of: avatarItem) { _, newItem in
                guard let newItem else { return }
                Task { await uploadAvatar(newItem) }
            }
            .sheet(isPresented: $isEditingBasic) {
                EditBasicInfoSheet(
                    nickname: profile?.nickname ?? "",
                    age: profile?.age,
                    gender: profile?.gender,
                    location: profile?.location,
                    occupation: profile?.occupation,
                    onSave: { patch in
                        await saveBasicInfo(patch)
                    }
                )
            }
            .sheet(isPresented: $isEditingRelationship) {
                EditRelationshipSheet(
                    selfProfile: relationshipProfile?.selfProfile ?? [],
                    idealPartner: relationshipProfile?.idealPartnerProfile ?? [],
                    priorities: relationshipProfile?.relationshipPriorities ?? [],
                    growth: relationshipProfile?.growthPlan ?? [],
                    onSave: { patch in
                        await saveRelationshipProfile(patch)
                    }
                )
            }
        }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: HXSpacing.lg) {
            if isLoading && profile == nil {
                HStack {
                    ProgressView()
                        .tint(HXColor.accent)
                    Text("正在加载资料...")
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                }
                .frame(maxWidth: .infinity, alignment: .center)
                .padding(.vertical, HXSpacing.xl)
            } else {
                HStack(alignment: .center, spacing: HXSpacing.lg) {
                    PhotosPicker(selection: $avatarItem, matching: .images) {
                        ZStack(alignment: .bottomTrailing) {
                            HXAvatar(
                                urlString: profile?.avatarUrl,
                                name: profile?.nickname,
                                size: 76
                            )
                            ZStack {
                                Circle()
                                    .fill(HXColor.accentGradient)
                                    .frame(width: 26, height: 26)
                                if isUploadingAvatar {
                                    ProgressView()
                                        .controlSize(.mini)
                                        .tint(.white)
                                } else {
                                    Image(systemName: "camera.fill")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundStyle(.white)
                                }
                            }
                            .overlay(Circle().stroke(.white, lineWidth: 2))
                        }
                    }
                    .disabled(isUploadingAvatar)

                    VStack(alignment: .leading, spacing: HXSpacing.sm) {
                        Text(displayName)
                            .hxHeadline()
                        Text(profileMetaLine)
                            .font(.subheadline)
                            .foregroundStyle(HXColor.textSecondary)
                    }
                    Spacer(minLength: 0)
                }

                Text("这里不是静态资料页，而是你在合拍实验室里的长期婚恋档案。你的表达、偏好与真实度状态，都会在这里持续沉淀。")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(3)

                HStack(spacing: HXSpacing.md) {
                    summaryChip(title: "档案状态", value: profileStageTitle, icon: "doc.text")
                    summaryChip(title: "真实性", value: verifyHeadline, icon: "checkmark.shield")
                }
            }
        }
        .padding(HXSpacing.lg + 2)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            HXColor.heroGradient,
            in: RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
                .stroke(HXColor.cardStroke, lineWidth: 1)
        )
        .shadow(color: HXColor.cardShadow, radius: 16, x: 0, y: 10)
    }

    private var archiveOverviewCard: some View {
        HStack(spacing: HXSpacing.md) {
            HXMetricTile(
                title: "结构化板块",
                value: "\(filledBlockCount)",
                note: "自我 / 理想对象 / 优先级 / 提升",
                systemImage: "square.grid.2x2"
            )
            HXMetricTile(
                title: "当前特质",
                value: "\(profile?.traits.count ?? 0)",
                note: "已沉淀到个人档案",
                systemImage: "sparkles"
            )
        }
    }

    private var traitsCard: some View {
        VStack(alignment: .leading, spacing: HXSpacing.lg) {
            HXSectionHeader(
                "婚恋档案概览",
                subtitle: "AI 整理的 4 个关系板块",
                systemImage: "person.text.rectangle"
            ) {
                Button {
                    isEditingRelationship = true
                } label: {
                    Text("编辑")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                }
                .buttonStyle(.plain)
            }

            if hasAnyStructuredContent {
                VStack(spacing: HXSpacing.md) {
                    ForEach(structuredTraitSections) { section in
                        VStack(alignment: .leading, spacing: HXSpacing.md) {
                            Text(section.title)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(HXColor.textPrimary)

                            if section.tags.isEmpty {
                                Text(section.emptyText)
                                    .font(.caption)
                                    .foregroundStyle(HXColor.textSecondary)
                            } else {
                                LazyVGrid(
                                    columns: [GridItem(.adaptive(minimum: 96), alignment: .leading)],
                                    alignment: .leading,
                                    spacing: HXSpacing.md
                                ) {
                                    ForEach(Array(section.tags.prefix(6)), id: \.self) { tag in
                                        HXChip(text: tag)
                                    }
                                }
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(HXSpacing.md)
                        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                }
            } else {
                HXEmptyState(
                    systemImage: "wand.and.stars",
                    title: "档案还在形成中",
                    message: "完成更多表达后，这里会展示你当前的婚恋画像和关系方向。",
                    actionTitle: "手动补充",
                    action: { isEditingRelationship = true }
                )
            }
        }
        .hxElevatedCard()
    }

    private var traitRefreshEntry: some View {
        NavigationLink {
            TraitRefreshReviewView(store: store)
        } label: {
            HStack(spacing: HXSpacing.md) {
                Image(systemName: "sparkles")
                    .font(.headline)
                    .foregroundStyle(HXColor.accent)
                    .frame(width: 36, height: 36)
                    .background(HXColor.accentSoftFill, in: Circle())
                VStack(alignment: .leading, spacing: 2) {
                    Text("认知更新")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text(pendingTraitRefreshCount > 0 ? "AI 发现了新线索，点击确认是否写入档案" : "暂无待确认的更新")
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                        .lineLimit(2)
                }
                Spacer(minLength: HXSpacing.sm)
                if pendingTraitRefreshCount > 0 {
                    Text("\(pendingTraitRefreshCount)")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(HXColor.accent, in: Capsule())
                }
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textTertiary)
            }
            .padding(HXSpacing.lg)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
                    .stroke(HXColor.cardStroke, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }

    private var verifySummaryCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("可信度管理", systemImage: "checkmark.seal")

            Text("合拍不是只看标签。真实照片、学历、收入、视频等资料会持续提升你的资料可信度，也能让对方更放心进入下一步。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(2)

            HStack(spacing: 10) {
                verifyStat(
                    icon: "checkmark.shield.fill",
                    color: HXColor.statusGreen,
                    text: "已通过 \(approvedVerifyCount) 项"
                )
                verifyStat(
                    icon: "clock.fill",
                    color: HXColor.accent,
                    text: "审核中 \(pendingVerifyCount) 项"
                )
            }

            NavigationLink {
                VerifyView(store: store)
            } label: {
                HStack {
                    Text("去补充真实性资料")
                        .font(.subheadline.weight(.semibold))
                    Spacer()
                    Image(systemName: "chevron.right")
                        .font(.caption2.weight(.bold))
                }
                .foregroundStyle(HXColor.accent)
            }
            .buttonStyle(.plain)
        }
        .hxElevatedCard()
    }

    private var historyCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("会话历史", systemImage: "clock.arrow.circlepath")

            Text("你的 AI 陪伴、onboarding 与倾听记录都会逐步汇总到这里。清空历史会重新打开 onboarding，但不会重新展示 Intro。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(2)

            NavigationLink {
                ChatHistoryView(
                    sessions: $sessions,
                    selectedSessionID: nil,
                    onSelect: { sessionID in
                        store.pendingSessionID = sessionID
                    },
                    onDeleteRisk: { sessionID in
                        try await store.conversationService.checkDeleteRisk(for: sessionID)
                    },
                    onDelete: { sessionID in
                        do {
                            _ = try await store.conversationService.deleteSession(sessionID)
                            sessions.removeAll { $0.sessionId == sessionID }
                        } catch {
                            store.errorMessage = error.localizedDescription
                        }
                    },
                    onFetchClearStats: {
                        try await store.conversationService.getClearStats()
                    },
                    onClearAll: {
                        do {
                            _ = try await store.conversationService.clearAllSessions()
                            store.resetOnboardingProgressAfterHistoryClear()
                            sessions.removeAll()
                            await load()
                        } catch {
                            store.errorMessage = error.localizedDescription
                        }
                    },
                    onError: { message in
                        store.errorMessage = message
                    }
                )
            } label: {
                HStack {
                    Image(systemName: "clock.arrow.circlepath")
                        .font(.system(size: 16, weight: .medium))
                        .foregroundStyle(HXColor.accent)
                    Text("查看全部历史")
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textPrimary)
                    Spacer()
                    Text("\(sessions.count) 个会话")
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                    Image(systemName: "chevron.right")
                        .font(.caption2)
                        .foregroundStyle(HXColor.textTertiary)
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 12)
                .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12))
            }
            .buttonStyle(.plain)
        }
        .hxElevatedCard()
    }

    private var profileMetaLine: String {
        let age = profile?.age.map { "\($0) 岁" } ?? "年龄待补充"
        let location = (profile?.location?.isEmpty == false ? profile?.location : nil) ?? "未设置城市"
        var parts = [age, location]
        if let occupation = profile?.occupation, !occupation.isEmpty {
            parts.append(occupation)
        }
        return parts.joined(separator: " · ")
    }

    private var profileStageTitle: String {
        switch profile?.onboardingStage {
        case "active":
            return "档案已建立"
        case "completed", "confirmed":
            return "档案已确认"
        default:
            return "尚未建立档案"
        }
    }

    private var verifyHeadline: String {
        if approvedVerifyCount > 0 {
            return "已通过 \(approvedVerifyCount) 项"
        }
        if pendingVerifyCount > 0 {
            return "有资料审核中"
        }
        return "待补充"
    }

    private var approvedVerifyCount: Int {
        verifyStatus?.documents.filter { $0.status == "approved" }.count ?? 0
    }

    private var pendingVerifyCount: Int {
        verifyStatus?.documents.filter { $0.status == "pending" }.count ?? 0
    }

    private var structuredTraitSections: [StructuredReviewSection] {
        if let relationshipProfile {
            return [
                StructuredReviewSection(
                    id: "self_profile",
                    title: "我理解的你",
                    subtitle: "帮助你更清楚自己在关系里的真实样子",
                    emptyText: "继续多聊一些，我会更了解你的特质和状态",
                    tags: relationshipProfile.selfProfile
                ),
                StructuredReviewSection(
                    id: "ideal_partner_profile",
                    title: "你的理想对象画像",
                    subtitle: "我会把你真正看重的特质慢慢收敛出来",
                    emptyText: "目前还缺少理想对象线索，可以在后续继续补充",
                    tags: relationshipProfile.idealPartnerProfile
                ),
                StructuredReviewSection(
                    id: "relationship_priorities",
                    title: "你的婚恋优先级",
                    subtitle: "这些会影响后续推荐和关系推进建议",
                    emptyText: "目前优先级信息还不够完整",
                    tags: relationshipProfile.relationshipPriorities
                ),
                StructuredReviewSection(
                    id: "growth_plan",
                    title: "给你的提升建议",
                    subtitle: "先从最值得优先调整的方向开始",
                    emptyText: "我还需要更多上下文才能形成更稳定的建议",
                    tags: relationshipProfile.growthPlan
                ),
            ]
        }
        return buildStructuredReviewSections(from: profile?.traits ?? [])
    }

    private func summaryChip(title: String, value: String, icon: String) -> some View {
        HStack(spacing: 8) {
            Image(systemName: icon)
                .font(.caption2.weight(.bold))
                .foregroundStyle(HXColor.accent)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.caption2)
                    .foregroundStyle(HXColor.textTertiary)
                Text(value)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textPrimary)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(HXColor.surfaceGlassSecondary, in: Capsule())
        .overlay(Capsule().stroke(HXColor.cardStroke, lineWidth: 1))
    }

    private func verifyStat(icon: String, color: Color, text: String) -> some View {
        HStack(spacing: 6) {
            Image(systemName: icon)
                .font(.caption)
                .foregroundStyle(color)
            Text(text)
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(color.opacity(0.10), in: Capsule())
    }

    private var displayName: String {
        if let nickname = profile?.nickname, !nickname.isEmpty {
            return nickname
        }
        return "我的主页"
    }

    private var filledBlockCount: Int {
        guard let rp = relationshipProfile else { return 0 }
        return [
            rp.selfProfile,
            rp.idealPartnerProfile,
            rp.relationshipPriorities,
            rp.growthPlan,
        ].filter { !$0.isEmpty }.count
    }

    private var hasAnyStructuredContent: Bool {
        if let rp = relationshipProfile {
            return !(rp.selfProfile.isEmpty
                && rp.idealPartnerProfile.isEmpty
                && rp.relationshipPriorities.isEmpty
                && rp.growthPlan.isEmpty)
        }
        return !(profile?.traits.isEmpty ?? true)
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }

        do {
            async let userTask = store.userService.me()
            async let relationshipProfileTask = store.userService.relationshipProfile()
            async let verifyTask = store.verifyService.getStatus()
            async let sessionsTask = store.conversationService.listSessions(limit: 20)
            profile = try await userTask
            relationshipProfile = try await relationshipProfileTask
            verifyStatus = try await verifyTask
            sessions = try await sessionsTask
            loadFailed = false
        } catch {
            loadFailed = (profile == nil)
            if profile != nil {
                store.errorMessage = error.localizedDescription
            }
        }
        // Non-critical: surface how many cognitive updates await confirmation.
        if let refresh = try? await store.userService.traitRefreshCandidates(status: "pending", limit: 50) {
            pendingTraitRefreshCount = refresh.candidates.count
        }
    }

    private func uploadAvatar(_ item: PhotosPickerItem) async {
        isUploadingAvatar = true
        defer {
            isUploadingAvatar = false
            avatarItem = nil
        }
        do {
            guard let data = try await item.loadTransferable(type: Data.self) else { return }
            let response = try await store.userService.uploadAvatar(
                data: data,
                mimeType: "image/jpeg",
                fileName: "avatar.jpg"
            )
            if let current = profile {
                profile = UserProfileResponse(
                    id: current.id,
                    nickname: current.nickname,
                    gender: current.gender,
                    age: current.age,
                    location: current.location,
                    occupation: current.occupation,
                    avatarUrl: response.avatarUrl,
                    verificationStatus: current.verificationStatus,
                    onboardingStage: current.onboardingStage,
                    traits: current.traits
                )
            }
            store.showToast("头像已更新")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func saveBasicInfo(_ patch: UserProfilePatch) async {
        do {
            profile = try await store.userService.patchMe(patch)
            store.showToast("资料已保存")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func saveRelationshipProfile(_ patch: RelationshipProfilePatch) async {
        do {
            relationshipProfile = try await store.userService.patchRelationshipProfile(patch)
            store.showToast("关系档案已保存")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }
}

// MARK: - Edit Basic Info Sheet

private struct EditBasicInfoSheet: View {
    @Environment(\.dismiss) private var dismiss

    @State private var nickname: String
    @State private var ageText: String
    @State private var gender: String
    @State private var location: String
    @State private var occupation: String
    @State private var isSaving = false

    let onSave: (UserProfilePatch) async -> Void

    init(
        nickname: String,
        age: Int?,
        gender: String?,
        location: String?,
        occupation: String?,
        onSave: @escaping (UserProfilePatch) async -> Void
    ) {
        _nickname = State(initialValue: nickname)
        _ageText = State(initialValue: age.map(String.init) ?? "")
        _gender = State(initialValue: gender ?? "")
        _location = State(initialValue: location ?? "")
        _occupation = State(initialValue: occupation ?? "")
        self.onSave = onSave
    }

    private let genderOptions: [(label: String, value: String)] = [
        ("女", "female"), ("男", "male"), ("其他", "other"),
    ]

    var body: some View {
        NavigationStack {
            Form {
                Section("基础资料") {
                    LabeledProfileField(label: "昵称", text: $nickname, placeholder: "你的昵称")
                    LabeledProfileField(label: "城市", text: $location, placeholder: "你所在的城市")
                    LabeledProfileField(label: "职业", text: $occupation, placeholder: "你的职业")
                    HStack {
                        Text("年龄")
                            .foregroundStyle(HXColor.textSecondary)
                        Spacer()
                        TextField("年龄", text: $ageText)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.trailing)
                            .frame(width: 80)
                    }
                }

                Section("性别") {
                    Picker("性别", selection: $gender) {
                        Text("未设置").tag("")
                        ForEach(genderOptions, id: \.value) { option in
                            Text(option.label).tag(option.value)
                        }
                    }
                    .pickerStyle(.segmented)
                }
            }
            .scrollContentBackground(.hidden)
            .background(HXColor.pageBackground)
            .navigationTitle("编辑资料")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button {
                        Task { await save() }
                    } label: {
                        if isSaving {
                            ProgressView()
                        } else {
                            Text("保存").fontWeight(.semibold)
                        }
                    }
                    .disabled(isSaving)
                }
            }
        }
    }

    private func save() async {
        isSaving = true
        let trimmedAge = Int(ageText.trimmingCharacters(in: .whitespaces))
        let patch = UserProfilePatch(
            nickname: nickname.isEmpty ? nil : nickname,
            gender: gender.isEmpty ? nil : gender,
            age: trimmedAge,
            location: location.isEmpty ? nil : location,
            occupation: occupation.isEmpty ? nil : occupation
        )
        await onSave(patch)
        isSaving = false
        dismiss()
    }
}

private struct LabeledProfileField: View {
    let label: String
    @Binding var text: String
    var placeholder: String = ""

    var body: some View {
        HStack {
            Text(label)
                .foregroundStyle(HXColor.textSecondary)
            Spacer()
            TextField(placeholder, text: $text)
                .multilineTextAlignment(.trailing)
        }
    }
}

// MARK: - Edit Relationship Sheet

private struct EditRelationshipSheet: View {
    @Environment(\.dismiss) private var dismiss

    @State private var selfText: String
    @State private var idealText: String
    @State private var priorityText: String
    @State private var growthText: String
    @State private var isSaving = false

    let onSave: (RelationshipProfilePatch) async -> Void

    init(
        selfProfile: [String],
        idealPartner: [String],
        priorities: [String],
        growth: [String],
        onSave: @escaping (RelationshipProfilePatch) async -> Void
    ) {
        _selfText = State(initialValue: selfProfile.joined(separator: "\n"))
        _idealText = State(initialValue: idealPartner.joined(separator: "\n"))
        _priorityText = State(initialValue: priorities.joined(separator: "\n"))
        _growthText = State(initialValue: growth.joined(separator: "\n"))
        self.onSave = onSave
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("每行填写一条，描述会沉淀进你的长期婚恋档案，并帮助推荐解释更准确。")
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)

                    blockEditor(title: "我理解的你", text: $selfText)
                    blockEditor(title: "理想对象画像", text: $idealText)
                    blockEditor(title: "婚恋优先级", text: $priorityText)
                    blockEditor(title: "提升建议", text: $growthText)
                }
                .padding(16)
            }
            .background(HXColor.pageBackground)
            .navigationTitle("编辑婚恋档案")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button {
                        Task { await save() }
                    } label: {
                        if isSaving {
                            ProgressView()
                        } else {
                            Text("保存").fontWeight(.semibold)
                        }
                    }
                    .disabled(isSaving)
                }
            }
        }
    }

    private func blockEditor(title: String, text: Binding<String>) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(HXColor.textPrimary)
            TextEditor(text: text)
                .frame(minHeight: 92)
                .padding(8)
                .scrollContentBackground(.hidden)
                .background(
                    HXColor.cardBackgroundMuted,
                    in: RoundedRectangle(cornerRadius: 12, style: .continuous)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(HXColor.cardStroke, lineWidth: 1)
                )
        }
        .hxCard()
    }

    private func lines(_ text: String) -> [String] {
        text
            .split(separator: "\n")
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
    }

    private func save() async {
        isSaving = true
        let patch = RelationshipProfilePatch(
            selfProfile: lines(selfText),
            idealPartnerProfile: lines(idealText),
            relationshipPriorities: lines(priorityText),
            growthPlan: lines(growthText)
        )
        await onSave(patch)
        isSaving = false
        dismiss()
    }
}
