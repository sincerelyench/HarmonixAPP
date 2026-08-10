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
/// single source of truth for the Intro and Onboarding routing gates; local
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
