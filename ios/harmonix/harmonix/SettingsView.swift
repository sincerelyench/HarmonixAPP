import SwiftUI

struct SettingsView: View {
    @Bindable var store: AppStore

    @State private var isLoading = false
    @State private var didLoad = false

    // Notifications
    @State private var notifyNewMatch = true
    @State private var notifyMessage = true
    @State private var notifySystem = true
    // Privacy
    @State private var privacyDiscoverable = true
    @State private var privacyShowAvatarToUnmatched = true
    @State private var privacyShowOnlineStatus = true

    @State private var isLoggingOut = false
    @State private var showLogoutConfirm = false
    @State private var showDeleteConfirm = false

    var body: some View {
        Form {
            accountSection
            #if DEBUG
            demoPersonaSection
            #endif
            notificationSection
            privacySection
            aboutSection
            dangerSection
        }
        .scrollContentBackground(.hidden)
        .background(HXColor.pageBackground)
        .navigationTitle("设置")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            guard !didLoad else { return }
            didLoad = true
            await load()
        }
        .confirmationDialog("确定要退出登录吗？", isPresented: $showLogoutConfirm, titleVisibility: .visible) {
            Button("退出登录", role: .destructive) {
                Task { await performLogout() }
            }
            Button("取消", role: .cancel) {}
        } message: {
            Text("退出后将返回到初始页面。")
        }
        .confirmationDialog("确定要注销账号吗？", isPresented: $showDeleteConfirm, titleVisibility: .visible) {
            Button("永久注销账号", role: .destructive) {
                Task { await performDelete() }
            }
            Button("取消", role: .cancel) {}
        } message: {
            Text("注销将永久删除你的资料、对话记录、匹配与真实性资料，且无法恢复。")
        }
    }

    // MARK: - Sections

    private var accountSection: some View {
        Section("账号") {
            HStack {
                Text("用户编号")
                    .foregroundStyle(HXColor.textSecondary)
                Spacer()
                Text(store.currentUserID.map(String.init) ?? "未登录")
                    .foregroundStyle(HXColor.textPrimary)
            }
        }
    }

    #if DEBUG
    private var demoPersonaSection: some View {
        Section {
            ForEach([101, 102, 103, 104, 105], id: \.self) { id in
                Button {
                    Task { await store.switchDemoUser(id) }
                } label: {
                    HStack {
                        Text(demoPersonaLabel(id))
                            .foregroundStyle(HXColor.textPrimary)
                        Spacer()
                        if store.currentUserID == id {
                            Image(systemName: "checkmark")
                                .foregroundStyle(HXColor.accent)
                        }
                    }
                }
            }
        } header: {
            Text("演示快速切换")
        } footer: {
            Text("仅调试环境：切换到演示用户 101–105，用于测试合拍候选 / 收到的心动 / 双向确认 / 心动页。103 或 104 已预置心动关系。")
        }
    }

    private func demoPersonaLabel(_ id: Int) -> String {
        switch id {
        case 101: return "101 苏菲亚（候选+收到的心动）"
        case 102: return "102 詹姆斯"
        case 103: return "103 艾米丽（心动页）"
        case 104: return "104 凯文（心动页）"
        case 105: return "105 莉莉"
        default: return "\(id)"
        }
    }
    #endif

    private var notificationSection: some View {
        Section {
            Toggle("新匹配提醒", isOn: toggle($notifyNewMatch) { UserSettingsPatch(notifyNewMatch: $0) })
            Toggle("新消息提醒", isOn: toggle($notifyMessage) { UserSettingsPatch(notifyMessage: $0) })
            Toggle("系统通知", isOn: toggle($notifySystem) { UserSettingsPatch(notifySystem: $0) })
        } header: {
            Text("通知")
        } footer: {
            Text("控制你希望在合拍收到的提醒类型。")
        }
        .tint(HXColor.accent)
        .disabled(isLoading)
    }

    private var privacySection: some View {
        Section {
            Toggle("允许被推荐给他人", isOn: toggle($privacyDiscoverable) { UserSettingsPatch(privacyDiscoverable: $0) })
            Toggle("向未匹配用户展示头像", isOn: toggle($privacyShowAvatarToUnmatched) { UserSettingsPatch(privacyShowAvatarToUnmatched: $0) })
            Toggle("展示在线状态", isOn: toggle($privacyShowOnlineStatus) { UserSettingsPatch(privacyShowOnlineStatus: $0) })
        } header: {
            Text("隐私")
        } footer: {
            Text("这些选择会影响你在推荐与资料展示中的可见程度。")
        }
        .tint(HXColor.accent)
        .disabled(isLoading)
    }

    private var aboutSection: some View {
        Section("关于与帮助") {
            HStack {
                Text("版本")
                    .foregroundStyle(HXColor.textSecondary)
                Spacer()
                Text(appVersion)
                    .foregroundStyle(HXColor.textPrimary)
            }
            NavigationLink {
                SettingsInfoView(
                    title: "用户协议",
                    paragraphs: [
                        "欢迎使用合拍实验室（Harmonix）。合拍是一款以真实表达为核心的婚恋陪伴产品，提供档案完善、特质匹配建议、AI 陪伴与心动互动等服务。",
                        "账号可通过设备登录标识创建。你应保证提交资料真实有效，文明使用平台并尊重其他用户。",
                        "匹配评分与关系状态流转采用确定性规则；助手仅用于表达提炼、解释与建议，不参与评分决策或状态变更。",
                        "违反平台规范或法律法规的账号可能被限制使用。协议可能适时更新，继续使用视为接受更新内容。",
                    ]
                )
            } label: {
                Text("用户协议")
            }
            NavigationLink {
                SettingsInfoView(
                    title: "隐私政策",
                    paragraphs: [
                        "我们仅收集为你提供婚恋陪伴所必需的信息：账号标识、基础资料（如昵称、年龄、性别）、表达与对话内容、真实性核验资料与互动记录。若后续开通邮箱注册/绑定，邮箱仅用于账号与安全通知。",
                        "收集方式包括你主动填写/上传、对话输入，以及你授权的登录能力。用途限于账号维护、档案完善、确定性匹配解释、心动互动、核验防欺诈与系统安全，不做广告推送、不出售个人信息。",
                        "你的真实性资料（照片、学历、收入、视频、身份证）仅用于平台核验与提升可信度，身份证不会直接展示给其他用户。",
                        "你可以在「设置」中随时调整隐私选项，或通过「注销账号」永久删除你的全部数据。完整条款亦可在小程序内《隐私政策》查阅。",
                    ]
                )
            } label: {
                Text("隐私政策")
            }
            NavigationLink {
                SettingsInfoView(
                    title: "帮助与反馈",
                    paragraphs: [
                        "遇到问题或有建议？我们很想听到你的声音。",
                        "你可以通过应用商店评价，或联系我们的支持邮箱 support@harmonix.app 反馈问题。",
                        "请在反馈中尽量描述清楚你的操作步骤，这能帮助我们更快定位与改进。",
                    ]
                )
            } label: {
                Text("帮助与反馈")
            }
        }
    }

    private var dangerSection: some View {
        Section {
            Button {
                showLogoutConfirm = true
            } label: {
                HStack {
                    Spacer()
                    if isLoggingOut {
                        ProgressView().tint(HXColor.accent)
                    } else {
                        Text("退出登录")
                            .foregroundStyle(HXColor.accent)
                    }
                    Spacer()
                }
            }
            .disabled(isLoggingOut)

            Button(role: .destructive) {
                showDeleteConfirm = true
            } label: {
                HStack {
                    Spacer()
                    Text("注销账号")
                    Spacer()
                }
            }
            .disabled(isLoggingOut)
        } footer: {
            Text("注销账号将永久删除你的全部数据，且无法恢复。")
        }
    }

    // MARK: - Helpers

    private func toggle(
        _ binding: Binding<Bool>,
        _ makePatch: @escaping (Bool) -> UserSettingsPatch
    ) -> Binding<Bool> {
        Binding(
            get: { binding.wrappedValue },
            set: { newValue in
                binding.wrappedValue = newValue
                Task { await save(makePatch(newValue)) }
            }
        )
    }

    private var appVersion: String {
        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? "—"
        let build = info?["CFBundleVersion"] as? String ?? "—"
        return "\(version) (\(build))"
    }

    private func apply(_ settings: UserSettingsResponse) {
        notifyNewMatch = settings.notifyNewMatch
        notifyMessage = settings.notifyMessage
        notifySystem = settings.notifySystem
        privacyDiscoverable = settings.privacyDiscoverable
        privacyShowAvatarToUnmatched = settings.privacyShowAvatarToUnmatched
        privacyShowOnlineStatus = settings.privacyShowOnlineStatus
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            apply(try await store.userService.settings())
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func save(_ patch: UserSettingsPatch) async {
        do {
            apply(try await store.userService.patchSettings(patch))
        } catch {
            store.errorMessage = error.localizedDescription
            await load() // revert optimistic toggle to server truth
        }
    }

    private func performLogout() async {
        isLoggingOut = true
        await store.logout()
        isLoggingOut = false
    }

    private func performDelete() async {
        isLoggingOut = true
        await store.deleteAccount()
        isLoggingOut = false
    }
}

// MARK: - Static info screen (协议 / 隐私 / 帮助)

private struct SettingsInfoView: View {
    let title: String
    let paragraphs: [String]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: HXSpacing.lg) {
                ForEach(Array(paragraphs.enumerated()), id: \.offset) { _, paragraph in
                    Text(paragraph)
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(4)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .padding(HXSpacing.lg)
        }
        .background(HXColor.pageBackground)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
    }
}
