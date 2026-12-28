import PhotosUI
import SwiftUI
import UIKit
import UniformTypeIdentifiers

struct VerifyView: View {
    @Bindable var store: AppStore

    @State private var sections: [AuthenticitySection] = []
    @State private var isLoading = false
    @State private var uploadingDocType: String?
    @State private var photoItems: [PhotosPickerItem] = []
    @State private var imageItem: PhotosPickerItem?
    @State private var activeDocType: String?
    @State private var showCamera = false
    @State private var cameraCapturesVideo = true
    @State private var showFile = false
    @State private var educationCode = ""

    private let photoMax = 15

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("没有自动核验")
                        .font(.headline)
                    Text("状态只有未提交和已提交待审。没有接上人脸比对、学信网、身份证或税务核验时，不会显示已通过。")
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                }
                .hxElevatedCard()

                if isLoading && sections.isEmpty {
                    ProgressView("正在读取真实性资料")
                }

                ForEach(sections) { section in
                    sectionCard(section)
                }
            }
        }
        .padding(16)
        .background(HXColor.pageBackground)
        .navigationTitle("真实性资料")
        .navigationBarTitleDisplayMode(.inline)
        .task { await loadCatalog() }
        .refreshable { await loadCatalog() }
        .onChange(of: photoItems) { _, items in
            guard !items.isEmpty, let docType = activeDocType else { return }
            Task { await uploadPhotos(items, docType: docType) }
        }
        .onChange(of: imageItem) { _, item in
            guard let item, let docType = activeDocType else { return }
            Task { await uploadPickerItem(item, docType: docType) }
        }
        .sheet(isPresented: $showCamera) {
            CameraVideoPicker(capturesVideo: cameraCapturesVideo) { url in
                showCamera = false
                guard let docType = activeDocType else { return }
                let ext = cameraCapturesVideo ? "mp4" : "jpg"
                let copy = FileManager.default.temporaryDirectory
                    .appendingPathComponent("capture-\(UUID().uuidString).\(ext)")
                do {
                    if FileManager.default.fileExists(atPath: copy.path) {
                        try FileManager.default.removeItem(at: copy)
                    }
                    try FileManager.default.copyItem(at: url, to: copy)
                } catch {
                    store.errorMessage = "录像没有保存下来"
                    return
                }
                let mime = cameraCapturesVideo ? "video/mp4" : "image/jpeg"
                let name = cameraCapturesVideo ? "liveness.mp4" : "face.jpg"
                Task { await uploadFile(copy, docType: docType, mimeType: mime, fileName: name) }
            } onCancel: {
                showCamera = false
            }
        }
        .fileImporter(isPresented: $showFile, allowedContentTypes: [.image, .pdf, .movie, .plainText]) { result in
            switch result {
            case .success(let url):
                guard let docType = activeDocType else { return }
                Task { await uploadImported(url, docType: docType) }
            case .failure:
                store.errorMessage = "没有读到文件"
            }
        }
    }

    @ViewBuilder
    private func sectionCard(_ section: AuthenticitySection) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(section.title).font(.headline)
                Spacer()
                Text(section.status)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.accent)
            }
            Text(section.summary)
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
            ForEach(section.steps, id: \.self) { step in
                Text(step).font(.caption).foregroundStyle(HXColor.textSecondary)
            }
            ForEach(section.submit, id: \.self) { item in
                Text("提交：\(item)").font(.caption).foregroundStyle(HXColor.textPrimary)
            }
            if !section.exampleLines.isEmpty {
                VStack(alignment: .leading, spacing: 4) {
                    if !section.exampleTitle.isEmpty {
                        Text(section.exampleTitle).font(.caption.weight(.semibold))
                    }
                    ForEach(section.exampleLines, id: \.self) { line in
                        Text(line).font(.caption)
                    }
                    if !section.exampleNote.isEmpty {
                        Text(section.exampleNote)
                            .font(.caption2)
                            .foregroundStyle(HXColor.textTertiary)
                    }
                }
                .padding(10)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12))
            }
            ForEach(section.slots) { slot in
                VStack(alignment: .leading, spacing: 8) {
                    slotControl(slot, section: section)
                    savedFiles(slot)
                }
            }
        }
        .hxElevatedCard()
    }

    @ViewBuilder
    private func slotControl(_ slot: AuthenticitySlot, section: AuthenticitySection) -> some View {
        let title = "\(slot.action) · \(slot.present ? "已保存" : "未提交")"
        if uploadingDocType == slot.docType {
            ProgressView("正在上传")
        } else if slot.accept == "text" {
            VStack(alignment: .leading, spacing: 8) {
                Text(slot.guide)
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
                TextField("备案表上的在线验证码", text: $educationCode)
                    .textFieldStyle(.roundedBorder)
                Button(slot.action) {
                    Task { await submitCode() }
                }
                .buttonStyle(HXSecondaryButtonStyle())
            }
        } else if slot.docType == "photo" {
            let count = section.photoCount ?? 0
            let room = max(photoMax - count, 0)
            if room == 0 {
                VStack(alignment: .leading, spacing: 8) {
                    Text(slot.guide)
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                    Button("照片最多 \(photoMax) 张") {
                        store.errorMessage = "照片最多 \(photoMax) 张"
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                }
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    Text(slot.guide)
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                    PhotosPicker(selection: $photoItems, maxSelectionCount: room, matching: .images) {
                        Text(title).frame(maxWidth: .infinity)
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                    .onTapGesture { activeDocType = slot.docType }
                    .simultaneousGesture(TapGesture().onEnded { activeDocType = slot.docType })
                }
            }
        } else if slot.accept == "video" || slot.accept == "camera" {
            VStack(alignment: .leading, spacing: 8) {
                Text(slot.guide)
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
                Button(title) {
                    activeDocType = slot.docType
                    cameraCapturesVideo = slot.accept == "video"
                    guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
                        store.errorMessage = slot.accept == "video"
                            ? "这台设备没有摄像头，不能录本人录像，也不会记成已通过"
                            : "这台设备没有摄像头，不能做人脸识别，也不会记成已通过"
                        return
                    }
                    showCamera = true
                }
                .buttonStyle(HXSecondaryButtonStyle())
            }
        } else {
            VStack(alignment: .leading, spacing: 8) {
                Text(slot.guide)
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
                if slot.accept == "file" {
                    Button(title) {
                        activeDocType = slot.docType
                        showFile = true
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                } else {
                    PhotosPicker(selection: $imageItem, matching: .images) {
                        Text(title).frame(maxWidth: .infinity)
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                    .simultaneousGesture(TapGesture().onEnded { activeDocType = slot.docType })
                }
            }
        }
    }

    private func loadCatalog() async {
        isLoading = true
        defer { isLoading = false }
        do {
            sections = try await store.verifyService.getCatalog().sections
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func uploadPhotos(_ items: [PhotosPickerItem], docType: String) async {
        let room = photoMax - (sections.first { $0.id == "photos" }?.photoCount ?? 0)
        if items.isEmpty {
            store.errorMessage = "至少上传 1 张照片"
            photoItems = []
            return
        }
        if items.count > room {
            store.errorMessage = "照片最多 \(photoMax) 张"
            photoItems = []
            return
        }
        for item in items {
            await uploadPickerItem(item, docType: docType)
        }
        photoItems = []
    }

    private func uploadPickerItem(_ item: PhotosPickerItem, docType: String) async {
        do {
            guard let data = try await item.loadTransferable(type: Data.self), !data.isEmpty else {
                store.errorMessage = "至少上传 1 张照片"
                return
            }
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("verify-\(UUID().uuidString).jpg")
            try data.write(to: url)
            defer { try? FileManager.default.removeItem(at: url) }
            await uploadFile(url, docType: docType, mimeType: "image/jpeg", fileName: "photo.jpg")
        } catch {
            store.errorMessage = error.localizedDescription
        }
        imageItem = nil
    }

    private func uploadImported(_ url: URL, docType: String) async {
        let accessing = url.startAccessingSecurityScopedResource()
        defer { if accessing { url.stopAccessingSecurityScopedResource() } }
        let ext = url.pathExtension.isEmpty ? "bin" : url.pathExtension
        let copy = FileManager.default.temporaryDirectory.appendingPathComponent("verify-\(UUID().uuidString).\(ext)")
        do {
            if FileManager.default.fileExists(atPath: copy.path) {
                try FileManager.default.removeItem(at: copy)
            }
            try FileManager.default.copyItem(at: url, to: copy)
            let mime = UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
            await uploadFile(copy, docType: docType, mimeType: mime, fileName: url.lastPathComponent)
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    @ViewBuilder
    private func savedFiles(_ slot: AuthenticitySlot) -> some View {
        ForEach(slot.files ?? []) { file in
            Button("查看已保存：\(file.name)") {
                Task { await openSaved(file.id) }
            }
            .font(.caption)
        }
    }

    private func openSaved(_ docId: String) async {
        do {
            let url = try await store.verifyService.documentURL(docId: docId)
            await MainActor.run {
                UIApplication.shared.open(url)
            }
        } catch {
            store.errorMessage = "没有打开已保存的文件"
        }
    }

    private func uploadFile(_ url: URL, docType: String, mimeType: String, fileName: String) async {
        guard uploadingDocType == nil else { return }
        uploadingDocType = docType
        defer { uploadingDocType = nil }
        do {
            _ = try await store.verifyService.uploadDocument(
                docType: docType,
                fileURL: url,
                mimeType: mimeType,
                fileName: fileName
            )
            store.showToast("已提交，待审")
            await loadCatalog()
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func submitCode() async {
        let code = educationCode.trimmingCharacters(in: .whitespacesAndNewlines)
        guard code.count >= 4 else {
            store.errorMessage = "请填写备案表上的在线验证码"
            return
        }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("chsi-code.txt")
        do {
            try Data(code.utf8).write(to: url)
            await uploadFile(url, docType: "education_chsi_code", mimeType: "text/plain", fileName: "chsi-code.txt")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }
}

private struct CameraVideoPicker: UIViewControllerRepresentable {
    var capturesVideo: Bool
    var onPicked: (URL) -> Void
    var onCancel: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onPicked: onPicked, onCancel: onCancel)
    }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.cameraDevice = .front
        picker.delegate = context.coordinator
        if capturesVideo {
            picker.mediaTypes = ["public.movie"]
            picker.videoMaximumDuration = 15
            picker.videoQuality = .typeMedium
            picker.cameraCaptureMode = .video
        } else {
            picker.mediaTypes = ["public.image"]
            picker.cameraCaptureMode = .photo
        }
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let onPicked: (URL) -> Void
        let onCancel: () -> Void

        init(onPicked: @escaping (URL) -> Void, onCancel: @escaping () -> Void) {
            self.onPicked = onPicked
            self.onCancel = onCancel
        }

        func imagePickerController(
            _ picker: UIImagePickerController,
            didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
        ) {
            if let url = info[.mediaURL] as? URL {
                onPicked(url)
            } else if let image = info[.originalImage] as? UIImage,
                      let data = image.jpegData(compressionQuality: 0.85) {
                let url = FileManager.default.temporaryDirectory
                    .appendingPathComponent("face-\(UUID().uuidString).jpg")
                do {
                    try data.write(to: url)
                    onPicked(url)
                } catch {
                    onCancel()
                }
            } else {
                onCancel()
            }
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            onCancel()
        }
    }
}
