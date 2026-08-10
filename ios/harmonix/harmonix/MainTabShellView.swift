import SwiftUI

private enum MainTab: Hashable {
    case ai
    case relationship
    case profile
}

struct MainTabShellView: View {
    @Bindable var store: AppStore
    @State private var selection: MainTab = .ai

    var body: some View {
        TabView(selection: $selection) {
            UnifiedChatView(store: store)
                .tag(MainTab.ai)
                .tabItem {
                    Label("专属AI", systemImage: "sparkles")
                }

            RelationshipHubView(store: store)
                .tag(MainTab.relationship)
                .tabItem {
                    Label(store.hasHeartbeat ? "心动" : "合拍", systemImage: store.hasHeartbeat ? "heart.fill" : "person.2.fill")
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

private struct RelationshipHubView: View {
    @Bindable var store: AppStore

    var body: some View {
        if store.hasHeartbeat {
            RelationshipChatView(store: store)
        } else {
            MatchesView(store: store)
        }
    }
}

private struct ProfileHubView: View {
    @Bindable var store: AppStore

    var body: some View {
        ProfileView(store: store)
    }
}
