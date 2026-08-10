import SwiftUI

/// Attraction improvement plan: growth items + coaching tasks after confirm.
///
/// Embedded in AI Tab or opened from Profile. Loads `/improvement/session` for
/// task progress when available; falls back to `relationship-profile.growth_plan`.
struct ImprovementPlanView: View {
    @Bindable var store: AppStore
    var embedded: Bool = false

    @State private var isLoading = false
    @State private var profile: RelationshipProfileResponse?
    @State private var session: ImprovementSessionResponse?
    @State private var tasks: [ImprovementTaskItem] = []
    @State private var progress: ImprovementProgressInfo?
    @State private var loadError: String?
    @State private var busyTaskID: String?
    @State private var confirming = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                headerCard

                if isLoading && profile == nil && session == nil {
                    ProgressView("正在加载吸引力和关系提升计划...")
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.vertical, 40)
                } else {
                    if let profile {
                        planCard(profile)
                        if !profile.relationshipPriorities.isEmpty {
                            prioritiesCard(profile)
                        }
                    }
                    if let session, session.phase == "awaiting_confirm" || !(session.proposedFocus.isEmpty) && session.phase != "coaching" {
                        confirmCard(session)
                    }
                    if !tasks.isEmpty {
                        tasksCard
                    } else if session?.phase == "coaching" {
                        Text("计划已确认。若任务尚未生成，请稍后下拉刷新；或继续在对话里让教练安排练习。")
                            .font(.caption)
                            .foregroundStyle(HXColor.textSecondary)
                            .hxCard()
                    }
                }

                if loadError != nil {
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
        .task { await load() }
        .refreshable { await load() }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm) {
            Text("吸引力和关系提升计划")
                .hxHeadline()

            Text("确认计划后会安排可打卡任务并跟进进展。不会对合拍候选人打分或改匹配状态。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)

            if let progress, progress.total > 0 {
                Text("任务进度 \(progress.done)/\(progress.total)")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.accent)
            }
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

    private func confirmCard(_ session: ImprovementSessionResponse) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("待确认提升方向")
                .font(.headline)
            ForEach(session.proposedFocus, id: \.key) { focus in
                VStack(alignment: .leading, spacing: 2) {
                    Text(focus.title)
                        .font(.subheadline.weight(.semibold))
                    Text(focus.reason)
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                }
            }
            Button {
                Task { await confirmPlan(session) }
            } label: {
                Text(confirming ? "确认中…" : "确认提升计划并安排任务")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(HXColor.accent, in: RoundedRectangle(cornerRadius: 14))
            }
            .disabled(confirming)
        }
        .hxCard()
    }

    private var tasksCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("练习任务")
                    .font(.headline)
                Spacer()
                if let progress {
                    Text("\(progress.done)/\(progress.total)")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.textTertiary)
                }
            }
            ForEach(tasks) { task in
                taskRow(task)
            }
        }
        .hxCard()
    }

    private func taskRow(_ task: ImprovementTaskItem) -> some View {
        let done = task.status == "done"
        return HStack(alignment: .top, spacing: 10) {
            Button {
                Task { await toggleTask(task) }
            } label: {
                Image(systemName: done ? "checkmark.square.fill" : "square")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(done ? HXColor.accent : HXColor.textTertiary)
            }
            .buttonStyle(.plain)
            .disabled(busyTaskID == task.id)

            VStack(alignment: .leading, spacing: 4) {
                Text(task.title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(done ? HXColor.textTertiary : HXColor.textPrimary)
                    .strikethrough(done)
                if let detail = task.detail, !detail.isEmpty {
                    Text(detail)
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                }
                if let feedback = task.feedback, !feedback.isEmpty {
                    Text("反馈：\(feedback)")
                        .font(.caption2)
                        .foregroundStyle(HXColor.accent)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(10)
        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12))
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
            async let profileTask = store.userService.relationshipProfile()
            async let sessionTask = store.improvementService.getSession()
            profile = try await profileTask
            let s = try await sessionTask
            session = s
            tasks = s.tasks ?? []
            progress = s.progress
            loadError = nil
        } catch {
            loadError = error.localizedDescription
            if profile != nil {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func confirmPlan(_ session: ImprovementSessionResponse) async {
        confirming = true
        defer { confirming = false }
        do {
            let keys = session.proposedFocus.map(\.key)
            let res = try await store.improvementService.confirm(
                sessionID: session.sessionId,
                selectedKeys: keys.isEmpty ? nil : keys
            )
            tasks = res.tasks ?? []
            progress = res.progress
            store.showToast("提升计划已确认，任务已安排")
            await load()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func toggleTask(_ task: ImprovementTaskItem) async {
        guard let sessionID = session?.sessionId else { return }
        busyTaskID = task.id
        defer { busyTaskID = nil }
        let next = task.status == "done" ? "pending" : "done"
        do {
            let res = try await store.improvementService.updateTask(
                taskID: task.id,
                sessionID: sessionID,
                status: next,
                feedback: nil
            )
            tasks = res.tasks
            progress = res.progress
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }
}
