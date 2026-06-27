import SwiftUI

/// Lets the user review AI-detected cognitive updates ("trait refresh candidates")
/// and decide whether to fold them into their structured profile. The deterministic
/// boundary is preserved: the LLM only *proposes* candidates; nothing is applied to
/// the profile until the user explicitly accepts it here.
struct TraitRefreshReviewView: View {
    @Bindable var store: AppStore

    @State private var isLoading = false
    @State private var loadFailed = false
    @State private var candidates: [TraitRefreshCandidateItem] = []
    @State private var processingIDs: Set<Int> = []

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: HXSpacing.lg) {
                headerCard

                if isLoading && candidates.isEmpty {
                    ProgressView("正在加载认知更新...")
                        .frame(maxWidth: .infinity, alignment: .center)
                        .tint(HXColor.accent)
                        .padding(.vertical, 40)
                } else if candidates.isEmpty && loadFailed {
                    HXInlineRetry(message: "无法加载认知更新，请检查网络后重试") {
                        Task { await load() }
                    }
                } else if candidates.isEmpty {
                    HXEmptyState(
                        systemImage: "sparkles",
                        title: "暂无待确认的更新",
                        message: "当 AI 在你的对话里发现新的特质线索时，会出现在这里等待你确认。"
                    )
                    .padding(.top, HXSpacing.xl)
                } else {
                    ForEach(candidates) { candidate in
                        candidateCard(candidate)
                    }
                }
            }
            .padding(HXSpacing.lg)
        }
        .background(HXColor.pageBackground)
        .navigationTitle("认知更新")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .refreshable { await load() }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm) {
            Text("AI 发现的新线索")
                .hxHeadline()
            Text("这些是 AI 从你的对话里捕捉到、但还没写进档案的特质更新。采纳后才会更新你的画像；忽略则不影响任何匹配。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    private func candidateCard(_ candidate: TraitRefreshCandidateItem) -> some View {
        let isProcessing = processingIDs.contains(candidate.id)
        return VStack(alignment: .leading, spacing: HXSpacing.md) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(traitKeyLabel(candidate.traitKey))
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                    Text(candidate.proposedValueText ?? formattedNumber(candidate.proposedValueNumber))
                        .font(.headline)
                        .foregroundStyle(HXColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: HXSpacing.sm)
                Text("可信度 \(Int((candidate.confidence * 100).rounded()))%")
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(HXColor.textSecondary)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(HXColor.cardBackgroundMuted, in: Capsule())
            }

            if !candidate.evidenceSnippet.isEmpty {
                Text("“\(candidate.evidenceSnippet)”")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineSpacing(2)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(HXSpacing.md)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            HStack(spacing: HXSpacing.md) {
                Button {
                    Task { await reject(candidate) }
                } label: {
                    Text("忽略")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXSecondaryButtonStyle())
                .disabled(isProcessing)

                Button {
                    Task { await accept(candidate) }
                } label: {
                    if isProcessing {
                        ProgressView().tint(.white)
                    } else {
                        Text("采纳并更新")
                            .frame(maxWidth: .infinity)
                    }
                }
                .buttonStyle(HXPrimaryButtonStyle())
                .disabled(isProcessing)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    // MARK: - Actions

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            // Only pending candidates need user attention.
            let response = try await store.userService.traitRefreshCandidates(status: "pending", limit: 50)
            candidates = response.candidates
            loadFailed = false
        } catch {
            loadFailed = candidates.isEmpty
            if !candidates.isEmpty {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func accept(_ candidate: TraitRefreshCandidateItem) async {
        guard !processingIDs.contains(candidate.id) else { return }
        processingIDs.insert(candidate.id)
        defer { processingIDs.remove(candidate.id) }
        do {
            _ = try await store.userService.confirmTraitRefresh(candidateID: candidate.id)
            _ = try await store.userService.applyTraitRefresh(candidateID: candidate.id)
            candidates.removeAll { $0.id == candidate.id }
            store.showToast("已更新到你的档案")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func reject(_ candidate: TraitRefreshCandidateItem) async {
        guard !processingIDs.contains(candidate.id) else { return }
        processingIDs.insert(candidate.id)
        defer { processingIDs.remove(candidate.id) }
        do {
            _ = try await store.userService.rejectTraitRefresh(candidateID: candidate.id)
            candidates.removeAll { $0.id == candidate.id }
            store.showToast("已忽略", style: .info)
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    // MARK: - Helpers

    private func formattedNumber(_ value: Double?) -> String {
        guard let value else { return "—" }
        return String(format: "%.2f", value)
    }

    private func traitKeyLabel(_ key: String) -> String {
        let map: [String: String] = [
            "attachment": "依恋风格",
            "extroversion": "性格倾向",
            "communication": "沟通风格",
            "values": "价值观",
            "marriage_priority": "婚恋优先级",
            "love_language": "爱的语言",
            "conflict_style": "冲突处理",
            "financial": "金钱观",
        ]
        return map[key.lowercased()] ?? key
    }
}
