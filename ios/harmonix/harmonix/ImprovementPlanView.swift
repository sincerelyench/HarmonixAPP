import SwiftUI

/// C2: the improvement-plan detail page.
///
/// Reachable from both the AI Tab and the Profile tab. It renders the full
/// growth plan (every item, prioritized by the order the backend returns) with
/// the supporting relationship priorities for context. Items are shown verbatim
/// from `relationship-profile.growth_plan`; nothing is fabricated when the plan
/// is empty.
struct ImprovementPlanView: View {
    @Bindable var store: AppStore
    /// When embedded in the AI Tab mode switcher, hide the nav title (mode chip already labels it).
    var embedded: Bool = false

    @State private var isLoading = false
    @State private var profile: RelationshipProfileResponse?
    @State private var loadError: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                headerCard

                if isLoading && profile == nil {
                    ProgressView("正在加载吸引力和关系提升计划...")
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.vertical, 40)
                } else if let profile {
                    planCard(profile)
                    if !profile.relationshipPriorities.isEmpty {
                        prioritiesCard(profile)
                    }
                } else if loadError != nil {
                    HXInlineRetry(
                        title: "暂时无法加载吸引力和关系提升计划",
                        message: "请检查网络后重试"
                    ) {
                        Task { await load() }
                    }
                }
            }
            .padding(embedded ? 0 : 16)
        }
        .background(embedded ? Color.clear : HXColor.pageBackground)
        .navigationTitle(embedded ? "" : "吸引力和关系提升计划")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(embedded ? .hidden : .automatic, for: .navigationBar)
        .task {
            await load()
        }
        .refreshable {
            await load()
        }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm) {
            Text("吸引力和关系提升计划")
                .hxHeadline()

            Text("这些建议来自你的结构化婚恋档案，按优先级排序。先从靠前的方向开始，会更高效地改善你的关系体验。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    private func planCard(_ profile: RelationshipProfileResponse) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("提升项")
                    .font(.headline)
                    .foregroundStyle(HXColor.textPrimary)
                Spacer()
                Text("共 \(profile.growthPlan.count) 项")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textTertiary)
            }

            if profile.growthPlan.isEmpty {
                Text("继续在 AI 陪伴里多聊一些，我会逐步沉淀出更稳定、可执行的提升建议。")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
            } else {
                VStack(spacing: 10) {
                    ForEach(Array(profile.growthPlan.enumerated()), id: \.offset) { index, item in
                        planRow(priority: index + 1, detail: item)
                    }
                }
            }
        }
        .hxCard()
    }

    private func planRow(priority: Int, detail: String) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Text("\(priority)")
                .font(.subheadline.weight(.bold).monospacedDigit())
                .foregroundStyle(.white)
                .frame(width: 28, height: 28)
                .background(priorityColor(priority), in: Circle())

            VStack(alignment: .leading, spacing: 4) {
                Text(priorityLabel(priority))
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(priorityColor(priority))
                Text(detail)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textPrimary)
                    .lineSpacing(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private func prioritiesCard(_ profile: RelationshipProfileResponse) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("结合你的婚恋优先级")
                .font(.headline)
                .foregroundStyle(HXColor.textPrimary)

            Text("提升建议会参考下面这些你真正看重的方向。")
                .font(.caption)
                .foregroundStyle(HXColor.textSecondary)

            LazyVGrid(columns: [GridItem(.adaptive(minimum: 110), alignment: .leading)], spacing: 8) {
                ForEach(profile.relationshipPriorities, id: \.self) { tag in
                    Text(tag)
                        .hxTraitTag()
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    private func priorityLabel(_ priority: Int) -> String {
        switch priority {
        case 1: return "最高优先"
        case 2: return "高优先"
        case 3: return "中优先"
        default: return "可逐步推进"
        }
    }

    private func priorityColor(_ priority: Int) -> Color {
        switch priority {
        case 1: return HXColor.statusRed
        case 2: return HXColor.accent
        case 3: return HXColor.statusGreen
        default: return HXColor.statusGray
        }
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            profile = try await store.userService.relationshipProfile()
            loadError = nil
        } catch {
            loadError = error.localizedDescription
            if profile != nil {
                store.errorMessage = error.localizedDescription
            }
        }
    }
}
