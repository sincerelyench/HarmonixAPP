import SwiftUI

struct ProfileView: View {
    @Bindable var store: AppStore

    @State private var isLoading = false
    @State private var profile: UserProfileResponse?
    @State private var verifyStatus: VerifyStatusResponse?
    @State private var sessions: [ConversationSessionItem] = []

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    headerCard
                    traitsCard
                    verifySummaryCard
                    historyCard
                    NavigationLink {
                        VerifyView(store: store)
                    } label: {
                        Text("管理真实性资料")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(HXPrimaryButtonStyle())
                }
                .padding(16)
            }
            .background(HXColor.pageBackground)
            .navigationTitle("我的")
            .navigationBarTitleDisplayMode(.inline)
            .task {
                await load()
            }
            .refreshable {
                await load()
            }
        }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: 6) {
            if isLoading && profile == nil {
                ProgressView("正在加载资料...")
            } else {
                Text(profile?.nickname?.isEmpty == false ? profile?.nickname ?? "我的主页" : "我的主页")
                    .font(.system(size: 28, weight: .bold, design: .rounded))
                    .foregroundStyle(HXColor.textPrimary)

                Text(profileMetaLine)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
            }
        }
        .hxCard()
    }

    private var traitsCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("人格画像")
                .font(.headline)
                .foregroundStyle(HXColor.textPrimary)

            if let traits = profile?.traits, !traits.isEmpty {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 100), alignment: .leading)], spacing: 8) {
                    ForEach(Array(traits.prefix(8))) { trait in
                        Text(translatedValue(for: trait))
                            .hxTraitTag()
                    }
                }
            } else {
                Text("完成档案建立后会展示你的画像标签")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
            }
        }
        .hxCard()
    }

    private var verifySummaryCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("真实性资料")
                .font(.headline)
                .foregroundStyle(HXColor.textPrimary)

            let approved = verifyStatus?.documents.filter { $0.status == "approved" }.count ?? 0
            let pending = verifyStatus?.documents.filter { $0.status == "pending" }.count ?? 0

            HStack(spacing: 12) {
                HStack(spacing: 4) {
                    Image(systemName: "checkmark.shield.fill")
                        .font(.caption)
                        .foregroundStyle(HXColor.statusGreen)
                    Text("已通过 \(approved) 项")
                }
                HStack(spacing: 4) {
                    Image(systemName: "clock")
                        .font(.caption)
                        .foregroundStyle(HXColor.accent)
                    Text("审核中 \(pending) 项")
                }
            }
            .font(.subheadline)
            .foregroundStyle(HXColor.textSecondary)
        }
        .hxCard()
    }

    private var historyCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("会话历史")
                .font(.headline)
                .foregroundStyle(HXColor.textPrimary)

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
                .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: 12))
            }
            .buttonStyle(.plain)
        }
        .hxCard()
    }

    private var profileMetaLine: String {
        let age = profile?.age.map(String.init) ?? "-"
        let location = profile?.location ?? "未设置城市"
        let stageLabel: String = {
            switch profile?.onboardingStage {
            case "active": return "档案已建立"
            case "completed": return "已完成"
            default: return "尚未建立档案"
            }
        }()
        return "年龄 \(age) · \(location) · \(stageLabel)"
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }

        do {
            async let userTask = store.userService.me()
            async let verifyTask = store.verifyService.getStatus()
            async let sessionsTask = store.conversationService.listSessions(limit: 20)
            profile = try await userTask
            verifyStatus = try await verifyTask
            sessions = try await sessionsTask
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }
}
