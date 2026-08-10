import PhotosUI
import SwiftUI

/// AI Tab mode: user-authored virtual ideal partner (describe → chat).
/// UI title follows viewer gender (女友 / 男友 / 对象); API mode key stays ideal_girlfriend.
struct IdealGirlfriendView: View {
    @Bindable var store: AppStore
    var embedded: Bool = false

    @State private var descriptionText = ""
    @State private var personalityText = ""
    @State private var tags: [String] = []
    @State private var photoURL: String?
    @State private var ready = false
    @State private var editing = true
    @State private var saving = false
    @State private var uploading = false
    @State private var loadError: String?
    @State private var messages: [ChatMessage] = []
    @State private var draft = ""
    @State private var sessionID: String?
    @State private var isStreaming = false
    @State private var photoItem: PhotosPickerItem?

    private static let suggestedTags = [
        "温柔", "体贴", "理性", "幽默", "独立", "开朗", "细腻", "有主见", "稳重", "善于倾听",
    ]

    private var partnerRole: IdealPartnerRole {
        IdealPartnerRole.resolve(gender: store.currentUserGender)
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    headerCard
                    if editing {
                        editorCard
                    } else if ready {
                        profileSummaryCard
                    }
                    if ready && !editing {
                        conversationCard
                    }
                    if let loadError {
                        Text(loadError)
                            .font(.caption)
                            .foregroundStyle(HXColor.statusRed)
                    }
                }
                .padding(embedded ? 0 : 16)
            }

            if ready && !editing {
                composerBar
            }
        }
        .background(embedded ? Color.clear : HXColor.pageBackground)
        .navigationTitle(embedded ? "" : partnerRole.pageTitle)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(embedded ? .hidden : .automatic, for: .navigationBar)
        .task { await load() }
        .onChange(of: photoItem) { _, item in
            guard let item else { return }
            Task { await uploadPhoto(item) }
        }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(partnerRole.pageTitle)
                    .hxHeadline()
                Spacer()
                if ready && !editing {
                    Button("编辑档案") { editing = true }
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                }
            }
            Text("先描述理想对象（外貌/气质/价值观）与性格，可上传形象参考照片，再开始互动。不做匹配打分。")
                .font(.caption)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    private var editorCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("理想对象描述")
                .font(.caption.weight(.semibold))
                .foregroundStyle(HXColor.textSecondary)
            TextField("外貌、气质、价值观、相处方式…", text: $descriptionText, axis: .vertical)
                .lineLimit(3...6)
                .padding(10)
                .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12))

            Text("性格标签")
                .font(.caption.weight(.semibold))
                .foregroundStyle(HXColor.textSecondary)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 72), spacing: 8)], spacing: 8) {
                ForEach(Self.suggestedTags, id: \.self) { tag in
                    let on = tags.contains(tag)
                    Button {
                        if on {
                            tags.removeAll { $0 == tag }
                        } else if tags.count < 12 {
                            tags.append(tag)
                        }
                    } label: {
                        Text(tag)
                            .font(.caption.weight(.semibold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 7)
                            .background(on ? HXColor.accent : HXColor.cardBackgroundMuted, in: Capsule())
                            .foregroundStyle(on ? Color.white : HXColor.textSecondary)
                    }
                    .buttonStyle(.plain)
                }
            }

            Text("性格补充")
                .font(.caption.weight(.semibold))
                .foregroundStyle(HXColor.textSecondary)
            TextField("自由描述性格…", text: $personalityText)
                .padding(10)
                .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12))

            HStack(spacing: 12) {
                if let photoURL, let url = URL(string: photoURL) {
                    AsyncImage(url: url) { img in
                        img.resizable().scaledToFill()
                    } placeholder: {
                        Color.gray.opacity(0.15)
                    }
                    .frame(width: 56, height: 56)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                } else {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(HXColor.cardBackgroundMuted)
                        .frame(width: 56, height: 56)
                        .overlay(Text("无照片").font(.caption2).foregroundStyle(HXColor.textTertiary))
                }
                PhotosPicker(selection: $photoItem, matching: .images) {
                    Text(uploading ? "上传中…" : "上传形象参考照片")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(HXColor.accent)
                }
                .disabled(uploading)
            }

            Button {
                Task { await save() }
            } label: {
                Text(saving ? "保存中…" : "保存并开始互动")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(canSave ? HXColor.accent : HXColor.statusGray, in: RoundedRectangle(cornerRadius: 14))
            }
            .disabled(!canSave || saving)
        }
        .hxCard()
    }

    private var profileSummaryCard: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(descriptionText)
                .font(.subheadline)
                .foregroundStyle(HXColor.textPrimary)
                .lineLimit(3)
            Text(tags.joined(separator: " · ") + (photoURL != nil ? " · 已上传照片" : ""))
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxCard()
    }

    private var conversationCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(messages) { msg in
                HStack {
                    if msg.role == "user" { Spacer(minLength: 40) }
                    Text(msg.content.isEmpty && msg.streaming ? "…" : msg.content)
                        .font(.system(size: 15))
                        .foregroundStyle(msg.role == "user" ? HXColor.userBubbleText : HXColor.textPrimary)
                        .hxChatBubble(isUser: msg.role == "user")
                    if msg.role != "user" { Spacer(minLength: 40) }
                }
            }
        }
        .padding(.vertical, 4)
    }

    private var composerBar: some View {
        HStack(spacing: 10) {
            TextField("和你的理想对象聊聊…", text: $draft)
                .padding(.horizontal, 14)
                .padding(.vertical, 10)
                .background(HXColor.cardBackground, in: Capsule())
            Button {
                Task { await send() }
            } label: {
                Image(systemName: "arrow.up.circle.fill")
                    .font(.system(size: 30))
                    .foregroundStyle(
                        draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isStreaming
                            ? HXColor.statusGray : HXColor.accent
                    )
            }
            .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isStreaming)
        }
        .padding(.horizontal, embedded ? 0 : 16)
        .padding(.vertical, 10)
    }

    private var canSave: Bool {
        let desc = descriptionText.trimmingCharacters(in: .whitespacesAndNewlines)
        let ptext = personalityText.trimmingCharacters(in: .whitespacesAndNewlines)
        return desc.count >= 4 && (!tags.isEmpty || ptext.count >= 2)
    }

    private func load() async {
        do {
            let profile = try await store.idealGirlfriendService.getProfile()
            descriptionText = profile.description
            personalityText = profile.personalityText
            tags = profile.personalityTags
            photoURL = profile.photoUrl
            ready = profile.ready
            editing = !profile.ready
            loadError = nil
            if profile.ready {
                let session = try await store.idealGirlfriendService.getSession()
                sessionID = session.sessionId
                if !session.history.isEmpty {
                    messages = session.history.enumerated().map { idx, h in
                        ChatMessage(
                            id: "ig-\(idx)",
                            role: h.role == "assistant" || h.role == "ai" ? "assistant" : "user",
                            content: h.content
                        )
                    }
                } else if let opening = session.openingMessage, !opening.isEmpty {
                    messages = [ChatMessage(id: "ig-open", role: "assistant", content: opening)]
                }
            }
        } catch {
            loadError = error.localizedDescription
        }
    }

    private func save() async {
        saving = true
        defer { saving = false }
        do {
            let profile = try await store.idealGirlfriendService.putProfile(
                description: descriptionText.trimmingCharacters(in: .whitespacesAndNewlines),
                personalityTags: tags,
                personalityText: personalityText.trimmingCharacters(in: .whitespacesAndNewlines),
                photoURL: photoURL
            )
            ready = profile.ready
            editing = false
            let session = try await store.idealGirlfriendService.getSession()
            sessionID = session.sessionId
            if let opening = session.openingMessage, !opening.isEmpty {
                messages = [ChatMessage(id: "ig-open", role: "assistant", content: opening)]
            }
            store.showToast("理想对象档案已保存")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func uploadPhoto(_ item: PhotosPickerItem) async {
        uploading = true
        defer {
            uploading = false
            photoItem = nil
        }
        do {
            guard let data = try await item.loadTransferable(type: Data.self) else {
                store.errorMessage = "无法读取照片"
                return
            }
            let res = try await store.idealGirlfriendService.uploadPhoto(
                data: data,
                mimeType: "image/jpeg",
                fileName: "ideal.jpg"
            )
            photoURL = res.photoUrl
            ready = res.profile.ready
            store.showToast("照片已上传")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func send() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !isStreaming else { return }
        draft = ""
        let userID = UUID().uuidString
        let aiID = UUID().uuidString
        messages.append(ChatMessage(id: userID, role: "user", content: text))
        messages.append(ChatMessage(id: aiID, role: "assistant", content: "", streaming: true))
        isStreaming = true
        do {
            let stream = try store.idealGirlfriendService.streamChat(message: text, sessionID: sessionID)
            for try await event in stream {
                switch event {
                case .delta(let chunk):
                    if let idx = messages.firstIndex(where: { $0.id == aiID }) {
                        messages[idx].content += chunk
                    }
                case .meta(let meta):
                    if let sid = meta.sessionId, !sid.isEmpty { sessionID = sid }
                case .done:
                    break
                case .error(let msg):
                    if let idx = messages.firstIndex(where: { $0.id == aiID }) {
                        messages[idx].content = msg
                        messages[idx].streaming = false
                    }
                    isStreaming = false
                    return
                }
            }
            if let idx = messages.firstIndex(where: { $0.id == aiID }) {
                messages[idx].streaming = false
            }
        } catch {
            if let idx = messages.firstIndex(where: { $0.id == aiID }) {
                messages[idx].content = error.localizedDescription
                messages[idx].streaming = false
            }
        }
        isStreaming = false
    }
}
