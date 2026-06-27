import SwiftUI

/// Lets the user browse and manage the memories the system has extracted about
/// them (relationship / self / private layers). Read + delete only — this is a
/// transparency / data-rights surface, never an editing surface for matching.
struct MemoryInsightsView: View {
    @Bindable var store: AppStore

    @State private var isLoading = false
    @State private var loadFailed = false
    @State private var memories: [MemoryRecord] = []
    @State private var selectedLayer: LayerFilter = .all
    @State private var deletingIDs: Set<Int> = []

    private enum LayerFilter: String, CaseIterable, Identifiable {
        case all
        case user
        case relationship
        case privateLayer

        var id: String { rawValue }

        var title: String {
            switch self {
            case .all: return "全部"
            case .user: return "关于我"
            case .relationship: return "关系"
            case .privateLayer: return "私密"
            }
        }

        var wireValue: String? {
            switch self {
            case .all: return nil
            case .user: return "user"
            case .relationship: return "relationship"
            case .privateLayer: return "private"
            }
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: HXSpacing.lg) {
                headerCard
                layerPicker

                if isLoading && memories.isEmpty {
                    ProgressView("正在加载记忆...")
                        .frame(maxWidth: .infinity, alignment: .center)
                        .tint(HXColor.accent)
                        .padding(.vertical, 40)
                } else if memories.isEmpty && loadFailed {
                    HXInlineRetry(message: "无法加载记忆，请检查网络后重试") {
                        Task { await load() }
                    }
                } else if memories.isEmpty {
                    HXEmptyState(
                        systemImage: "brain.head.profile",
                        title: "还没有记忆记录",
                        message: "当你和 AI 聊得更多，这里会沉淀出系统对你的理解。"
                    )
                    .padding(.top, HXSpacing.xl)
                } else {
                    ForEach(memories) { memory in
                        memoryCard(memory)
                    }
                }
            }
            .padding(HXSpacing.lg)
        }
        .background(HXColor.pageBackground)
        .navigationTitle("记忆洞察")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .refreshable { await load() }
        .onChange(of: selectedLayer) { _, _ in
            Task { await load() }
        }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm) {
            Text("系统对你的理解")
                .hxHeadline()
            Text("这些是 AI 在对话里沉淀下来的记忆。你可以随时查看，或删除任意一条来行使你的数据权利。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    private var layerPicker: some View {
        Picker("层级", selection: $selectedLayer) {
            ForEach(LayerFilter.allCases) { layer in
                Text(layer.title).tag(layer)
            }
        }
        .pickerStyle(.segmented)
    }

    private func memoryCard(_ memory: MemoryRecord) -> some View {
        let isDeleting = deletingIDs.contains(memory.id)
        return VStack(alignment: .leading, spacing: HXSpacing.sm) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(memory.name)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text(layerLabel(memory.layer))
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                }
                Spacer(minLength: HXSpacing.sm)
                Text("可信度 \(Int((memory.confidence * 100).rounded()))%")
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(HXColor.textSecondary)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(HXColor.cardBackgroundMuted, in: Capsule())
            }

            if !memory.description.isEmpty {
                Text(memory.description)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
                    .fixedSize(horizontal: false, vertical: true)
            }

            HStack {
                Spacer()
                Button(role: .destructive) {
                    Task { await delete(memory) }
                } label: {
                    if isDeleting {
                        ProgressView().tint(HXColor.danger)
                    } else {
                        Label("删除", systemImage: "trash")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(HXColor.danger)
                    }
                }
                .buttonStyle(.plain)
                .disabled(isDeleting)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    // MARK: - Actions

    private func load() async {
        guard let userID = store.currentUserID else {
            loadFailed = true
            return
        }
        isLoading = true
        defer { isLoading = false }
        do {
            let response = try await store.userService.memories(userID: userID, layer: selectedLayer.wireValue)
            memories = response.memories
            loadFailed = false
        } catch {
            loadFailed = memories.isEmpty
            if !memories.isEmpty {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func delete(_ memory: MemoryRecord) async {
        guard let userID = store.currentUserID, !deletingIDs.contains(memory.id) else { return }
        deletingIDs.insert(memory.id)
        defer { deletingIDs.remove(memory.id) }
        do {
            try await store.userService.deleteMemory(userID: userID, memoryID: memory.id)
            memories.removeAll { $0.id == memory.id }
            store.showToast("已删除", style: .info)
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func layerLabel(_ layer: String) -> String {
        switch layer {
        case "user": return "关于我"
        case "relationship": return "关系记忆"
        case "private": return "私密"
        default: return layer
        }
    }
}
