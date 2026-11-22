import SwiftUI

@main
struct HarmonixApp: App {
    @State private var store = AppStore()

    init() {
        configureAppearance()
    }

    private func configureAppearance() {
        let nav = UINavigationBarAppearance()
        nav.configureWithOpaqueBackground()
        nav.backgroundColor = UIColor(HXColor.pageBackground)
        nav.titleTextAttributes = [.foregroundColor: UIColor(HXColor.textPrimary)]
        nav.largeTitleTextAttributes = [.foregroundColor: UIColor(HXColor.textPrimary)]
        nav.shadowColor = .clear
        UINavigationBar.appearance().standardAppearance = nav
        UINavigationBar.appearance().scrollEdgeAppearance = nav
        UINavigationBar.appearance().compactAppearance = nav
        UINavigationBar.appearance().tintColor = UIColor(HXColor.accent)

        let tab = UITabBarAppearance()
        tab.configureWithOpaqueBackground()
        tab.backgroundColor = UIColor(HXColor.elevatedBackground)
        tab.shadowColor = UIColor(HXColor.cardStroke)
        let itemAppearance = UITabBarItemAppearance()
        itemAppearance.normal.iconColor = UIColor(HXColor.textTertiary)
        itemAppearance.normal.titleTextAttributes = [.foregroundColor: UIColor(HXColor.textTertiary)]
        itemAppearance.selected.iconColor = UIColor(HXColor.accent)
        itemAppearance.selected.titleTextAttributes = [.foregroundColor: UIColor(HXColor.accent)]
        tab.stackedLayoutAppearance = itemAppearance
        tab.inlineLayoutAppearance = itemAppearance
        tab.compactInlineLayoutAppearance = itemAppearance
        UITabBar.appearance().standardAppearance = tab
        UITabBar.appearance().scrollEdgeAppearance = tab
        UITabBar.appearance().tintColor = UIColor(HXColor.accent)
        UITabBar.appearance().unselectedItemTintColor = UIColor(HXColor.textTertiary)
    }

    var body: some Scene {
        WindowGroup {
            RootView(store: store)
                .task {
                    await store.bootstrap()
                }
        }
    }
}

struct RootView: View {
    @Bindable var store: AppStore

    var body: some View {
        Group {
            switch store.rootRoute {
            case .loading:
                ProgressView("正在连接服务...")
            case .intro:
                IntroView(store: store)
            case .onboarding:
                OnboardingView(store: store)
            case .onboardingReview:
                OnboardingReviewView(store: store)
            case .main:
                MainTabShellView(store: store)
            }
        }
        .alert("提示", isPresented: Binding(
            get: { store.errorMessage != nil },
            set: { if !$0 { store.errorMessage = nil } }
        )) {
            Button("知道了") { store.errorMessage = nil }
        } message: {
            Text(localizedErrorMessage(store.errorMessage))
        }
        .hxToast($store.toast)
        .sheet(isPresented: cityGatePresented) {
            CityConfirmSheet(store: store)
                .interactiveDismissDisabled()
        }
    }

    private var cityGatePresented: Binding<Bool> {
        Binding(
            get: {
                store.isBootstrapped
                    && store.rootRoute != .intro
                    && store.rootRoute != .loading
                    && !store.cityConfirmedThisLaunch
            },
            set: { _ in }
        )
    }
}

private struct CityConfirmSheet: View {
    @Bindable var store: AppStore
    @State private var cityChoice = ""
    @State private var customCity = ""
    @State private var saving = false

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

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                Text("每次登录都要确认常住城市。同城排序会用到它，不会因此改匹配分数或关系状态。")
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
                Button {
                    saving = true
                    Task {
                        await store.confirmCity(resolvedCity)
                        saving = false
                    }
                } label: {
                    Text(saving ? "正在保存" : "确认")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXPrimaryButtonStyle())
                .disabled(resolvedCity.isEmpty || saving)
                Spacer()
            }
            .padding(20)
            .navigationTitle("确认常住城市")
            .navigationBarTitleDisplayMode(.inline)
        }
        .presentationDetents([.medium])
        .onAppear {
            let saved = store.knownLocation ?? ""
            if cityOptions.contains(saved) {
                cityChoice = saved
            } else if !saved.isEmpty {
                cityChoice = "其他"
                customCity = saved
            }
        }
    }
}

private func localizedErrorMessage(_ message: String?) -> String {
        let raw = message ?? ""
        let lower = raw.lowercased()
        if raw.contains("ASR_UNAVAILABLE") {
            return "语音识别服务未配置，请检查后端语音相关配置后重试"
        }
        if raw.contains("ASR_FAILED") {
            return "语音识别暂时不可用，请稍后重试或改用文字输入"
        }
        if lower.contains("could not connect") || lower.contains("network") || lower.contains("timed out") || lower.contains("tls") || lower.contains("certificate") {
            return "连接服务器失败，请检查网络或后端服务是否已启动"
        }
        if lower.contains("unsupported url") || lower.contains("invalid url") {
            return "服务地址配置不正确，请检查接口地址"
        }
        // Prefer Chinese message after "CODE: …" when backend sends bilingual envelopes.
        if let colon = raw.firstIndex(of: ":") {
            let code = String(raw[..<colon]).trimmingCharacters(in: .whitespacesAndNewlines)
            let rest = String(raw[raw.index(after: colon)...]).trimmingCharacters(in: .whitespacesAndNewlines)
            if code.range(of: #"^[A-Z0-9_]+$"#, options: .regularExpression) != nil, !rest.isEmpty {
                return rest
            }
        }
        return raw
}
