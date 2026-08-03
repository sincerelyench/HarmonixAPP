import SwiftUI

struct OnboardingReviewView: View {
    @Bindable var store: AppStore
    @State private var tagsBySection: [String: [String]] = [:]
    @State private var editingSection: String?
    @State private var editingOriginalTag: String?
    @State private var editingText = ""
    @State private var addingSection: String?
    @State private var addingText = ""
    @State private var isSaving = false
    @State private var isEditing = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    headerCard

                    reviewChapter(
                        index: 1,
                        title: "我理解的你",
                        subtitle: "先确认你的关系模式和真正看重的事",
                        sectionIDs: ["self_profile", "relationship_priorities"]
                    )

                    reviewChapter(
                        index: 2,
                        title: "你期待怎样的关系",
                        subtitle: "把理想对象和相处方式说得更清楚",
                        sectionIDs: ["ideal_partner_profile"]
                    )

                    reviewChapter(
                        index: 3,
                        title: "接下来可以做什么",
                        subtitle: "从最值得优先推进的方向开始行动",
                        sectionIDs: ["growth_plan"]
                    )

                    if !isEditing {
                        Button("我要修改") {
                            withAnimation(.easeOut(duration: 0.2)) {
                                isEditing = true
                            }
                        }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background(HXColor.accentSoftFill, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }

                    VStack(alignment: .leading, spacing: 6) {
                        Text("这些内容用于帮助 AI 理解你，并支持后续匹配解释。")
                        Text("确认后会保存到长期婚恋档案，你后续仍可以继续补充和修正。")
                    }
                    .font(.footnote)
                    .foregroundStyle(HXColor.textTertiary)
                    .padding(.horizontal, 2)

                    Button(isSaving ? "保存中..." : (isEditing ? "保存修改并进入主页" : "基本准确，进入主页")) {
                        Task { await saveAndContinue() }
                    }
                    .buttonStyle(HXPrimaryButtonStyle())
                    .disabled(isSaving)
                }
                .padding(16)
            }
            .background(HXColor.pageBackground)
            .onAppear {
                if tagsBySection.isEmpty {
                    tagsBySection = Dictionary(
                        uniqueKeysWithValues: buildStructuredReviewSections(from: store.extractedTraits).map { ($0.id, $0.tags) }
                    )
                }
            }
            .alert("编辑标签", isPresented: Binding(
                get: { editingSection != nil },
                set: { if !$0 { editingSection = nil; editingOriginalTag = nil } }
            )) {
                TextField("标签", text: $editingText)
                Button("取消", role: .cancel) {
                    editingSection = nil
                    editingOriginalTag = nil
                }
                Button("保存") {
                    guard let section = editingSection,
                          let original = editingOriginalTag else { return }
                    let newValue = editingText.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !newValue.isEmpty else { return }
                    tagsBySection[section] = (tagsBySection[section] ?? []).map { $0 == original ? newValue : $0 }
                    editingSection = nil
                    editingOriginalTag = nil
                }
            }
            .alert("新增标签", isPresented: Binding(
                get: { addingSection != nil },
                set: { if !$0 { addingSection = nil } }
            )) {
                TextField("输入新标签", text: $addingText)
                Button("取消", role: .cancel) {
                    addingSection = nil
                }
                Button("添加") {
                    guard let section = addingSection else { return }
                    let value = addingText.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !value.isEmpty else { return }
                    let existing = tagsBySection[section] ?? []
                    guard !existing.contains(value) else { addingSection = nil; return }
                    tagsBySection[section, default: []].append(value)
                    addingSection = nil
                }
            }
        }
    }

    private var reviewSections: [StructuredReviewSection] {
        let seeded = buildStructuredReviewSections(from: store.extractedTraits)
        return seeded.map { section in
            StructuredReviewSection(
                id: section.id,
                title: section.title,
                subtitle: section.subtitle,
                emptyText: section.emptyText,
                tags: tagsBySection[section.id] ?? section.tags
            )
        }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            Text("你的婚恋档案初稿")
                .hxTitle()

            Text("这不是简单标签墙，而是一份可以帮你看清自己、理解偏好、明确关系方向的第一版结构化总结。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)

            HStack(spacing: HXSpacing.sm) {
                statChip(title: "3 个章节", value: "已生成")
                statChip(title: "确认方式", value: "可修改")
            }
        }
        .hxCard()
    }

    private func reviewChapter(
        index: Int,
        title: String,
        subtitle: String,
        sectionIDs: [String]
    ) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 12) {
                Text(String(format: "%02d", index))
                    .font(.caption.weight(.bold).monospacedDigit())
                    .foregroundStyle(HXColor.inverseTextPrimary)
                    .frame(width: 30, height: 30)
                    .background(HXColor.accent, in: Circle())

                VStack(alignment: .leading, spacing: 4) {
                    Text(title)
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                }
            }

            ForEach(sectionIDs, id: \.self) { sectionID in
                if let section = reviewSections.first(where: { $0.id == sectionID }) {
                    sectionCard(section)
                }
            }
        }
    }

    private func sectionCard(_ section: StructuredReviewSection) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(section.title)
                        .font(.headline)
                        .foregroundStyle(HXColor.textPrimary)

                    Text(section.subtitle)
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(2)
                }

                Spacer(minLength: 12)

                VStack(alignment: .trailing, spacing: 8) {
                    Text("\(section.tags.filter { !$0.isEmpty }.count) 条")
                        .hxStatusBadge(color: HXColor.accent)

                    if isEditing {
                        Button("添加") {
                            addingSection = section.id
                            addingText = ""
                        }
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                    }
                }
            }

            if section.tags.isEmpty {
                Text(section.emptyText)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 14)
                    .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            } else {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 130), alignment: .leading)], alignment: .leading, spacing: 10) {
                    ForEach(section.tags, id: \.self) { tag in
                        tagChip(tag, sectionID: section.id)
                    }
                }
            }
        }
        .hxCard()
    }

    private func tagChip(_ tag: String, sectionID: String) -> some View {
        HStack(spacing: 8) {
            Button(tag) {
                guard isEditing else { return }
                editingSection = sectionID
                editingOriginalTag = tag
                editingText = tag
            }
            .buttonStyle(.plain)
            .foregroundStyle(HXColor.textPrimary.opacity(0.78))
            .lineLimit(2)
            .multilineTextAlignment(.leading)

            Spacer(minLength: 0)

            if isEditing {
                Button {
                    removeTag(tag, from: sectionID)
                } label: {
                    Image(systemName: "xmark")
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(HXColor.textTertiary)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("删除标签")
            }
        }
        .font(.caption.weight(.semibold))
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
        .background(HXColor.accentSoftFill, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(HXColor.accent.opacity(0.15), lineWidth: 1)
        )
    }

    private func statChip(title: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
            Text(value)
                .font(.caption.weight(.semibold))
                .foregroundStyle(HXColor.textPrimary)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(HXColor.cardBackgroundMuted, in: Capsule())
    }

    private func removeTag(_ tag: String, from section: String) {
        tagsBySection[section] = (tagsBySection[section] ?? []).filter { $0 != tag }
    }

    private func saveAndContinue() async {
        guard !isSaving else { return }
        isSaving = true
        defer { isSaving = false }

        do {
            _ = try await store.userService.patchRelationshipProfile(
                RelationshipProfilePatch(
                    selfProfile: tagsBySection["self_profile"] ?? [],
                    idealPartnerProfile: tagsBySection["ideal_partner_profile"] ?? [],
                    relationshipPriorities: tagsBySection["relationship_priorities"] ?? [],
                    growthPlan: tagsBySection["growth_plan"] ?? []
                )
            )
            store.showToast("档案已保存")
            store.completeOnboardingReview()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }
}
