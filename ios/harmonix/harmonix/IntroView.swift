import SwiftUI

struct IntroView: View {
    @Bindable var store: AppStore

    @State private var step = 0
    @State private var nickname = ""
    @State private var ageText = ""
    @State private var gender: String?
    @State private var showConsent = false
    @State private var isSubmitting = false

    @FocusState private var focusedField: Field?

    enum Field: Hashable {
        case nickname, age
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
            "AI 全程分析，帮你读懂自己和对方",
            "遇到困惑随时找 AI 聊，不是一个人面对",
        ], "开始吧，你值得一段真实而深刻的关系"),
    ]

    var body: some View {
        VStack(spacing: 24) {
            HStack(spacing: 8) {
                ForEach(0..<4, id: \.self) { idx in
                    Capsule()
                        .fill(idx <= step ? HXColor.accent : HXColor.textTertiary)
                        .frame(width: idx == step ? 40 : 14, height: 8)
                }
            }
            .padding(.top, 24)

            if step < 3 {
                let item = slides[step]
                VStack(alignment: .leading, spacing: 16) {
                    Text(item.0).font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.textTertiary)
                    Text(item.1)
                        .font(.title2.weight(.bold))
                        .foregroundStyle(HXColor.textPrimary)
                    ForEach(item.2, id: \.self) { line in
                        Text("• \(line)")
                            .foregroundStyle(line.hasPrefix("✗") ? HXColor.textTertiary : HXColor.textSecondary)
                    }
                    Text(item.3)
                        .foregroundStyle(HXColor.textSecondary)
                        .padding(.top, 6)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(24)
                .hxCard()
            } else {
                VStack(alignment: .leading, spacing: 14) {
                    Text("4/4")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.textTertiary)
                    Text("简单认识一下你")
                        .font(.title2.weight(.bold))
                        .foregroundStyle(HXColor.textPrimary)
                    Text("合拍语音助手会用这些信息为你生成专属开场白，你可以之后随时修改")
                        .font(.footnote)
                        .foregroundStyle(HXColor.textSecondary)

                    VStack(alignment: .leading, spacing: 8) {
                        Text("昵称*")
                            .font(.caption.weight(.medium))
                            .foregroundStyle(HXColor.textSecondary)
                        TextField("填一个你喜欢的名字", text: $nickname)
                            .focused($focusedField, equals: .nickname)
                            .textFieldStyle(.roundedBorder)
                    }

                    VStack(alignment: .leading, spacing: 8) {
                        Text("年龄")
                            .font(.caption.weight(.medium))
                            .foregroundStyle(HXColor.textSecondary)
                        TextField("你的年龄", text: $ageText)
                            .keyboardType(.numberPad)
                            .focused($focusedField, equals: .age)
                            .textFieldStyle(.roundedBorder)
                    }

                    HStack(spacing: 12) {
                        genderButton(title: "男", value: "male")
                        genderButton(title: "女", value: "female")
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(24)
                .hxCard()
            }

            Spacer()

            Button(step < 3 ? "下一步" : "开始我的故事 →") {
                if step < 3 {
                    step += 1
                } else {
                    showConsent = true
                }
            }
            .buttonStyle(HXPrimaryButtonStyle())
            .padding(.horizontal, 20)
            .disabled(step == 3 && nickname.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            .padding(.bottom, 16)
        }
        .padding(.horizontal, 16)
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
                        gender: gender
                    )
                }
            }
            .presentationDetents([.height(380)])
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

            Text("合拍实验室将使用你的对话内容来提取性格特质，用于匹配计算。原始对话不会被存储或展示给他人。")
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
            Label("AI 不会评判你，只提取特质", systemImage: "brain.head.profile")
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
