import SwiftUI

/// Temporary dual middle tabs: 合拍 + 心动 both visible (not rename-flip).
enum MainTab: Hashable {
    case ai
    case matches
    case heartbeat
    case profile
}

struct MainTabShellView: View {
    @Bindable var store: AppStore

    var body: some View {
        TabView(selection: $store.selectedMainTab) {
            UnifiedChatView(store: store)
                .tag(MainTab.ai)
                .tabItem {
                    Label("专属AI", systemImage: "sparkles")
                }

            MatchesView(store: store)
                .tag(MainTab.matches)
                .tabItem {
                    Label("合拍", systemImage: "person.2.fill")
                }

            RelationshipChatView(store: store)
                .tag(MainTab.heartbeat)
                .tabItem {
                    Label("心动", systemImage: "heart.fill")
                }

            ProfileHubView(store: store)
                .tag(MainTab.profile)
                .tabItem {
                    Label("我的", systemImage: "person.crop.circle")
                }
        }
        .tint(HXColor.accent)
        .task {
            await store.refreshHeartbeatState()
        }
    }
}

private struct ProfileHubView: View {
    @Bindable var store: AppStore

    var body: some View {
        ProfileView(store: store)
    }
}
