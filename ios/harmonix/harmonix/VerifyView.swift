import PhotosUI
import SwiftUI
import UniformTypeIdentifiers

private struct VerifyDocMeta {
    let type: String
    let title: String
}

private let verifyDocTypes: [VerifyDocMeta] = [
    .init(type: "photo", title: "真实照片"),
    .init(type: "degree", title: "学历证书"),
    .init(type: "salary", title: "收入证明"),
    .init(type: "video", title: "视频验证"),
    .init(type: "id_card", title: "身份证"),
]

struct VerifyView: View {
    @Bindable var store: AppStore

    @State private var status: VerifyStatusResponse?
    @State private var isLoading = false
    @State private var uploadingDocType: String?
    @State private var pickerItem: PhotosPickerItem?
    @State private var pickerDocType: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                headerCard

                ForEach(verifyDocTypes, id: \.type) { meta in
                    verifyCard(meta)
                }
            }
        }
        .padding(16)
        .background(HXColor.pageBackground)
        .navigationTitle("真实性资料")
        .navigationBarTitleDisplayMode(.inline)
        .task { await loadStatus() }
        .refreshable { await loadStatus() }
        .onChange(of: pickerItem) { _, item in
            guard let item, let docType = pickerDocType else { return }
            Task {
                await upload(item: item, docType: docType)
            }
        }
    }

    private var headerCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("让你的资料更值得被认真对待")
                .font(.system(size: 26, weight: .bold, design: .rounded))
                .foregroundStyle(HXColor.textPrimary)

            Text("上传真实照片、学历、收入、视频等资料，不只是为了通过审核，更是为了让你的匹配对象更快建立信任。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(3)

            HStack(spacing: 10) {
                statBadge(icon: "checkmark.shield.fill", color: HXColor.statusGreen, title: "已通过", value: "\(approvedCount) 项")
                statBadge(icon: "clock.fill", color: HXColor.accent, title: "审核中", value: "\(pendingCount) 项")
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            HXColor.heroGradient,
            in: RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
                .stroke(HXColor.cardStroke, lineWidth: 1)
        )
        .shadow(color: HXColor.cardShadow, radius: 16, x: 0, y: 10)
    }

    private func verifyCard(_ meta: VerifyDocMeta) -> some View {
        let status = documentStatus(for: meta.type)

        return VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(meta.title)
                        .font(.headline)
                        .foregroundStyle(HXColor.textPrimary)

                    Text(statusDescription(for: meta.type))
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                        .lineSpacing(2)
                }

                Spacer()

                Text(statusBadgeTitle(for: status))
                    .hxStatusBadge(color: statusBadgeColor(for: status))
            }

            if let note = documentNote(for: meta.type), !note.isEmpty {
                Text(note)
                    .font(.caption)
                    .foregroundStyle(HXColor.textTertiary)
            }

            if uploadingDocType == meta.type {
                HStack(spacing: 8) {
                    ProgressView()
                        .controlSize(.small)
                    Text("正在上传，请稍候")
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                }
            } else {
                PhotosPicker(selection: bindingForDoc(meta.type), matching: .any(of: [.images, .videos])) {
                    Text(status == "approved" ? "重新上传" : "上传资料")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXSecondaryButtonStyle())
            }
        }
        .hxElevatedCard()
    }

    private func bindingForDoc(_ docType: String) -> Binding<PhotosPickerItem?> {
        Binding {
            pickerDocType == docType ? pickerItem : nil
        } set: { newValue in
            pickerDocType = docType
            pickerItem = newValue
        }
    }

    private func loadStatus() async {
        isLoading = true
        defer { isLoading = false }
        do {
            status = try await store.verifyService.getStatus()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func upload(item: PhotosPickerItem, docType: String) async {
        guard uploadingDocType == nil else { return }
        uploadingDocType = docType
        defer {
            uploadingDocType = nil
            pickerItem = nil
            pickerDocType = nil
        }

        do {
            guard let data = try await item.loadTransferable(type: Data.self) else {
                store.errorMessage = "无法读取所选文件"
                return
            }
            let fileType = resolveFileType(from: item)
            let tempURL = FileManager.default.temporaryDirectory
                .appendingPathComponent("verify-\(UUID().uuidString)")
                .appendingPathExtension(fileType.fileExtension)
            try data.write(to: tempURL)
            defer { try? FileManager.default.removeItem(at: tempURL) }

            _ = try await store.verifyService.uploadDocument(
                docType: docType,
                fileURL: tempURL,
                mimeType: fileType.mimeType,
                fileName: "verify.\(fileType.fileExtension)"
            )
            await loadStatus()
            store.showToast("材料已上传，等待审核")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func statusText(for docType: String) -> String {
        let value = status?.documents.first(where: { $0.docType == docType })?.status
        switch value {
        case "approved":
            return "已通过"
        case "pending":
            return "审核中"
        default:
            return isLoading ? "加载中" : "未上传"
        }
    }

    private func documentStatus(for docType: String) -> String {
        status?.documents.first(where: { $0.docType == docType })?.status ?? "missing"
    }

    private func documentNote(for docType: String) -> String? {
        status?.documents.first(where: { $0.docType == docType })?.reviewerNote
    }

    private func statusDescription(for docType: String) -> String {
        switch docType {
        case "photo":
            return "帮助对方确认你的形象真实可信。"
        case "degree":
            return "补充教育背景，让资料更完整。"
        case "salary":
            return "增强长期关系中的现实信任感。"
        case "video":
            return "最能证明真人状态与表达方式。"
        case "id_card":
            return "仅用于平台真实性核验，不会直接展示给他人。"
        default:
            return "补充这项资料可以进一步提升可信度。"
        }
    }

    private func statusBadgeTitle(for status: String) -> String {
        switch status {
        case "approved":
            return "已通过"
        case "pending":
            return "审核中"
        default:
            return isLoading ? "加载中" : "未上传"
        }
    }

    private func statusBadgeColor(for status: String) -> Color {
        switch status {
        case "approved":
            return HXColor.statusGreen
        case "pending":
            return HXColor.accent
        default:
            return HXColor.statusGray
        }
    }

    private var approvedCount: Int {
        status?.documents.filter { $0.status == "approved" }.count ?? 0
    }

    private var pendingCount: Int {
        status?.documents.filter { $0.status == "pending" }.count ?? 0
    }

    private func statBadge(icon: String, color: Color, title: String, value: String) -> some View {
        HStack(spacing: 8) {
            Image(systemName: icon)
                .font(.caption2.weight(.bold))
                .foregroundStyle(color)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.caption2)
                    .foregroundStyle(HXColor.textTertiary)
                Text(value)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textPrimary)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(HXColor.surfaceGlassSecondary, in: Capsule())
        .overlay(Capsule().stroke(HXColor.cardStroke, lineWidth: 1))
    }

    private func resolveFileType(from item: PhotosPickerItem) -> (mimeType: String, fileExtension: String) {
        guard let type = item.supportedContentTypes.first else {
            return ("image/jpeg", "jpg")
        }

        if type.conforms(to: .movie) || type.conforms(to: .video) {
            return ("video/mp4", "mp4")
        }
        if type.conforms(to: .png) {
            return ("image/png", "png")
        }
        return ("image/jpeg", "jpg")
    }
}
