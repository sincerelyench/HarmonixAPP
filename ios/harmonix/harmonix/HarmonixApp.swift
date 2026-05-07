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
            if !store.isBootstrapped {
                ProgressView("正在连接服务...")
            } else if !store.hasCompletedIntro {
                IntroView(store: store)
            } else if !store.hasCompletedOnboarding {
                OnboardingView(store: store)
            } else if store.needsOnboardingReview {
                OnboardingReviewView(store: store)
            } else {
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
    }

    private func localizedErrorMessage(_ message: String?) -> String {
        let raw = message ?? ""
        let lower = raw.lowercased()
        if raw.contains("ASR_UNAVAILABLE") {
            return "语音识别服务未配置，请联系后端补充 DOUBAO_SPEECH_API_KEY / DOUBAO_SPEECH_RESOURCE_ID（当前 API：\(BuildConfig.apiBaseURL.absoluteString)）"
        }
        if raw.contains("ASR_FAILED") {
            return "语音识别服务暂时不可用，请稍后重试或改用文字输入（当前 API：\(BuildConfig.apiBaseURL.absoluteString)）"
        }
        if lower.contains("could not connect") || lower.contains("network") || lower.contains("timed out") || lower.contains("tls") || lower.contains("certificate") {
            return "连接服务器失败，请检查网络或后端服务是否已启动（当前 API：\(BuildConfig.apiBaseURL.absoluteString)）"
        }
        if lower.contains("unsupported url") || lower.contains("invalid url") {
            return "服务地址配置不正确，请检查 API 地址"
        }
        return raw
    }
}
