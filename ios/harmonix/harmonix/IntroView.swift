import SwiftUI

struct IntroView: View {
    @Bindable var store: AppStore

    @State private var step = 0
    @State private var nickname = ""
    @State private var ageText = ""
    @State private var cityChoice = ""
    @State private var customCity = ""
    @State private var gender: String?
    @State private var showConsent = false
    @State private var showPrivacyInfo = false
    @State private var isSubmitting = false

    @FocusState private var focusedField: Field?

    enum Field: Hashable {
        case nickname, age, city
    }

    private let cityOptions = [
        "北京", "上海", "广州", "深圳", "杭州", "成都", "南京", "武汉", "西安", "重庆",
        "天津", "苏州", "长沙", "郑州", "青岛", "厦门", "合肥", "福州", "济南", "大连", "其他",
    ]

    private var resolvedCity: String {
        let raw = cityChoice == "其他" ? customCity : cityChoice
        let city = raw.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: " ", with: "")
        if city.isEmpty || city == "其他" { return "" }
        return String(city.prefix(20))
    }

    /// Age is optional; if provided it must be a sensible 18-100.
    private var ageIsValid: Bool {
        let trimmed = ageText.trimmingCharacters(in: .whitespaces)
        if trimmed.isEmpty { return true }
        guard let age = Int(trimmed) else { return false }
        return (18 ... 100).contains(age)
    }

    private let slides: [(String, String, [String], String)] = [
        ("1/4", "相亲市场的三大困境", [
            "见面聊不深，不知道对方真实的价值观",
            "条件匹配了，相处起来却格格不入",
            "反复相亲消耗，不知道问题出在哪里",
        ], "我们从这里出发，帮你真正解决问题"),
        ("2/4", "我们能做什么，做不到什么", [
            "✓ 帮你梳理自己——真实的性格、价值观和需求",
            "✓ 找到特质上高度契合的候选人，而不是条件对齐",
            "✗ 无法保证每一对都走到最后",
            "✗ 无法替代真实相处中的双向磨合",
        ], "诚实面对，才能找到真正合适的人"),
        ("3/4", "合拍陪你走完每一步", [
            "从第一次对话到双方确认心动",
            "全程分析，帮你读懂自己和对方",
            "遇到困惑随时找助手 聊，不是一个人面对",
        ], "开始吧，你值得一段真实而深刻的关系"),
    ]

    var body: some View {
        VStack(spacing: HXSpacing.xl) {
            // Progress indicator
            HStack(spacing: HXSpacing.md) {
                ForEach(0..<4, id: \.self) { idx in
                    Capsule()
                        .fill(idx <= step ? HXColor.accent : HXColor.textTertiary.opacity(0.3))
                        .frame(width: idx == step ? 40 : 14, height: 6)
                }
            }
            .padding(.top, HXSpacing.lg)

            // Step content
            if step < 3 {
                let item = slides[step]
                VStack(alignment: .leading, spacing: HXSpacing.lg) {
                    Text(item.0)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.textTertiary)
                    Text(item.1)
                        .hxHeadline()
                    VStack(alignment: .leading, spacing: HXSpacing.md) {
                        ForEach(item.2, id: \.self) { line in
                            HStack(alignment: .top, spacing: HXSpacing.md) {
                                Text("•")
                                    .foregroundStyle(line.hasPrefix("✗") ? HXColor.statusRed : HXColor.accent)
                                Text(line.hasPrefix("✗") || line.hasPrefix("✓") ? String(line.dropFirst()) : line)
                                    .foregroundStyle(line.hasPrefix("✗") ? HXColor.textTertiary : HXColor.textSecondary)
                                Spacer(minLength: 0)
                            }
                        }
                    }
                    Text(item.3)
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                        .padding(.top, HXSpacing.md)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .hxElevatedCard(padding: HXSpacing.lg)
            } else {
                // Step 4: Basic info collection
                VStack(alignment: .leading, spacing: HXSpacing.lg) {
                    Text("4/4")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.textTertiary)
                    Text("简单认识一下你")
                        .hxHeadline()
                    Text("你的 personal 社交 agent 会先记住这些基本信息，再通过后续对话帮你梳理需求、想找什么样的人和成长方向")
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(2)

                    VStack(alignment: .leading, spacing: HXSpacing.md) {
                        // Nickname input
                        VStack(alignment: .leading, spacing: HXSpacing.sm) {
                            Text("昵称*")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(HXColor.textSecondary)
                            TextField("填一个你喜欢的名字", text: $nickname)
                                .focused($focusedField, equals: .nickname)
                                .textFieldStyle(.roundedBorder)
                        }

                        VStack(alignment: .leading, spacing: HXSpacing.sm) {
                            Text("常住城市*")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(HXColor.textSecondary)
                            Picker("常住城市", selection: $cityChoice) {
                                Text("请选择").tag("")
                                ForEach(cityOptions, id: \.self) { city in
                                    Text(city).tag(city)
                                }
                            }
                            .pickerStyle(.menu)
                            if cityChoice == "其他" {
                                TextField("填写常住城市", text: $customCity)
                                    .focused($focusedField, equals: .city)
                                    .textFieldStyle(.roundedBorder)
                            }
                        }

                        // Age input
                        VStack(alignment: .leading, spacing: HXSpacing.sm) {
                            Text("年龄")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(HXColor.textSecondary)
                            TextField("你的年龄", text: $ageText)
                                .keyboardType(.numberPad)
                                .focused($focusedField, equals: .age)
                                .textFieldStyle(.roundedBorder)
                                .onChange(of: ageText) { _, newValue in
                                    let digits = newValue.filter(\.isNumber)
                                    if digits != newValue { ageText = digits }
                                }
                            if !ageIsValid {
                                Text("请填写 18-100 之间的年龄")
                                    .font(.caption2)
                                    .foregroundStyle(HXColor.danger)
                            }
                        }

                        // Gender selector
                        HStack(spacing: HXSpacing.md) {
                            genderButton(title: "男", value: "male")
                            genderButton(title: "女", value: "female")
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .hxElevatedCard(padding: HXSpacing.lg)
            }

            Spacer()

            // Privacy info button
            Button {
                showPrivacyInfo = true
            } label: {
                HStack(spacing: HXSpacing.sm) {
                    Image(systemName: "lock.shield")
                    Text("查看隐私与数据说明")
                }
                .font(.footnote.weight(.semibold))
                .foregroundStyle(HXColor.textSecondary)
            }
            .buttonStyle(.plain)

            // Primary action button
            Button(step < 3 ? "下一步" : "开始我的故事 →") {
                if step < 3 {
                    step += 1
                } else {
                    showConsent = true
                }
            }
            .buttonStyle(HXPrimaryButtonStyle())
            .disabled(
                step == 3 &&
                (nickname.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || resolvedCity.isEmpty || !ageIsValid)
            )
            .padding(.bottom, HXSpacing.lg)
        }
        .padding(.horizontal, HXSpacing.lg)
        .background(HXColor.pageBackground.ignoresSafeArea())
        .contentShape(Rectangle())
        .onTapGesture { focusedField = nil }
        .toolbar {
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("完成") { focusedField = nil }
            }
        }
        .sheet(isPresented: $showConsent) {
            ConsentSheet {
                isSubmitting = true
                let age = Int(ageText)
                Task {
                    await store.completeIntro(
                        nickname: nickname.trimmingCharacters(in: .whitespacesAndNewlines),
                        age: age,
                        gender: gender,
                        location: resolvedCity
                    )
                }
            }
            .presentationDetents([.height(380)])
        }
        .sheet(isPresented: $showPrivacyInfo) {
            PrivacyInfoSheet()
                .presentationDetents([.medium, .large])
        }
        .overlay {
            if isSubmitting {
                ZStack {
                    Color.black.opacity(0.3)
                        .ignoresSafeArea()
                        .allowsHitTesting(true)
                    VStack(spacing: 16) {
                        ProgressView()
                            .scaleEffect(1.2)
                        Text("正在为你构建专属开场白...")
                            .font(.subheadline)
                            .foregroundStyle(HXColor.textPrimary)
                    }
                    .padding(24)
                    .background(
                        HXColor.cardBackground,
                        in: RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
                    )
                }
            }
        }
    }

    private func genderButton(title: String, value: String) -> some View {
        Button(title) {
            gender = value
        }
        .buttonStyle(.bordered)
        .tint(gender == value ? HXColor.accent : HXColor.statusGray)
    }
}

struct ConsentSheet: View {
    let onConfirm: () -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("在开始之前")
                .font(.title3.weight(.bold))
                .foregroundStyle(HXColor.textPrimary)

            Text("合拍AI会用你的对话来帮助你更了解自己、整理理想对象画像，并生成匹配与成长建议。我们不会把原始对话直接展示给其他人。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)

            Label("数据仅用于匹配，不做广告推送", systemImage: "checkmark.shield.fill")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
            Label("你可以随时删除全部数据", systemImage: "trash")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
            Label("照片和虚拟画像在你主动开启前不对外展示", systemImage: "eye.slash")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
            Label("助手不会评判你，只提取特质", systemImage: "brain.head.profile")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)

            Spacer()

            Button("我了解，继续") {
                dismiss()
                onConfirm()
            }
            .buttonStyle(HXPrimaryButtonStyle())

            Button("稍后再说") {
                dismiss()
            }
            .buttonStyle(HXSecondaryButtonStyle())
        }
        .padding(20)
    }
}

private struct PrivacyInfoSheet: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    privacyCard(
                        title: "你会得到什么",
                        icon: "sparkles.rectangle.stack",
                        lines: [
                            "助手会帮助你梳理婚恋需求、自我认知和理想对象画像",
                            "助手会给出匹配解释、表达建议和成长方向",
                            "这些结果之后可以继续查看和调整",
                        ]
                    )

                    privacyCard(
                        title: "我们不会做什么",
                        icon: "hand.raised",
                        lines: [
                            "不会把你的原始对话直接展示给别人",
                            "不会让助手决定匹配分、排序或关系状态",
                            "不会在你不知情的情况下替你给别人发消息",
                        ]
                    )

                    privacyCard(
                        title: "你的数据如何使用",
                        icon: "lock.shield",
                        lines: [
                            "昵称、年龄、性别用于建立基础档案和生成开场信息",
                            "对话内容用于提炼画像、偏好和成长建议",
                            "你可以在应用里删除历史或后续调整档案结果",
                        ]
                    )
                }
                .padding(16)
            }
            .background(HXColor.pageBackground)
            .navigationTitle("隐私与数据说明")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("关闭") { dismiss() }
                }
            }
        }
    }

    private func privacyCard(title: String, icon: String, lines: [String]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Label(title, systemImage: icon)
                .font(.headline)
                .foregroundStyle(HXColor.textPrimary)

            VStack(alignment: .leading, spacing: 8) {
                ForEach(lines, id: \.self) { line in
                    Text("• \(line)")
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .hxCard()
    }
}
