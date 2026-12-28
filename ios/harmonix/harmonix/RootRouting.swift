import Foundation

/// E1: the single, centralized root routing decision.
///
/// Routing is derived from the (server-reconciled) flow gates so there is exactly
/// one place that decides which top-level screen is shown. This avoids inconsistent
/// gate combinations leaking into the view layer.
enum RootRoute: Equatable {
    case loading
    case intro
    case onboarding
    case onboardingReview
    case main
}

/// Ideal-partner persona direction from `users.gender`.
/// Mode API key stays `ideal_girlfriend`; UI/prompt copy follows this role.
enum IdealPartnerRole: Equatable {
    case girlfriend
    case boyfriend
    case partner

    /// Accepts male/female/男/女; unknown/other → neutral partner.
    static func resolve(gender: String?) -> IdealPartnerRole {
        let g = (gender ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
        if ["male", "m", "man", "男"].contains(g) { return .girlfriend }
        if ["female", "f", "woman", "女"].contains(g) { return .boyfriend }
        return .partner
    }

    var chipLabel: String {
        switch self {
        case .girlfriend: return "理想女友"
        case .boyfriend: return "理想男友"
        case .partner: return "理想对象"
        }
    }

    var pageTitle: String {
        switch self {
        case .girlfriend: return "虚拟理想女友"
        case .boyfriend: return "虚拟理想男友"
        case .partner: return "虚拟理想对象"
        }
    }

    var loadError: String {
        switch self {
        case .girlfriend: return "理想女友档案加载失败"
        case .boyfriend: return "理想男友档案加载失败"
        case .partner: return "理想对象档案加载失败"
        }
    }
}

/// AI Tab surface modes (完善档案 / 陪伴 / 提升计划 / 理想对象).
/// Compact chip labels fit a 4-up switcher; page titles use full product names
/// (提升计划 → 「吸引力和关系提升计划」; ideal → gender-aware 虚拟理想*).
enum AITabMode: String, CaseIterable, Identifiable, Equatable {
    case archive
    case companion
    case plan
    case idealGirlfriend = "ideal_girlfriend"

    var id: String { rawValue }

    /// Static fallback (neutral). Prefer `title(gender:)`.
    var title: String {
        title(gender: nil)
    }

    func title(gender: String?) -> String {
        switch self {
        case .archive: return "完善档案"
        case .companion: return "陪伴"
        case .plan: return "提升计划"
        case .idealGirlfriend: return IdealPartnerRole.resolve(gender: gender).chipLabel
        }
    }
}

/// Pure helpers for AI Tab default-mode selection.
///
/// Archive completeness matches backend `companion_service.needs_archive_collection`
/// (inverse): stage ∈ {traits_extracted, active, completed, confirmed}.
enum AITabRouting {
    /// Default AI Tab mode when the tab appears / first loads.
    /// Incomplete archive → 完善档案; otherwise → 陪伴.
    static func defaultMode(archiveComplete: Bool) -> AITabMode {
        archiveComplete ? .companion : .archive
    }

    /// Same gate as `RootRouting.onboardingStageIndicatesTraitsExtracted` /
    /// backend `_ARCHIVE_COMPLETE_STAGES`.
    static func isArchiveComplete(onboardingStage: String?) -> Bool {
        guard let onboardingStage else { return false }
        return RootRouting.onboardingStageIndicatesTraitsExtracted(onboardingStage)
    }
}

/// Pure, dependency-free routing logic.
///
/// E1: the server's `users.onboarding_stage` (plus whether a nickname exists) is the
/// single source of truth for the Intro and 引导 routing gates; local
/// UserDefaults is only a fast-paint cache. Keeping this logic free of `AppStore`
/// (and its networking dependencies) makes it directly unit-testable and ensures the
/// deterministic routing decision lives in exactly one place.
enum RootRouting {

    /// Map a server `users.onboarding_stage` value to the "onboarding complete"
    /// routing gate. The backend currently emits `init` / `traits_extracted` /
    /// `active` / `confirmed`; `completed` is kept as a defensive alias.
    static func onboardingStageIndicatesTraitsExtracted(_ stage: String) -> Bool {
        let normalized = stage.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return ["traits_extracted", "active", "completed", "confirmed"].contains(normalized)
    }

    /// Authoritative routing gates derived from the server profile.
    struct FlowGates: Equatable {
        let introCompleted: Bool
        let onboardingCompleted: Bool
        /// When true, the client-only "review pending" flag must be forced off
        /// (it can never be pending while onboarding itself is not complete).
        let forceReviewPendingOff: Bool
    }

    /// Reconcile the routing gates against the authoritative server profile.
    ///
    /// Returns gates that overwrite the local cache in BOTH directions, so a stale
    /// or corrupted local flag can never strand the user on the wrong screen. This
    /// covers cold start, history clear, re-login, and multi-device conflicts.
    static func reconcile(nickname: String?, onboardingStage: String) -> FlowGates {
        let trimmedNickname = (nickname ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let introDone = !trimmedNickname.isEmpty
        let onboardingDone = onboardingStageIndicatesTraitsExtracted(onboardingStage)
        return FlowGates(
            introCompleted: introDone,
            onboardingCompleted: onboardingDone,
            forceReviewPendingOff: !onboardingDone
        )
    }

    /// Derive the top-level route from the current flow gates.
    static func route(
        isBootstrapped: Bool,
        hasCompletedIntro: Bool,
        hasCompletedOnboarding: Bool,
        needsOnboardingReview: Bool
    ) -> RootRoute {
        if !isBootstrapped { return .loading }
        if !hasCompletedIntro { return .intro }
        if !hasCompletedOnboarding { return .onboarding }
        if needsOnboardingReview { return .onboardingReview }
        return .main
    }
}

/// When the「提升计划」chip appears. Same rules as `backend/app/services/plan_offer.py`.
/// A content extract only: it does not score, rank, or move match state.
enum PlanOffer {
    private static let growthCues = [
        "缺点", "短板", "不足", "弱点", "毛病", "不擅长", "不太会", "做不好", "控制不住",
        "想提升", "想改进", "想改变", "提升自己", "改变自己", "变得更好", "改掉", "克服",
        "不够自信", "不够主动", "不够体贴", "不够成熟", "不够稳定", "拖延", "自卑",
    ]
    private static let hopeSelfFollowers = ["能", "更", "可以", "以后", "慢慢", "学会"]
    private static let deficits = [
        "不太会", "不会表达", "不会沟通", "不会聊天", "不会倾听", "不会照顾",
        "总是打断", "爱打断", "不回消息", "回复太慢", "回复很慢", "很冷淡", "太冷淡",
        "敷衍", "情绪不稳", "脾气差", "脾气不好", "太黏", "黏人", "不够主动", "不主动",
        "拖延", "不靠谱", "不尊重", "控制欲", "不修边幅", "太自我", "不够体贴",
        "态度差", "态度不好", "不上进", "没有规划", "没规划", "没有边界", "说话冲", "说话太冲",
    ]
    private static let logistics = [
        "距离", "太远", "异地", "年龄", "有对象", "有伴侣", "已婚", "不想恋爱", "暂时不想",
        "父母", "家里", "时机", "外貌", "没感觉", "没有感觉", "价值观", "三观", "兴趣",
        "性格不符", "性格不合", "不合适", "类型",
    ]

    static func clip(_ text: String, limit: Int = 80) -> String {
        let compact = text.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
        if compact.count <= limit { return compact }
        return String(compact.prefix(limit - 1)) + "…"
    }

    static func extractOwnGrowthFocus(_ text: String) -> String? {
        let raw = text.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
        if raw.count < 4 { return nil }
        let clauses = split(raw, extra: "。！？!?；;\n")
        for clause in clauses.isEmpty ? [raw] : clauses {
            let compact = clause.replacingOccurrences(of: " ", with: "")
            if !hasSelf(compact) { continue }
            if isNegated(compact) { continue }
            if hopesForOther(compact) && !compact.contains("希望自己") { continue }
            if isOtherFlaw(compact) { continue }
            if !hasGrowthCue(compact) { continue }
            return clip(raw)
        }
        return nil
    }

    static func judgeRejection(_ reason: String) -> (suggest: Bool, focus: String) {
        let raw = reason.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
        if raw.count < 2 { return (false, "") }
        let clauses = split(raw, extra: "。！？!?；;，,\n")
        var hits: [String] = []
        for clause in clauses.isEmpty ? [raw] : clauses {
            if logistics.contains(where: { clause.contains($0) }) { continue }
            if deficits.contains(where: { clause.contains($0) }) { hits.append(clause) }
        }
        if hits.isEmpty { return (false, "") }
        return (true, clip(hits.joined(separator: "；")))
    }

    private static func split(_ raw: String, extra: String) -> [String] {
        let separators = CharacterSet(charactersIn: extra)
        return raw.components(separatedBy: separators).map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
    }

    private static func hasSelf(_ compact: String) -> Bool {
        if compact.contains("自己") { return true }
        var rest = compact[...]
        while let range = rest.range(of: "我") {
            let after = range.upperBound
            if after == rest.endIndex || !rest[after...].hasPrefix("们") { return true }
            rest = rest[after...]
        }
        return false
    }

    private static func isNegated(_ compact: String) -> Bool {
        for verb in ["提升", "改进", "改变"] {
            for prefix in ["不想", "不要", "不打算"] where compact.contains(prefix + verb) {
                return true
            }
        }
        for noun in ["缺点", "短板", "不足", "弱点", "毛病"] {
            if compact.contains("没有" + noun) || compact.contains("没有什么" + noun) { return true }
        }
        return false
    }

    private static func hopesForOther(_ compact: String) -> Bool {
        ["希望对方", "希望对象", "希望他", "希望她"].contains { compact.contains($0) }
    }

    private static func isOtherFlaw(_ compact: String) -> Bool {
        let mentionsOther = ["他的缺点", "她的缺点", "他缺点", "她缺点", "他的短板", "她的短板", "他的不足", "她的不足", "他的弱点", "她的弱点"]
            .contains { compact.contains($0) }
        if !mentionsOther { return false }
        if compact.contains("我想") || compact.contains("自己") { return false }
        let own = ["我的缺点", "我缺点", "我的短板", "我的不足", "我的弱点", "我的毛病", "我不擅长"]
        return !own.contains { compact.contains($0) }
    }

    private static func hasGrowthCue(_ compact: String) -> Bool {
        if growthCues.contains(where: { compact.contains($0) }) { return true }
        guard let range = compact.range(of: "希望自己") else { return false }
        let rest = compact[range.upperBound...]
        return hopeSelfFollowers.contains { rest.hasPrefix($0) }
    }
}

enum PlanOfferStore {
    static let storageKey = "hx_plan_offer_v1"

    struct Offer: Equatable {
        var source: String
        var focus: String
    }

    static var isVisible: Bool { current() != nil }

    static func current() -> Offer? {
        guard let data = UserDefaults.standard.dictionary(forKey: storageKey),
              let focus = data["focus"] as? String,
              !focus.isEmpty else { return nil }
        let source = (data["source"] as? String) == "match_feedback" ? "match_feedback" : "chat"
        return Offer(source: source, focus: focus)
    }

    @discardableResult
    static func remember(source: String, focus: String) -> Bool {
        let next = Offer(source: source, focus: focus)
        if current() == next { return false }
        UserDefaults.standard.set(["source": source, "focus": focus, "visible": true], forKey: storageKey)
        return true
    }

    @discardableResult
    static func noteUserText(_ text: String) -> Bool {
        guard let focus = PlanOffer.extractOwnGrowthFocus(text) else { return false }
        return remember(source: "chat", focus: focus)
    }

    @discardableResult
    static func noteRejectionReason(_ reason: String) -> Bool {
        let judged = PlanOffer.judgeRejection(reason)
        guard judged.suggest, !judged.focus.isEmpty else { return false }
        return remember(source: "match_feedback", focus: judged.focus)
    }
}
