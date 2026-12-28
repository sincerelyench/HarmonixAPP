import SwiftUI

/// Attraction improvement plan: growth items + coaching tasks after confirm.
///
/// Embedded in AI Tab or opened from Profile. Loads `/improvement/session` for
/// task progress when available; falls back to `relationship-profile.growth_plan`.
/// In coaching, backend proactively injects 今日任务 based on progress.
struct ImprovementPlanView: View {
    @Bindable var store: AppStore
    var embedded: Bool = false

    @State private var isLoading = false
    @State private var profile: RelationshipProfileResponse?
    @State private var session: ImprovementSessionResponse?
    @State private var tasks: [ImprovementTaskItem] = []
    @State private var todayTasks: [ImprovementTaskItem] = []
    @State private var dayIndex: Int = 0
    @State private var dailyBrief: String?
    @State private var progress: ImprovementProgressInfo?
    @State private var loadError: String?
    @State private var busyTaskID: String?
    @State private var confirming = false
    @State private var drafting = false
    @State private var feedbackNotes: [String: String] = [:]
    @State private var planIntroCollapsed = false

    private var showPlanPreview: Bool {
        guard let session else { return false }
        return session.phase == "awaiting_confirm"
            || (!session.proposedFocus.isEmpty && session.phase != "coaching")
    }

    private var planWhy: String {
        (session?.rationale ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var planHow: String {
        (session?.howToExecute ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var planBenefits: [String] {
        session?.expectedOutcomes?.filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty } ?? []
    }

    private var hasPlanIntro: Bool {
        !planWhy.isEmpty || !planHow.isEmpty || !planBenefits.isEmpty
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                headerCard

                if isLoading && profile == nil && session == nil {
                    ProgressView("正在加载吸引力和关系提升计划...")
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.vertical, 40)
                } else {
                    if hasPlanIntro {
                        planIntroCard
                    }
                    if showPlanPreview, let session {
                        previewCard(session)
                    }
                    if let profile {
                        planCard(profile)
                        if !profile.relationshipPriorities.isEmpty {
                            prioritiesCard(profile)
                        }
                    }
                    if let dailyBrief, !dailyBrief.isEmpty, session?.phase == "coaching" {
                        dailyBriefCard(dailyBrief)
                    }
                    if !todayTasks.isEmpty {
                        todayTasksCard
                    }
                    if !tasks.isEmpty, session?.phase == "coaching" {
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

            Text(
                session?.phase == "coaching"
                    ? "先了解为何给你这份计划、怎么执行、完成后有什么好处，再按今日任务推进。不会对合拍候选人打分或改匹配状态。"
                    : "确认前请先看清计划导读（为何选 / 怎么执行 / 完成后好处）与计划内容；确认后才会进入今日任务。不会对合拍候选人打分或改匹配状态。"
            )
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)

            if let progress, progress.total > 0, session?.phase == "coaching" {
                Text("任务进度 \(progress.done)/\(progress.total)")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.accent)
            }
            if dayIndex > 0 {
                Text("提升计划第 \(dayIndex) 天")
                    .font(.caption)
                    .foregroundStyle(HXColor.textTertiary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    private var planIntroCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("计划导读")
                    .font(.headline)
                Spacer()
                Button {
                    withAnimation(.easeInOut(duration: 0.2)) {
                        planIntroCollapsed.toggle()
                        persistIntroCollapsed()
                    }
                } label: {
                    Text(planIntroCollapsed ? "展开" : "收起")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                }
                .buttonStyle(.plain)
            }

            if planIntroCollapsed {
                Text("为何选这份计划 · 怎么执行 · 完成后有什么好处")
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
            } else {
                if !planWhy.isEmpty {
                    introSection(title: "为何给你这份计划", body: planWhy)
                }
                if !planHow.isEmpty {
                    introSection(title: "怎么执行", body: planHow)
                }
                if !planBenefits.isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("完成后有什么好处")
                            .font(.subheadline.weight(.semibold))
                        ForEach(planBenefits, id: \.self) { item in
                            HStack(alignment: .top, spacing: 8) {
                                Text("·")
                                    .foregroundStyle(HXColor.accent)
                                Text(item)
                                    .font(.subheadline)
                                    .foregroundStyle(HXColor.textPrimary)
                            }
                        }
                    }
                }

                Button {
                    withAnimation(.easeInOut(duration: 0.2)) {
                        planIntroCollapsed = true
                        persistIntroCollapsed()
                    }
                } label: {
                    Text("知道了")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                        .background(
                            RoundedRectangle(cornerRadius: 12)
                                .stroke(HXColor.accent.opacity(0.35), lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
            }
        }
        .hxCard()
    }

    private func introSection(title: String, body: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title)
                .font(.subheadline.weight(.semibold))
            Text(body)
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private func introStorageKey(for sessionID: String) -> String {
        "improvement_plan_intro_collapsed_\(sessionID)"
    }

    private func restoreIntroCollapsed(for sessionID: String) {
        planIntroCollapsed = UserDefaults.standard.bool(forKey: introStorageKey(for: sessionID))
    }

    private func persistIntroCollapsed() {
        guard let sessionID = session?.sessionId else { return }
        UserDefaults.standard.set(planIntroCollapsed, forKey: introStorageKey(for: sessionID))
    }

    private func dailyBriefCard(_ brief: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("今日教练提醒")
                .font(.headline)
            Text(brief)
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)
        }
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
                Text("继续在 助手陪伴里多聊一些，我会逐步沉淀出更稳定、可执行的提升建议。")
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

    private func previewCard(_ session: ImprovementSessionResponse) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("计划预览")
                .font(.headline)

            if drafting {
                Text("正在生成计划预览…")
                    .font(.caption)
                    .foregroundStyle(HXColor.accent)
            }

            if !session.proposedFocus.isEmpty {
                Text("提升方向")
                    .font(.subheadline.weight(.semibold))
                ForEach(session.proposedFocus, id: \.key) { focus in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(focus.title)
                            .font(.subheadline.weight(.semibold))
                        Text(focus.reason)
                            .font(.caption)
                            .foregroundStyle(HXColor.textSecondary)
                    }
                }
            }

            let previewItems = !session.planItems.isEmpty
                ? session.planItems
                : (profile?.growthPlan ?? [])
            if !previewItems.isEmpty {
                Text("计划内容")
                    .font(.subheadline.weight(.semibold))
                    .padding(.top, 4)
                ForEach(Array(previewItems.enumerated()), id: \.offset) { index, item in
                    HStack(alignment: .top, spacing: 8) {
                        Text("\(index + 1)")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(HXColor.accent)
                        Text(item)
                            .font(.subheadline)
                            .foregroundStyle(HXColor.textPrimary)
                    }
                }
            }

            if let previewTasks = session.tasks, !previewTasks.isEmpty {
                Text("练习步骤预览")
                    .font(.subheadline.weight(.semibold))
                    .padding(.top, 4)
                ForEach(previewTasks.prefix(6)) { task in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(task.title)
                            .font(.subheadline.weight(.semibold))
                        if let detail = task.detail, !detail.isEmpty {
                            Text(detail)
                                .font(.caption)
                                .foregroundStyle(HXColor.textSecondary)
                        }
                    }
                }
            }

            // why/how/benefits live in planIntroCard above; keep confirm CTA here.
            Button {
                Task { await confirmPlan(session) }
            } label: {
                Text(confirming ? "确认中…" : "确认计划")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(HXColor.accent, in: RoundedRectangle(cornerRadius: 14))
            }
            .disabled(confirming || drafting || (session.planItems.isEmpty && (session.rationale ?? "").isEmpty))

            Button {
                Task { await regeneratePreview(session) }
            } label: {
                Text(drafting ? "生成中…" : "重新生成预览")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HXColor.accent)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(
                        RoundedRectangle(cornerRadius: 14)
                            .stroke(HXColor.accent.opacity(0.35), lineWidth: 1)
                    )
            }
            .disabled(confirming || drafting)
        }
        .hxCard()
    }

    private var todayTasksCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("今日任务")
                .font(.headline)
            Text("按你的进度选出，完成后请反馈进展。")
                .font(.caption)
                .foregroundStyle(HXColor.textSecondary)
            ForEach(todayTasks) { task in
                todayTaskRow(task)
            }
        }
        .hxCard()
    }

    private var tasksCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("全部练习任务")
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

    private func todayTaskRow(_ task: ImprovementTaskItem) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(task.title)
                .font(.subheadline.weight(.semibold))
            if let detail = task.detail, !detail.isEmpty {
                Text(detail)
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
            }
            Text(statusLabel(task.status))
                .font(.caption2.weight(.semibold))
                .foregroundStyle(HXColor.accent)

            TextField("进展笔记（可选）", text: Binding(
                get: { feedbackNotes[task.id] ?? task.feedback ?? "" },
                set: { feedbackNotes[task.id] = $0 }
            ))
            .textFieldStyle(.roundedBorder)
            .font(.caption)

            HStack(spacing: 8) {
                feedbackChip("已完成", task: task, status: "done")
                feedbackChip("部分完成", task: task, status: "partial")
                feedbackChip("卡住了", task: task, status: "blocked")
            }
        }
        .padding(10)
        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12))
    }

    private func feedbackChip(_ title: String, task: ImprovementTaskItem, status: String) -> some View {
        Button {
            Task { await submitFeedback(task, status: status) }
        } label: {
            Text(title)
                .font(.caption2.weight(.semibold))
                .foregroundStyle(task.status == status ? Color.white : HXColor.accent)
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(
                    task.status == status ? HXColor.accent : HXColor.cardBackground,
                    in: Capsule()
                )
        }
        .buttonStyle(.plain)
        .disabled(busyTaskID == task.id)
    }

    private func taskRow(_ task: ImprovementTaskItem) -> some View {
        let done = task.status == "done"
        return HStack(alignment: .top, spacing: 10) {
            Button {
                Task { await submitFeedback(task, status: done ? "pending" : "done") }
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
                Text(statusLabel(task.status))
                    .font(.caption2)
                    .foregroundStyle(HXColor.textTertiary)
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

    private func statusLabel(_ status: String) -> String {
        switch status {
        case "done": return "状态：已完成"
        case "partial": return "状态：部分完成"
        case "blocked": return "状态：卡住了"
        default: return "状态：待完成"
        }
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

    private func applySession(_ s: ImprovementSessionResponse) {
        let previousID = session?.sessionId
        session = s
        if previousID != s.sessionId {
            restoreIntroCollapsed(for: s.sessionId)
        }
        // Preview may already include drafted tasks; only show interactive list in coaching.
        if s.phase == "coaching" {
            tasks = s.tasks ?? []
            todayTasks = s.todayTasks ?? []
            dayIndex = s.dayIndex ?? 0
            dailyBrief = s.dailyBrief
            progress = s.progress
        } else {
            tasks = []
            todayTasks = []
            dayIndex = 0
            dailyBrief = nil
            progress = s.progress
        }
    }

    private func needsDraft(_ s: ImprovementSessionResponse) -> Bool {
        s.phase != "coaching"
            && !s.proposedFocus.isEmpty
            && (s.planItems.isEmpty || (s.rationale ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            async let profileTask = store.userService.relationshipProfile()
            async let sessionTask = store.improvementService.getSession()
            profile = try await profileTask
            var loaded = try await sessionTask
            applySession(loaded)
            let statedFocus = PlanOfferStore.current()?.focus
            if needsDraft(loaded) || (statedFocus != nil && loaded.phase != "coaching") {
                drafting = true
                defer { drafting = false }
                let keys = loaded.proposedFocus.map(\.key)
                loaded = try await store.improvementService.draft(
                    sessionID: loaded.sessionId,
                    selectedKeys: keys.isEmpty ? nil : keys,
                    force: false,
                    userFocus: statedFocus
                )
                applySession(loaded)
            }
            loadError = nil
        } catch {
            loadError = error.localizedDescription
            if profile != nil {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func regeneratePreview(_ session: ImprovementSessionResponse) async {
        drafting = true
        defer { drafting = false }
        do {
            let keys = session.proposedFocus.map(\.key)
            let drafted = try await store.improvementService.draft(
                sessionID: session.sessionId,
                selectedKeys: keys.isEmpty ? nil : keys,
                force: true,
                userFocus: PlanOfferStore.current()?.focus
            )
            applySession(drafted)
            store.showToast("已重新生成计划预览")
        } catch {
            store.errorMessage = error.localizedDescription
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
            todayTasks = res.todayTasks ?? []
            dayIndex = res.dayIndex ?? 0
            dailyBrief = res.dailyBrief ?? res.openingMessage
            progress = res.progress
            store.showToast("提升计划已确认，今日任务已安排")
            await load()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func submitFeedback(_ task: ImprovementTaskItem, status: String) async {
        guard let sessionID = session?.sessionId else { return }
        busyTaskID = task.id
        defer { busyTaskID = nil }
        let note = (feedbackNotes[task.id] ?? task.feedback ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        do {
            let res = try await store.improvementService.updateTask(
                taskID: task.id,
                sessionID: sessionID,
                status: status,
                feedback: note.isEmpty ? nil : note
            )
            tasks = res.tasks
            todayTasks = res.todayTasks ?? todayTasks
            dayIndex = res.dayIndex ?? dayIndex
            dailyBrief = res.dailyBrief ?? dailyBrief
            progress = res.progress
            store.showToast("进展已记录")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }
}
