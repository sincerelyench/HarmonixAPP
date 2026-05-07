import SwiftUI

struct OnboardingReviewView: View {
    @Bindable var store: AppStore
    @State private var tagsBySection: [String: [String]] = [:]
    @State private var editingSection: String?
    @State private var editingOriginalTag: String?
    @State private var editingText = ""
    @State private var addingSection: String?
    @State private var addingText = ""

    private let sections: [(String, String)] = [
        ("strength", "你的优势 ✨"),
        ("challenge", "需要留意 🔍"),
        ("ideal", "理想画像 💫"),
        ("priority", "关系优先级 🎯"),
    ]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("你的特质档案")
                        .font(.title2.weight(.bold))
                        .foregroundStyle(HXColor.textPrimary)

                    Text("AI 已提炼出以下洞察，你可以编辑或删除")
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)

                    ForEach(sections, id: \.0) { section in
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                Text(section.1).font(.headline)
                                    .foregroundStyle(HXColor.textPrimary)
                                Spacer()
                                Button("+ 添加") {
                                    addingSection = section.0
                                    addingText = ""
                                }
                                .font(.caption)
                                .foregroundStyle(HXColor.accent)
                            }
                            let tags = tagsBySection[section.0] ?? []
                            LazyVGrid(columns: [GridItem(.adaptive(minimum: 120), alignment: .leading)], alignment: .leading, spacing: 8) {
                                ForEach(tags, id: \.self) { tag in
                                    HStack(spacing: 6) {
                                        Button(tag) {
                                            editingSection = section.0
                                            editingOriginalTag = tag
                                            editingText = tag
                                        }
                                        .buttonStyle(.plain)
                                        .foregroundStyle(HXColor.textPrimary.opacity(0.72))
                                        .lineLimit(1)
                                        Button("×") {
                                            removeTag(tag, from: section.0)
                                        }
                                        .foregroundStyle(HXColor.textTertiary)
                                    }
                                    .font(.caption.weight(.semibold))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(HXColor.accent.opacity(0.08))
                                    .clipShape(Capsule())
                                }
                            }
                        }
                        .hxCard()
                    }

                    Text("这些内容只用于内部匹配计算，不会直接展示给对方")
                        .font(.footnote)
                        .foregroundStyle(HXColor.textTertiary)

                    Button("确认并进入主页 →") {
                        store.completeOnboardingReview()
                    }
                    .buttonStyle(HXPrimaryButtonStyle())
                }
                .padding(16)
            }
            .background(HXColor.pageBackground)
            .onAppear {
                if tagsBySection.isEmpty {
                    tagsBySection = classifyTraits(store.extractedTraits)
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
                    tagsBySection[section, default: []].append(value)
                    addingSection = nil
                }
            }
        }
    }

    private func removeTag(_ tag: String, from section: String) {
        tagsBySection[section] = (tagsBySection[section] ?? []).filter { $0 != tag }
    }
}
