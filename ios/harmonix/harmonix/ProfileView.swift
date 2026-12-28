import PhotosUI
import SwiftUI

struct ProfileView: View {
    @Bindable var store: AppStore

    @State private var isLoading = false
    @State private var loadFailed = false
    @State private var profile: UserProfileResponse?
    @State private var relationshipProfile: RelationshipProfileResponse?
    @State private var cityChoice = ""
    @State private var customCity = ""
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
                        cityCard
                        portraitCard
                        archiveOverviewCard
                        traitsCard
                        traitRefreshEntry
                        verifySummaryCard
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
                            DeviceProfileView(store: store)
                        } label: {
                            Label("手机数据画像", systemImage: "iphone.gen3")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(HXSecondaryButtonStyle())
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

                Text("这里不是静态资料页，而是你在合拍AI里的长期婚恋档案。你的表达、偏好与真实度状态，都会在这里持续沉淀。")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(3)

                HStack(spacing: HXSpacing.md) {
                    summaryChip(title: "档案状态", value: profileStageTitle, icon: "doc.text")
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
                subtitle: "助手整理的 4 个关系板块",
                systemImage: "person.text.rectangle"
            )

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
                    message: "完成更多表达后，这里会展示你当前的婚恋画像和关系方向。"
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
                    Text(pendingTraitRefreshCount > 0 ? "助手发现了新线索，点击确认是否写入档案" : "暂无待确认的更新")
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
            HXSectionHeader("真实性资料", systemImage: "checkmark.seal")

            Text("照片、工作、房产、外貌、车产、学历、身份证、婚姻、收入。没有接上自动核验时，状态只有未提交和已提交待审。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(2)

            NavigationLink {
                VerifyView(store: store)
            } label: {
                HStack {
                    Text("打开真实性资料")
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

    private let cityOptions = [
        "北京", "上海", "广州", "深圳", "杭州", "成都", "南京", "武汉", "西安", "重庆",
        "天津", "苏州", "长沙", "郑州", "青岛", "厦门", "合肥", "福州", "济南", "大连", "其他",
    ]

    private var resolvedCity: String {
        let raw = cityChoice == "其他" ? customCity : cityChoice
        let city = raw.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: " ", with: "")
        if city.isEmpty || city == "其他" { return "" }
        return String(city.prefix(20))
    }

    private var cityCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("常住城市", systemImage: "mappin.and.ellipse")
            Text("同城排序用这个城市。改城市不会改匹配分数，也不会改关系状态。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
            Picker("常住城市", selection: $cityChoice) {
                Text("请选择").tag("")
                ForEach(cityOptions, id: \.self) { city in
                    Text(city).tag(city)
                }
            }
            .pickerStyle(.menu)
            if cityChoice == "其他" {
                TextField("填写常住城市", text: $customCity)
                    .textFieldStyle(.roundedBorder)
            }
            Button("保存城市") {
                let city = resolvedCity
                guard !city.isEmpty else {
                    store.errorMessage = "请选择常住城市"
                    return
                }
                Task {
                    await saveBasicInfo(UserProfilePatch(
                        nickname: nil, gender: nil, age: nil, location: city, occupation: nil
                    ))
                    store.cityConfirmedThisLaunch = true
                    store.knownLocation = city
                }
            }
            .buttonStyle(HXSecondaryButtonStyle())
        }
        .hxElevatedCard()
    }

    private var portraitCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("人格画像", subtitle: "按建档、日常陪伴和档案里已经理解到的内容写成", systemImage: "text.quote")
            Text(profile?.personalityPortrait?.isEmpty == false
                 ? (profile?.personalityPortrait ?? "")
                 : "建档、日常陪伴和档案里还没有足够的原话。你开口之后，这里会按已经聊过的内容和档案里理解到的话写成人格画像，而不是只放标签。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)
                .fixedSize(horizontal: false, vertical: true)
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
        DisplayLabels.onboardingStage(profile?.onboardingStage)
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
            profile = try await userTask
            relationshipProfile = try await relationshipProfileTask
            applyCityDraft(from: profile?.location)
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
                    traits: current.traits,
                    personalityPortrait: current.personalityPortrait
                )
            }
            store.showToast("头像已更新")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func applyCityDraft(from location: String?) {
        let saved = location ?? ""
        if cityOptions.contains(saved) {
            cityChoice = saved
            customCity = ""
        } else if !saved.isEmpty {
            cityChoice = "其他"
            customCity = saved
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
}

