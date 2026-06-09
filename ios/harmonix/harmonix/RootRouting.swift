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
