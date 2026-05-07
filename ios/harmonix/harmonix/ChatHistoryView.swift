import SwiftUI

struct ChatHistoryView: View {
    @Environment(\.dismiss) private var dismiss

    @Binding var sessions: [ConversationSessionItem]
    let selectedSessionID: String?
    let onSelect: (String) async -> Void
    let onDeleteRisk: (String) async throws -> ConversationSessionDeleteResponse
    let onDelete: (String) async -> Void
    let onFetchClearStats: () async throws -> ConversationClearSessionsResponse
    let onClearAll: () async -> Void
    let onError: (String) -> Void

    @State private var activeAlert: ActiveAlert?
    @State private var isClearLoading = false

    private enum ActiveAlert: Identifiable {
        case singleDelete(sessionID: String, warning: String?)
        case clearAll(warning: String)

        var id: String {
            switch self {
            case .singleDelete(let sessionID, _):
                return "delete-\(sessionID)"
            case .clearAll:
                return "clear-all"
            }
        }
    }

    var body: some View {
        List {
            if sessions.isEmpty {
                emptyState
                    .listRowInsets(EdgeInsets(top: 28, leading: 20, bottom: 28, trailing: 20))
                    .listRowSeparator(.hidden)
                    .listRowBackground(Color.clear)
            } else {
                historyList
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .background(HXColor.pageBackground.ignoresSafeArea())
        .safeAreaInset(edge: .bottom) {
            Color.clear
                .frame(height: 88)
        }
        .navigationTitle("会话历史")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    Task { await fetchClearStats() }
                } label: {
                    if isClearLoading {
                        ProgressView()
                            .controlSize(.small)
                    } else {
                        Text("清空全部")
                    }
                }
                .disabled(isClearLoading || sessions.isEmpty)
            }
        }
        .alert(item: $activeAlert) { alert in
            switch alert {
            case .singleDelete(let sessionID, let warning):
                return Alert(
                    title: Text("删除聊天记录"),
                    message: Text(warning ?? "删除这段聊天记录？"),
                    primaryButton: .destructive(Text("删除")) {
                        Task { await deleteSession(sessionID) }
                    },
                    secondaryButton: .cancel(Text("取消"))
                )
            case .clearAll(let warning):
                return Alert(
                    title: Text("清空全部历史"),
                    message: Text(clearAllMessage(from: warning)),
                    primaryButton: .destructive(Text("清空")) {
                        Task { await clearAllSessions() }
                    },
                    secondaryButton: .cancel(Text("取消"))
                )
            }
        }
    }

    @ViewBuilder
    private var historyList: some View {
        ForEach(sessions) { session in
            historyRow(session)
                .listRowInsets(EdgeInsets(top: 0, leading: 16, bottom: 10, trailing: 16))
                .listRowSeparator(.hidden)
                .listRowBackground(Color.clear)
        }
    }

    private var emptyState: some View {
        VStack(alignment: .center, spacing: 10) {
            Image(systemName: "clock.arrow.circlepath")
                .font(.system(size: 24, weight: .medium))
                .foregroundStyle(HXColor.textTertiary)

            Text("还没有历史会话")
                .font(.system(size: 18, weight: .semibold, design: .rounded))
                .foregroundStyle(HXColor.textPrimary)

            Text("开始聊天后，这里会保留可切换的完整记录。")
                .font(.system(size: 14, weight: .medium))
                .foregroundStyle(HXColor.textSecondary)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
    }

    private func historyRow(_ session: ConversationSessionItem) -> some View {
        let selected = selectedSessionID == session.sessionId

        return HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 8) {
                    Text(displayTitle(for: session))
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(HXColor.textPrimary)
                        .lineLimit(1)

                    Text(modeLabel(for: session.mode))
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(modeColor(for: session.mode))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(modeColor(for: session.mode).opacity(0.12), in: Capsule())
                }

                Text(sessionMetaLine(for: session))
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(HXColor.textSecondary)
                    .lineLimit(2)
            }

            Spacer(minLength: 10)

            if selected {
                Image(systemName: "checkmark.circle.fill")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(HXColor.accent)
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            selected ? HXColor.accentLight : HXColor.cardBackground,
            in: RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
                .stroke(selected ? HXColor.accent.opacity(0.18) : HXColor.cardStroke, lineWidth: 1)
        )
        .contentShape(Rectangle())
        .onTapGesture {
            Task {
                await onSelect(session.sessionId)
                dismiss()
            }
        }
        .swipeActions(edge: .trailing, allowsFullSwipe: false) {
            Button(role: .destructive) {
                Task { await fetchDeleteRisk(for: session.sessionId) }
            } label: {
                Label("删除", systemImage: "trash")
            }
        }
        .accessibilityAddTraits(.isButton)
    }

    private func fetchDeleteRisk(for sessionID: String) async {
        do {
            let resp = try await onDeleteRisk(sessionID)
            activeAlert = .singleDelete(sessionID: sessionID, warning: resp.warningMessage)
        } catch {
            onError(error.localizedDescription)
        }
    }

    private func deleteSession(_ sessionID: String) async {
        await onDelete(sessionID)
    }

    private func fetchClearStats() async {
        isClearLoading = true
        defer { isClearLoading = false }
        do {
            let stats = try await onFetchClearStats()
            activeAlert = .clearAll(warning: stats.warningMessage)
        } catch {
            onError(error.localizedDescription)
        }
    }

    private func clearAllSessions() async {
        await onClearAll()
        dismiss()
    }

    private func clearAllMessage(from warning: String) -> String {
        let resetNote = "\n\n清空后会重新进入建立档案流程，但不会重新显示 Intro。"
        if warning.contains("重新进入建立档案流程") {
            return warning
        }
        return warning + resetNote
    }

    private func displayTitle(for session: ConversationSessionItem) -> String {
        if let title = session.title?.trimmingCharacters(in: .whitespacesAndNewlines), !title.isEmpty {
            return title
        }
        return session.mode == "onboarding" ? "认识真实的你" : "AI 对话"
    }

    private func modeLabel(for mode: String) -> String {
        switch mode {
        case "onboarding":
            return "建立档案"
        case "listening_record":
            return "倾听记录"
        default:
            return "陪聊"
        }
    }

    private func modeColor(for mode: String) -> Color {
        switch mode {
        case "onboarding":
            return Color(red: 0.66, green: 0.45, blue: 0.85)
        case "listening_record":
            return Color(red: 0.30, green: 0.59, blue: 0.79)
        default:
            return HXColor.accent
        }
    }

    private func sessionMetaLine(for session: ConversationSessionItem) -> String {
        let statusText = session.finalizedAt == nil ? "进行中" : "已结束"
        let turnText = session.lastTurnSeq > 0 ? "最近第 \(session.lastTurnSeq) 轮" : "还没有轮次"
        let timeText = relativeTimeText(from: session.lastTurnAt ?? session.updatedAt)
        return "\(statusText) · \(turnText) · \(timeText)"
    }

    private func relativeTimeText(from raw: String) -> String {
        let formatter = RelativeDateTimeFormatter()
        formatter.locale = Locale(identifier: "zh_CN")
        formatter.unitsStyle = .short

        let primary = ISO8601DateFormatter()
        primary.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = primary.date(from: raw) {
            return formatter.localizedString(for: date, relativeTo: Date())
        }

        let fallback = ISO8601DateFormatter()
        if let date = fallback.date(from: raw) {
            return formatter.localizedString(for: date, relativeTo: Date())
        }

        return "刚刚更新"
    }
}
