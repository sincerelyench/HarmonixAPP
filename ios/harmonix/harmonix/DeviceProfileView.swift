import Contacts
import CoreLocation
import EventKit
import Photos
import SwiftUI
import UIKit
import UniformTypeIdentifiers

// MARK: - Wire models

struct DeviceProfileConsents: Codable, Equatable {
    var calendar = false
    var sms = false
    var contacts = false
    var files = false
    var photos = false
    var appUsage = false

    enum CodingKeys: String, CodingKey {
        case calendar, sms, contacts, files, photos
        case appUsage = "app_usage"
    }
}

struct DeviceCalendarSummary: Encodable {
    let eventCount: Int
    let busyDays: Int
    let sampleTitles: [String]

    enum CodingKeys: String, CodingKey {
        case eventCount = "event_count"
        case busyDays = "busy_days"
        case sampleTitles = "sample_titles"
    }
}

struct DeviceContactsSummary: Encodable {
    let contactCount: Int
    let selfName: String?
    let selfAddress: String?

    enum CodingKeys: String, CodingKey {
        case contactCount = "contact_count"
        case selfName = "self_name"
        case selfAddress = "self_address"
    }
}

struct DeviceFilesSummary: Encodable {
    let fileCount: Int
    let fileTypes: [String]
    let sampleNames: [String]

    enum CodingKeys: String, CodingKey {
        case fileCount = "file_count"
        case fileTypes = "file_types"
        case sampleNames = "sample_names"
    }
}

struct DevicePhotosSummary: Encodable {
    let photoCount: Int
    let videoCount: Int
    let earliest: String?
    let latest: String?
    let topLocations: [String]

    enum CodingKeys: String, CodingKey {
        case photoCount = "photo_count"
        case videoCount = "video_count"
        case earliest, latest
        case topLocations = "top_locations"
    }
}

struct DeviceAppUsageItem: Encodable, Identifiable, Equatable {
    var id: String { appName }
    let appName: String
    let minutes: Int

    enum CodingKeys: String, CodingKey {
        case appName = "app_name"
        case minutes
    }
}

struct DeviceProfilePutRequest: Encodable {
    let consents: DeviceProfileConsents
    let name: String?
    let homeAddress: String?
    let platform: String?
    let calendar: DeviceCalendarSummary?
    let contacts: DeviceContactsSummary?
    let files: DeviceFilesSummary?
    let photos: DevicePhotosSummary?
    let appUsage: [DeviceAppUsageItem]

    enum CodingKeys: String, CodingKey {
        case consents, name, calendar, contacts, files, photos
        case homeAddress = "home_address"
        case platform
        case appUsage = "app_usage"
    }
}

struct DeviceProfileResponse: Decodable {
    let userId: Int
    let consents: [String: Bool]
    let facts: [String: JSONValue]
    let profileText: String
    let generatedAt: String?
    let updatedAt: String?

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case consents, facts
        case profileText = "profile_text"
        case generatedAt = "generated_at"
        case updatedAt = "updated_at"
    }
}

struct DeviceProfileGetResponse: Decodable {
    let profile: DeviceProfileResponse?
}

private extension JSONValue {
    var stringValue: String? {
        if case let .string(value) = self { return value }
        return nil
    }

    var numberValue: Double? {
        if case let .number(value) = self { return value }
        return nil
    }

    var arrayValue: [JSONValue]? {
        if case let .array(value) = self { return value }
        return nil
    }

    var objectValue: [String: JSONValue]? {
        if case let .object(value) = self { return value }
        return nil
    }
}

// MARK: - Collectors

enum DeviceProfileCollectorError: LocalizedError {
    case permissionDenied(String)

    var errorDescription: String? {
        switch self {
        case let .permissionDenied(source):
            return "\(source)未授权，已跳过该数据来源"
        }
    }
}

enum DeviceProfileCollectors {
    static let dateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()

    static func collectCalendar() async throws -> DeviceCalendarSummary {
        let store = EKEventStore()
        let granted = try await store.requestFullAccessToEvents()
        guard granted else {
            throw DeviceProfileCollectorError.permissionDenied("日历")
        }

        let now = Date()
        let start = Calendar.current.date(byAdding: .day, value: -180, to: now) ?? now
        let end = Calendar.current.date(byAdding: .day, value: 180, to: now) ?? now
        let predicate = store.predicateForEvents(withStart: start, end: end, calendars: nil)
        let events = store.events(matching: predicate)

        var busyDays = Set<String>()
        var titles: [String] = []
        for event in events {
            if let day = event.startDate {
                busyDays.insert(dateFormatter.string(from: day))
            }
            if let title = event.title?.trimmingCharacters(in: .whitespacesAndNewlines),
               !title.isEmpty,
               titles.count < 8,
               !titles.contains(title) {
                titles.append(title)
            }
        }
        return DeviceCalendarSummary(
            eventCount: events.count,
            busyDays: busyDays.count,
            sampleTitles: titles
        )
    }

    static func collectContacts(existingName: String?, existingAddress: String?) async throws -> (summary: DeviceContactsSummary, name: String?, address: String?) {
        let store = CNContactStore()
        let granted = try await store.requestAccess(for: .contacts)
        guard granted else {
            throw DeviceProfileCollectorError.permissionDenied("通讯录")
        }

        var count = 0
        let fetchRequest = CNContactFetchRequest(keysToFetch: [CNContactIdentifierKey as CNKeyDescriptor])
        try store.enumerateContacts(with: fetchRequest) { _, stop in
            count += 1
            if count >= 20000 {
                stop.pointee = true
            }
        }

        var selfName: String?
        var selfAddress: String?
        let meKeys: [CNKeyDescriptor] = [
            CNContactGivenNameKey as CNKeyDescriptor,
            CNContactMiddleNameKey as CNKeyDescriptor,
            CNContactFamilyNameKey as CNKeyDescriptor,
            CNContactPostalAddressesKey as CNKeyDescriptor,
        ]
        if let me = try? store.unifiedMeContactWithKeys(toFetch: meKeys) {
            let fullName = [me.familyName, me.givenName]
                .filter { !$0.isEmpty }
                .joined()
            if !fullName.isEmpty {
                selfName = fullName
            }
            if let postal = me.postalAddresses.first?.value {
                let formatted = CNPostalAddressFormatter
                    .string(from: postal, style: .mailingAddress)
                    .replacingOccurrences(of: "\n", with: " ")
                    .trimmingCharacters(in: .whitespacesAndNewlines)
                if !formatted.isEmpty {
                    selfAddress = String(formatted.prefix(200))
                }
            }
        }

        let summary = DeviceContactsSummary(
            contactCount: count,
            selfName: selfName,
            selfAddress: selfAddress
        )
        let resolvedName = (existingName?.isEmpty == false ? existingName : nil) ?? selfName
        let resolvedAddress = (existingAddress?.isEmpty == false ? existingAddress : nil) ?? selfAddress
        return (summary, resolvedName, resolvedAddress)
    }

    static func collectPhotos() async throws -> DevicePhotosSummary {
        let status = await PHPhotoLibrary.requestAuthorization(for: .readWrite)
        guard status == .authorized || status == .limited else {
            throw DeviceProfileCollectorError.permissionDenied("相册")
        }

        let options = PHFetchOptions()
        options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: true)]
        let assets = PHAsset.fetchAssets(with: options)

        var photoCount = 0
        var videoCount = 0
        var earliest: Date?
        var latest: Date?
        var locationBuckets: [String: (count: Int, location: CLLocation)] = [:]

        assets.enumerateObjects { asset, _, _ in
            if asset.mediaType == .video {
                videoCount += 1
            } else {
                photoCount += 1
            }
            if let date = asset.creationDate {
                if earliest == nil || date < earliest! { earliest = date }
                if latest == nil || date > latest! { latest = date }
            }
            if let location = asset.location {
                let lat = (location.coordinate.latitude * 20).rounded() / 20
                let lon = (location.coordinate.longitude * 20).rounded() / 20
                let key = String(format: "%.2f,%.2f", lat, lon)
                if let existing = locationBuckets[key] {
                    locationBuckets[key] = (existing.count + 1, existing.location)
                } else if locationBuckets.count < 50 {
                    locationBuckets[key] = (1, location)
                }
            }
        }

        let topLocations = await reverseGeocodeTopLocations(locationBuckets)

        return DevicePhotosSummary(
            photoCount: photoCount,
            videoCount: videoCount,
            earliest: earliest.map { dateFormatter.string(from: $0) },
            latest: latest.map { dateFormatter.string(from: $0) },
            topLocations: topLocations
        )
    }

    private static func reverseGeocodeTopLocations(
        _ buckets: [String: (count: Int, location: CLLocation)]
    ) async -> [String] {
        let top = buckets.values.sorted { $0.count > $1.count }.prefix(5)
        guard !top.isEmpty else { return [] }
        let geocoder = CLGeocoder()
        var names: [String] = []
        for entry in top {
            guard let placemarks = try? await geocoder.reverseGeocodeLocation(entry.location),
                  let placemark = placemarks.first else {
                continue
            }
            let parts = [placemark.locality, placemark.subLocality]
                .compactMap { $0 }
                .filter { !$0.isEmpty }
            let label = parts.isEmpty ? (placemark.name ?? "") : parts.joined(separator: " ")
            if !label.isEmpty, !names.contains(label) {
                names.append(label)
            }
            if names.count >= 4 { break }
        }
        return names
    }
}

// MARK: - Document picker

struct DeviceDocumentPicker: UIViewControllerRepresentable {
    let onPick: ([URL]) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onPick: onPick)
    }

    func makeUIViewController(context: Context) -> UIDocumentPickerViewController {
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.item], asCopy: false)
        picker.allowsMultipleSelection = true
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIDocumentPickerViewController, context: Context) {}

    final class Coordinator: NSObject, UIDocumentPickerDelegate {
        let onPick: ([URL]) -> Void

        init(onPick: @escaping ([URL]) -> Void) {
            self.onPick = onPick
        }

        func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
            onPick(urls)
        }
    }
}

// MARK: - View

struct DeviceProfileView: View {
    @Bindable var store: AppStore

    @State private var isLoading = false
    @State private var isGenerating = false
    @State private var isDeleting = false
    @State private var loadFailed = false
    @State private var profile: DeviceProfileResponse?

    @State private var consents = DeviceProfileConsents()
    @State private var name = ""
    @State private var homeAddress = ""
    @State private var filesSummary: DeviceFilesSummary?
    @State private var appUsage: [DeviceAppUsageItem] = []
    @State private var newAppName = ""
    @State private var newAppMinutes = ""

    @State private var showFilePicker = false
    @State private var showDeleteConfirm = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: HXSpacing.lg) {
                if isLoading && profile == nil {
                    ProgressView("正在加载设备画像...")
                        .frame(maxWidth: .infinity, alignment: .center)
                        .tint(HXColor.accent)
                        .padding(.vertical, 40)
                } else if loadFailed && profile == nil {
                    HXInlineRetry(message: "无法加载设备画像，请检查网络后重试") {
                        Task { await load() }
                    }
                } else {
                    introCard
                    basicInfoCard
                    permissionCard
                    syncStatusCard
                    appUsageCard
                    actionButtons
                    if let profile {
                        portraitCard(profile)
                    }
                }
            }
            .padding(HXSpacing.lg)
        }
        .background(HXColor.pageBackground)
        .navigationTitle("手机数据画像")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .refreshable { await load() }
        .sheet(isPresented: $showFilePicker) {
            DeviceDocumentPicker { urls in
                applyPickedFiles(urls)
            }
        }
        .confirmationDialog("删除设备画像？", isPresented: $showDeleteConfirm, titleVisibility: .visible) {
            Button("删除并清空手机数据摘要", role: .destructive) {
                Task { await deleteProfile() }
            }
            Button("取消", role: .cancel) {}
        } message: {
            Text("删除后服务器上的设备数据摘要和画像都会清空，需要重新授权采集后才能恢复。")
        }
    }

    private var introCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            HXSectionHeader("手机数据个人画像", systemImage: "iphone.gen3")
            Text("逐项授权后，应用会读取日历、通讯录、相册、你主动选择的本地文件以及（手动/已授权采集的）应用使用时长，生成一份几千字的个人画像，记下姓名、住址与各 App 使用时长。")
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(2)
            Text("只上传统计摘要和样本，不上传短信原文、联系人名单、照片或文件内容。可随时重新生成或删除。")
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
                .lineSpacing(2)
        }
        .hxElevatedCard()
    }

    private var basicInfoCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("姓名与住址", subtitle: "会写入画像，可由你手动修改", systemImage: "person.text.rectangle")
            TextField("姓名", text: $name)
                .textFieldStyle(.roundedBorder)
            TextField("住址", text: $homeAddress)
                .textFieldStyle(.roundedBorder)
            Text("授权通讯录后，会在你同意的情况下尝试读取“我的名片”中的姓名和地址作为默认值。")
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
        }
        .hxElevatedCard()
    }

    private var permissionCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("数据授权", subtitle: "逐项开启，未开启的来源不会读取也不会上传", systemImage: "checkmark.shield")
            consentRow("日历", detail: "读取近 360 天的事件数量、忙碌天数和少量标题样本", isOn: $consents.calendar)
            consentRow("短信", detail: "iOS 不开放短信数据库读取接口，无法读取", isOn: $consents.sms, disabled: true)
            consentRow("通讯录", detail: "读取联系人总数，以及“我的名片”中的姓名住址", isOn: $consents.contacts)
            consentRow("本地文件", detail: "仅通过系统文件选择器读取你主动选中的文件摘要", isOn: $consents.files)
            consentRow("相册", detail: "读取照片/视频数量、时间范围和地点摘要", isOn: $consents.photos)
            consentRow("应用使用时长", detail: "iOS 需 FamilyControls 特殊授权；当前支持手动填写各 App 时长", isOn: $consents.appUsage)
        }
        .hxElevatedCard()
    }

    private func consentRow(_ title: String, detail: String, isOn: Binding<Bool>, disabled: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Toggle(isOn: isOn) {
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(disabled ? HXColor.textTertiary : HXColor.textPrimary)
            }
            .disabled(disabled)
            Text(detail)
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
        }
        .padding(.vertical, 4)
    }

    private var syncStatusCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("已选择的本地文件", subtitle: "仅统计数量和文件名，不读取正文", systemImage: "folder")
            if let filesSummary {
                Text("已选择 \(filesSummary.fileCount) 个文件：\(filesSummary.fileTypes.joined(separator: "、"))")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                if !filesSummary.sampleNames.isEmpty {
                    Text("样本：" + filesSummary.sampleNames.joined(separator: "、"))
                        .font(.caption)
                        .foregroundStyle(HXColor.textTertiary)
                }
            } else {
                Text("还没有选择本地文件。点击下方按钮通过系统文件选择器挑选，应用不会扫描整机存储。")
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
            }
            Button {
                showFilePicker = true
            } label: {
                Label("选择本地文件", systemImage: "doc.badge.plus")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(HXSecondaryButtonStyle())
        }
        .hxElevatedCard()
    }

    private var appUsageCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("各 App 使用时长", subtitle: "按应用名称 + 分钟数记录，会完整写入画像", systemImage: "clock")
            Text("iOS 普通应用无法读取其他 App 的使用时长（需要 FamilyControls 特殊授权与设备活动扩展）。你可以在这里手动记录常用 App 的每日使用分钟数；Android 端则在用户授予使用情况访问权限后自动采集。")
                .font(.caption)
                .foregroundStyle(HXColor.textTertiary)
                .lineSpacing(2)

            HStack(spacing: 8) {
                TextField("App 名称", text: $newAppName)
                    .textFieldStyle(.roundedBorder)
                TextField("分钟", text: $newAppMinutes)
                    .textFieldStyle(.roundedBorder)
                    .keyboardType(.numberPad)
                    .frame(width: 80)
                Button("添加") {
                    addManualApp()
                }
                .buttonStyle(.bordered)
            }

            if appUsage.isEmpty {
                Text("还没有记录任何 App 使用时长。")
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
            } else {
                VStack(spacing: 8) {
                    ForEach(appUsage) { item in
                        HStack {
                            Text(item.appName)
                                .font(.subheadline)
                                .foregroundStyle(HXColor.textPrimary)
                            Spacer()
                            Text("\(item.minutes) 分钟")
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(HXColor.accent)
                            Button {
                                appUsage.removeAll { $0.appName == item.appName }
                            } label: {
                                Image(systemName: "trash")
                                    .foregroundStyle(HXColor.textTertiary)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            }
        }
        .hxElevatedCard()
    }

    private var actionButtons: some View {
        VStack(spacing: 10) {
            Button {
                Task { await generate() }
            } label: {
                HStack {
                    if isGenerating {
                        ProgressView().tint(.white)
                    }
                    Text(isGenerating ? "正在采集并生成..." : (profile == nil ? "授权并生成个人画像" : "重新采集并更新画像"))
                        .fontWeight(.semibold)
                }
                .frame(maxWidth: .infinity)
            }
            .buttonStyle(HXPrimaryButtonStyle())
            .disabled(isGenerating || isDeleting)

            if profile != nil {
                Button(role: .destructive) {
                    showDeleteConfirm = true
                } label: {
                    Text(isDeleting ? "正在删除..." : "删除设备画像")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXSecondaryButtonStyle())
                .disabled(isGenerating || isDeleting)
            }
        }
    }

    private func portraitCard(_ profile: DeviceProfileResponse) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HXSectionHeader("个人画像", subtitle: "共 \(profile.profileText.count) 字", systemImage: "text.quote")
            if let updated = profile.updatedAt {
                Text("生成时间：\(updated)")
                    .font(.caption)
                    .foregroundStyle(HXColor.textTertiary)
            }
            Text(profile.profileText)
                .font(.subheadline)
                .foregroundStyle(HXColor.textSecondary)
                .lineSpacing(4)
                .textSelection(.enabled)
                .fixedSize(horizontal: false, vertical: true)
        }
        .hxElevatedCard()
    }

    // MARK: - Actions

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let response = try await store.userService.deviceProfile()
            profile = response.profile
            applyLoadedProfile(response.profile)
            loadFailed = false
        } catch {
            loadFailed = (profile == nil)
            if profile != nil {
                store.errorMessage = error.localizedDescription
            }
        }
    }

    private func applyLoadedProfile(_ profile: DeviceProfileResponse?) {
        guard let profile else { return }
        if let calendar = profile.consents["calendar"] { consents.calendar = calendar }
        if let sms = profile.consents["sms"] { consents.sms = sms }
        if let contacts = profile.consents["contacts"] { consents.contacts = contacts }
        if let files = profile.consents["files"] { consents.files = files }
        if let photos = profile.consents["photos"] { consents.photos = photos }
        if let appUsageConsent = profile.consents["app_usage"] { consents.appUsage = appUsageConsent }
        if let savedName = profile.facts["name"]?.stringValue { name = savedName }
        if let savedAddress = profile.facts["home_address"]?.stringValue { homeAddress = savedAddress }

        if let rows = profile.facts["app_usage"]?.arrayValue {
            appUsage = rows.compactMap { row in
                guard let object = row.objectValue,
                      let appName = object["app_name"]?.stringValue,
                      let minutes = object["minutes"]?.numberValue else {
                    return nil
                }
                return DeviceAppUsageItem(appName: appName, minutes: Int(minutes))
            }
        }
        if let files = profile.facts["files"]?.objectValue {
            let count = Int(files["file_count"]?.numberValue ?? 0)
            let types = files["file_types"]?.arrayValue?.compactMap { $0.stringValue } ?? []
            let samples = files["sample_names"]?.arrayValue?.compactMap { $0.stringValue } ?? []
            filesSummary = DeviceFilesSummary(fileCount: count, fileTypes: types, sampleNames: samples)
        }
    }

    private func addManualApp() {
        let trimmedName = newAppName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty, let minutes = Int(newAppMinutes), minutes >= 0 else {
            store.errorMessage = "请填写 App 名称和有效分钟数"
            return
        }
        if let existing = appUsage.firstIndex(where: { $0.appName == trimmedName }) {
            appUsage[existing] = DeviceAppUsageItem(appName: trimmedName, minutes: minutes)
        } else {
            appUsage.append(DeviceAppUsageItem(appName: trimmedName, minutes: minutes))
        }
        newAppName = ""
        newAppMinutes = ""
    }

    private func collectContactsSummary() async -> DeviceContactsSummary? {
        do {
            let result = try await DeviceProfileCollectors.collectContacts(
                existingName: name.trimmingCharacters(in: .whitespacesAndNewlines),
                existingAddress: homeAddress.trimmingCharacters(in: .whitespacesAndNewlines)
            )
            if name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, let pickedName = result.name {
                name = pickedName
            }
            if homeAddress.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, let pickedAddress = result.address {
                homeAddress = pickedAddress
            }
            return result.summary
        } catch {
            warningStorage.append("通讯录：\(error.localizedDescription)")
            return nil
        }
    }

    @State private var warningStorage: [String] = []

    private func generate() async {
        isGenerating = true
        warningStorage = []
        defer { isGenerating = false }

        var calendarSummary: DeviceCalendarSummary?
        if consents.calendar {
            do {
                calendarSummary = try await DeviceProfileCollectors.collectCalendar()
            } catch {
                warningStorage.append("日历：\(error.localizedDescription)")
            }
        }

        var contactsSummary: DeviceContactsSummary?
        if consents.contacts {
            contactsSummary = await collectContactsSummary()
        }

        var photosSummary: DevicePhotosSummary?
        if consents.photos {
            do {
                photosSummary = try await DeviceProfileCollectors.collectPhotos()
            } catch {
                warningStorage.append("相册：\(error.localizedDescription)")
            }
        }

        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedAddress = homeAddress.trimmingCharacters(in: .whitespacesAndNewlines)
        let payload = DeviceProfilePutRequest(
            consents: consents,
            name: trimmedName.isEmpty ? nil : trimmedName,
            homeAddress: trimmedAddress.isEmpty ? nil : trimmedAddress,
            platform: "iOS",
            calendar: consents.calendar ? calendarSummary : nil,
            contacts: consents.contacts ? contactsSummary : nil,
            files: consents.files ? filesSummary : nil,
            photos: consents.photos ? photosSummary : nil,
            appUsage: consents.appUsage ? appUsage : []
        )

        do {
            let response = try await store.userService.putDeviceProfile(payload)
            profile = response
            store.showToast("个人画像已生成")
            if !warningStorage.isEmpty {
                store.errorMessage = "部分数据未读取：" + warningStorage.joined(separator: "；")
            }
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func deleteProfile() async {
        isDeleting = true
        defer { isDeleting = false }
        do {
            try await store.userService.deleteDeviceProfile()
            profile = nil
            filesSummary = nil
            appUsage = []
            name = ""
            homeAddress = ""
            consents = DeviceProfileConsents()
            store.showToast("设备画像已删除")
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }

    private func applyPickedFiles(_ urls: [URL]) {
        var types: [String] = []
        var names: [String] = []
        var chosen: [URL] = []
        for url in urls {
            let accessing = url.startAccessingSecurityScopedResource()
            defer { if accessing { url.stopAccessingSecurityScopedResource() } }
            chosen.append(url)
            let ext = url.pathExtension.lowercased()
            let typeLabel = ext.isEmpty ? "无扩展名" : ext
            if !types.contains(typeLabel) {
                types.append(typeLabel)
            }
            if names.count < 10 {
                names.append(url.lastPathComponent)
            }
        }
        guard !chosen.isEmpty else { return }
        filesSummary = DeviceFilesSummary(
            fileCount: chosen.count,
            fileTypes: types,
            sampleNames: names
        )
        consents.files = true
        store.showToast("已记录 \(chosen.count) 个文件摘要")
    }
}
