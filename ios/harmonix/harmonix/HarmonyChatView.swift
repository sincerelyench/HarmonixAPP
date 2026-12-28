import SwiftUI

/// 合拍 chat. User messages only. Does not change match status.
struct HarmonyChatView: View {
    @Bindable var store: AppStore
    let match: MatchItem
    var onClose: () -> Void

    @State private var notice = "正在申请聊天…"
    @State private var messages: [HarmonyChatMessageItem] = []
    @State private var draft = ""
    @State private var sending = false

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: HXSpacing.md) {
                Text(notice)
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
                Text("状态保持待确认，不会因此进入心动。")
                    .font(.caption2)
                    .foregroundStyle(HXColor.textTertiary)
                ScrollView {
                    if messages.isEmpty {
                        Text("还没有消息。写一句开场。")
                            .font(.subheadline)
                            .foregroundStyle(HXColor.textSecondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        VStack(alignment: .trailing, spacing: HXSpacing.sm) {
                            ForEach(messages) { message in
                                Text(message.content)
                                    .font(.subheadline)
                                    .padding(HXSpacing.sm)
                                    .background(HXColor.accent.opacity(0.15))
                                    .clipShape(RoundedRectangle(cornerRadius: 12))
                                    .frame(maxWidth: .infinity, alignment: .trailing)
                            }
                        }
                    }
                }
                HStack {
                    TextField("写给对方", text: $draft)
                        .textFieldStyle(.roundedBorder)
                    Button(sending ? "…" : "发送") {
                        Task { await send() }
                    }
                    .disabled(sending || draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
            .padding(HXSpacing.md)
            .navigationTitle("合拍聊天")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("关闭", action: onClose)
                }
            }
            .task { await open() }
        }
    }

    private func open() async {
        do {
            let state = try await store.matchService.requestHarmonyChat(matchID: match.id)
            let listed = try await store.matchService.listHarmonyMessages(matchID: match.id)
            notice = state.notice
            messages = listed.messages
        } catch {
            notice = error.localizedDescription
        }
    }

    private func send() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        if text.isEmpty || sending { return }
        sending = true
        defer { sending = false }
        do {
            _ = try await store.matchService.sendHarmonyMessage(matchID: match.id, content: text)
            draft = ""
            let listed = try await store.matchService.listHarmonyMessages(matchID: match.id)
            messages = listed.messages
            notice = listed.notice
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }
}
