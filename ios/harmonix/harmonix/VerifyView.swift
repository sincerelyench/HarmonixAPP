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
        List {
            ForEach(verifyDocTypes, id: \.type) { meta in
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(meta.title)
                            .font(.headline)
                        Text(statusText(for: meta.type))
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Spacer()

                    if uploadingDocType == meta.type {
                        ProgressView()
                            .controlSize(.small)
                    } else {
                        PhotosPicker(selection: bindingForDoc(meta.type), matching: .any(of: [.images, .videos])) {
                            Text("上传")
                        }
                        .buttonStyle(.bordered)
                    }
                }
                .padding(.vertical, 4)
            }
        }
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
