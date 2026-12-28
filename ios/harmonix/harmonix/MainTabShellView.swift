import SwiftUI

/// 合拍 is hidden while a heartbeat is active, and returns after it ends.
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

            if !store.hasHeartbeat {
                MatchesView(store: store)
                    .tag(MainTab.matches)
                    .tabItem {
                        Label("合拍", systemImage: "person.2.fill")
                    }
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
        .onChange(of: store.hasHeartbeat) { _, active in
            if active, store.selectedMainTab == .matches {
                store.selectedMainTab = .heartbeat
            }
        }
    }
}

private struct ProfileHubView: View {
    @Bindable var store: AppStore

    var body: some View {
        ProfileView(store: store)
    }
}
