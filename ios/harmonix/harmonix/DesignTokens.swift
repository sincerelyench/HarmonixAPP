import SwiftUI
import UIKit

// MARK: - Color Tokens

enum HXColor {
    private static func dynamic(
        light: UIColor,
        dark: UIColor
    ) -> Color {
        Color(
            uiColor: UIColor { traits in
                traits.userInterfaceStyle == .dark ? dark : light
            }
        )
    }

    static let pageBackground = dynamic(
        light: UIColor(red: 0.969, green: 0.953, blue: 0.937, alpha: 1),
        dark: UIColor(red: 0.09, green: 0.085, blue: 0.085, alpha: 1)
    )

    static let elevatedBackground = dynamic(
        light: UIColor(red: 0.984, green: 0.973, blue: 0.957, alpha: 1),
        dark: UIColor(red: 0.12, green: 0.115, blue: 0.113, alpha: 1)
    )

    static let cardBackground = dynamic(
        light: .white,
        dark: UIColor(red: 0.14, green: 0.14, blue: 0.16, alpha: 1)
    )

    static let cardBackgroundMuted = dynamic(
        light: UIColor(red: 0.949, green: 0.929, blue: 0.902, alpha: 1),
        dark: UIColor(red: 0.18, green: 0.175, blue: 0.17, alpha: 1)
    )

    static let cardStroke = dynamic(
        light: UIColor(white: 0.0, alpha: 0.06),
        dark: UIColor(white: 1.0, alpha: 0.10)
    )

    static let textPrimary = dynamic(
        light: UIColor(white: 0.0, alpha: 0.88),
        dark: UIColor(white: 1.0, alpha: 0.92)
    )

    static let textSecondary = dynamic(
        light: UIColor(white: 0.0, alpha: 0.58),
        dark: UIColor(white: 1.0, alpha: 0.68)
    )

    static let textTertiary = dynamic(
        light: UIColor(white: 0.0, alpha: 0.38),
        dark: UIColor(white: 1.0, alpha: 0.46)
    )

    static let inverseTextPrimary = dynamic(
        light: UIColor(white: 1.0, alpha: 1),
        dark: UIColor(white: 0.0, alpha: 0.90)
    )

    // Soft dusty rose — lightened to feel calm and welcoming (less abrupt/heavy).
    static let accent = Color(red: 0.74, green: 0.47, blue: 0.51)

    // Deeper rose for emphasis (still restrained, not dark wine-red).
    static let accentStrong = Color(red: 0.60, green: 0.35, blue: 0.40)

    // Lighter blush stop used for soft fades and highlights.
    static let accentGradientEnd = Color(red: 0.86, green: 0.66, blue: 0.69)

    // Champagne / soft gold secondary used for hairline metallic accents (premium touch).
    static let accentSecondary = Color(red: 0.722, green: 0.608, blue: 0.431)

    // Muted semantic colors for success / error feedback (toasts, banners).
    static let success = dynamic(
        light: UIColor(red: 0.24, green: 0.55, blue: 0.40, alpha: 1),
        dark: UIColor(red: 0.44, green: 0.75, blue: 0.58, alpha: 1)
    )
    static let danger = dynamic(
        light: UIColor(red: 0.74, green: 0.30, blue: 0.30, alpha: 1),
        dark: UIColor(red: 0.88, green: 0.48, blue: 0.48, alpha: 1)
    )

    // Restrained primary fill: a subtle single-hue rose darken (no loud diagonal flame).
    static let accentGradient = LinearGradient(
        colors: [accent, accentStrong],
        startPoint: .top,
        endPoint: .bottom
    )

    // The user's own chat bubble — a soft rose fill with ink text (used where not on the gradient).
    static let userBubbleFill = dynamic(
        light: UIColor(red: 0.95, green: 0.88, blue: 0.89, alpha: 1),
        dark: UIColor(red: 0.39, green: 0.28, blue: 0.31, alpha: 1)
    )
    static let userBubbleText = dynamic(
        light: UIColor(red: 0.36, green: 0.18, blue: 0.22, alpha: 1),
        dark: UIColor(white: 1.0, alpha: 0.95)
    )

    // User bubble gradient: lighter at top, normal at bottom (more inviting and less abrupt).
    static let userBubbleGradient = LinearGradient(
        colors: [
            dynamic(
                light: UIColor(red: 0.96, green: 0.89, blue: 0.90, alpha: 1),
                dark: UIColor(red: 0.44, green: 0.33, blue: 0.36, alpha: 1)
            ),
            dynamic(
                light: UIColor(red: 0.85, green: 0.66, blue: 0.70, alpha: 1),
                dark: UIColor(red: 0.35, green: 0.25, blue: 0.29, alpha: 1)
            ),
        ],
        startPoint: .top,
        endPoint: .bottom
    )

    // Assistant / other-party chat bubble — a warm oat gray for a calm, cohesive thread.
    static let assistantBubbleFill = dynamic(
        light: UIColor(red: 0.925, green: 0.906, blue: 0.882, alpha: 1),
        dark: UIColor(red: 0.21, green: 0.205, blue: 0.20, alpha: 1)
    )

    // Soft warm wash used behind hero headers (cream -> faint rose).
    static let heroGradient = LinearGradient(
        colors: [
            dynamic(
                light: UIColor(red: 0.969, green: 0.918, blue: 0.918, alpha: 1),
                dark: UIColor(red: 0.20, green: 0.14, blue: 0.15, alpha: 1)
            ),
            dynamic(
                light: UIColor(red: 0.984, green: 0.969, blue: 0.953, alpha: 1),
                dark: UIColor(red: 0.12, green: 0.115, blue: 0.113, alpha: 1)
            ),
        ],
        startPoint: .top,
        endPoint: .bottom
    )

    // Soft ambient shadow — a warm taupe, kept subtle (no glow).
    static let cardShadow = dynamic(
        light: UIColor(red: 0.40, green: 0.30, blue: 0.28, alpha: 0.12),
        dark: UIColor(white: 0.0, alpha: 0.55)
    )

    static let accentLight = dynamic(
        light: UIColor(red: 0.97, green: 0.91, blue: 0.92, alpha: 1),
        dark: UIColor(red: 0.34, green: 0.23, blue: 0.27, alpha: 1)
    )

    static let accentSoftFill = dynamic(
        light: UIColor(red: 0.74, green: 0.47, blue: 0.51, alpha: 0.10),
        dark: UIColor(red: 0.74, green: 0.47, blue: 0.51, alpha: 0.22)
    )

    // Surfaces formerly "glass" — now near-solid paper cards (de-glassed to drop the AI/dreamy feel).
    static let surfaceGlassPrimary = dynamic(
        light: UIColor(red: 1.0, green: 0.995, blue: 0.99, alpha: 0.97),
        dark: UIColor(red: 0.16, green: 0.16, blue: 0.18, alpha: 0.97)
    )

    static let surfaceGlassSecondary = dynamic(
        light: UIColor(red: 1.0, green: 0.99, blue: 0.985, alpha: 0.92),
        dark: UIColor(red: 0.18, green: 0.18, blue: 0.21, alpha: 0.92)
    )

    static let surfaceGlassTertiary = dynamic(
        light: UIColor(red: 1.0, green: 0.99, blue: 0.98, alpha: 0.74),
        dark: UIColor(red: 0.23, green: 0.23, blue: 0.26, alpha: 0.74)
    )

    // Hairline for paper surfaces — a subtle warm ink line, not a bright white rim.
    static let glassStroke = dynamic(
        light: UIColor(white: 0.0, alpha: 0.05),
        dark: UIColor(white: 1.0, alpha: 0.10)
    )

    static let statusRed = Color(red: 0.82, green: 0.30, blue: 0.36)
    static let statusGreen = Color(red: 0.18, green: 0.60, blue: 0.36)
    static let statusGray = dynamic(
        light: UIColor(red: 0.44, green: 0.46, blue: 0.50, alpha: 1),
        dark: UIColor(red: 0.63, green: 0.65, blue: 0.69, alpha: 1)
    )
    static let statusRedBg = statusRed.opacity(0.14)
    static let statusGreenBg = statusGreen.opacity(0.14)
    static let statusGrayBg = statusGray.opacity(0.14)
}

// MARK: - Corner Radius

enum HXRadius {
    static let card: CGFloat = 16
    static let cardLarge: CGFloat = 22  // Hero / photo cards
    static let capsule: CGFloat = 10
    static let button: CGFloat = 12
}

// MARK: - Spacing Scale

enum HXSpacing {
    static let xs: CGFloat = 4
    static let sm: CGFloat = 8
    static let md: CGFloat = 12
    static let lg: CGFloat = 16
    static let xl: CGFloat = 24
    static let xxl: CGFloat = 32
}

// MARK: - Elevation & Shadow Presets

struct HXElevationStyle {
    let color: Color
    let radius: CGFloat
    let x: CGFloat
    let y: CGFloat
}

enum HXElevation {
    static let flat = HXElevationStyle(color: .clear, radius: 0, x: 0, y: 0)
    static let raised = HXElevationStyle(color: HXColor.cardShadow, radius: 8, x: 0, y: 4)
    static let floating = HXElevationStyle(color: HXColor.cardShadow, radius: 14, x: 0, y: 8)
}

// MARK: - Card Modifier

struct HXCard: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                HXColor.cardBackground,
                in: RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
                    .stroke(HXColor.cardStroke, lineWidth: 1)
            )
    }
}

extension View {
    func hxCard() -> some View {
        modifier(HXCard())
    }
}

// MARK: - Primary Button Style

struct HXPrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, 18)
            .padding(.vertical, 13)
            .frame(maxWidth: .infinity)
            .background {
                RoundedRectangle(cornerRadius: HXRadius.button, style: .continuous)
                    .fill(HXColor.accentGradient)
                    .opacity(isEnabled ? 1 : 0.45)
            }
            .shadow(
                color: HXColor.cardShadow.opacity(isEnabled ? 1 : 0),
                radius: 7, x: 0, y: 4
            )
            .scaleEffect(configuration.isPressed ? 0.97 : 1.0)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

struct HXPrimaryButtonStyleCompact: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .background {
                RoundedRectangle(cornerRadius: HXRadius.button, style: .continuous)
                    .fill(HXColor.accentGradient)
                    .opacity(isEnabled ? 1 : 0.45)
            }
            .scaleEffect(configuration.isPressed ? 0.97 : 1.0)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

// MARK: - Secondary Button Style

struct HXSecondaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.medium))
            .foregroundStyle(HXColor.textPrimary)
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .background(
                HXColor.accentSoftFill,
                in: RoundedRectangle(cornerRadius: HXRadius.button, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: HXRadius.button, style: .continuous)
                    .stroke(HXColor.accent.opacity(0.25), lineWidth: 1)
            )
            .scaleEffect(configuration.isPressed ? 0.97 : 1.0)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

// MARK: - Tag / Badge Style

extension View {
    func hxStatusBadge(color: Color) -> some View {
        self
            .font(.caption.weight(.semibold))
            .foregroundStyle(color)
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(color.opacity(0.12), in: Capsule())
    }

    func hxTraitTag() -> some View {
        self
            .font(.caption.weight(.semibold))
            .foregroundStyle(HXColor.textPrimary.opacity(0.72))
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(HXColor.accentSoftFill, in: Capsule())
    }
}

// MARK: - Score Ring

extension View {
    func hxScoreBadge(_ score: Double) -> some View {
        let pct = max(0, min(score, 1)) * 100
        let color: Color = pct >= 85 ? HXColor.statusGreen : (pct >= 70 ? HXColor.accent : HXColor.statusGray)
        return Text(String(format: "%.0f%%", pct))
            .font(.footnote.weight(.bold).monospacedDigit())
            .foregroundStyle(color)
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(color.opacity(0.10), in: Capsule())
    }
}

// MARK: - Elevated Card Modifier

/// Card with soft ambient shadow + hairline stroke for added depth.
struct HXElevatedCard: ViewModifier {
    var padding: CGFloat = 16

    func body(content: Content) -> some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                HXColor.cardBackground,
                in: RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
                    .stroke(HXColor.cardStroke, lineWidth: 1)
            )
    }
}

extension View {
    func hxElevatedCard(padding: CGFloat = 16) -> some View {
        modifier(HXElevatedCard(padding: padding))
    }
}

// MARK: - Typography Scale

extension Text {
    /// Display / hero title — large editorial serif (sincere, considered, not cute/rounded).
    func hxDisplay() -> some View {
        self
            .font(.system(size: 34, weight: .semibold, design: .serif))
            .foregroundStyle(HXColor.textPrimary)
            .lineSpacing(4)
    }

    /// Editorial headline — expressive serif for screen / card heroes.
    func hxHeadline() -> some View {
        self
            .font(.system(size: 24, weight: .medium, design: .serif))
            .foregroundStyle(HXColor.textPrimary)
            .lineSpacing(3)
    }

    /// Large screen / hero title.
    func hxTitle() -> some View {
        self
            .font(.system(size: 28, weight: .semibold, design: .serif))
            .foregroundStyle(HXColor.textPrimary)
            .lineSpacing(3)
    }

    /// Section heading inside a card — clean default sans for legible structure.
    func hxSectionTitle() -> some View {
        self
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(HXColor.textPrimary)
            .lineSpacing(2)
    }

    /// Standard body copy — optimized for Chinese text with increased line spacing.
    func hxBody() -> some View {
        self
            .font(.subheadline)
            .foregroundStyle(HXColor.textSecondary)
            .lineSpacing(4)  // Increased for better Chinese readability
    }

    /// Small supporting caption.
    func hxCaption() -> some View {
        self
            .font(.caption)
            .foregroundStyle(HXColor.textTertiary)
            .lineSpacing(2)
    }
}

// MARK: - Section Header

/// Title + optional subtitle + optional trailing accessory, used to head a card section.
struct HXSectionHeader<Trailing: View>: View {
    let title: String
    var subtitle: String?
    var systemImage: String?
    @ViewBuilder var trailing: () -> Trailing

    init(
        _ title: String,
        subtitle: String? = nil,
        systemImage: String? = nil,
        @ViewBuilder trailing: @escaping () -> Trailing = { EmptyView() }
    ) {
        self.title = title
        self.subtitle = subtitle
        self.systemImage = systemImage
        self.trailing = trailing
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(HXColor.accent)
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(title).hxSectionTitle()
                if let subtitle {
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                }
            }
            Spacer(minLength: 8)
            trailing()
        }
    }
}

// MARK: - Avatar

/// Circular avatar with async image loading and a gradient initials fallback.
struct HXAvatar: View {
    let urlString: String?
    let name: String?
    var size: CGFloat = 64

    private var initials: String {
        let trimmed = (name ?? "").trimmingCharacters(in: .whitespaces)
        guard let first = trimmed.first else { return "合" }
        return String(first)
    }

    private var sanitizedURL: URL? {
        guard let urlString,
              !urlString.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        else { return nil }

        let lower = urlString.lowercased()
        let suspiciousFragments = ["atlas", "texture", "uv", "spritesheet", "sprite-sheet"]
        if suspiciousFragments.contains(where: { lower.contains($0) }) {
            return nil
        }
        return URL(string: urlString)
    }

    var body: some View {
        Group {
            if let url = sanitizedURL {
                AsyncImage(url: url) { phase in
                    switch phase {
                    case .success(let image):
                        image.resizable().scaledToFill()
                    case .failure:
                        fallback
                    case .empty:
                        ZStack {
                            fallback
                            ProgressView().tint(.white)
                        }
                    @unknown default:
                        fallback
                    }
                }
            } else {
                fallback
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .overlay(
            Circle().stroke(.white.opacity(0.65), lineWidth: 2)
        )
        .shadow(color: HXColor.cardShadow, radius: 8, x: 0, y: 4)
    }

    private var fallback: some View {
        ZStack {
            HXColor.accentGradient
            Text(initials)
                .font(.system(size: size * 0.42, weight: .bold, design: .rounded))
                .foregroundStyle(.white)
        }
    }
}

// MARK: - Empty State

/// Polished, on-brand empty state. Optional action button.
struct HXEmptyState: View {
    let systemImage: String
    let title: String
    var message: String?
    var actionTitle: String?
    var action: (() -> Void)?

    var body: some View {
        VStack(spacing: 14) {
            ZStack {
                Circle()
                    .fill(HXColor.accentSoftFill)
                    .frame(width: 72, height: 72)
                Image(systemName: systemImage)
                    .font(.system(size: 28, weight: .medium))
                    .foregroundStyle(HXColor.accent)
            }
            VStack(spacing: 6) {
                Text(title)
                    .font(.headline)
                    .foregroundStyle(HXColor.textPrimary)
                if let message {
                    Text(message)
                        .font(.subheadline)
                        .foregroundStyle(HXColor.textSecondary)
                        .multilineTextAlignment(.center)
                        .lineSpacing(2)
                }
            }
            if let actionTitle, let action {
                Button(action: action) {
                    Text(actionTitle)
                }
                .buttonStyle(HXSecondaryButtonStyle())
                .fixedSize()
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 24)
        .padding(.vertical, 28)
    }
}

// MARK: - Metric Tile

/// Compact stat tile: caption title, large value, supporting note.
struct HXMetricTile: View {
    let title: String
    let value: String
    var note: String?
    var systemImage: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                if let systemImage {
                    Image(systemName: systemImage)
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(HXColor.accent)
                }
                Text(title)
                    .font(.caption)
                    .foregroundStyle(HXColor.textTertiary)
            }
            Text(value)
                .font(.system(size: 26, weight: .bold, design: .rounded))
                .foregroundStyle(HXColor.textPrimary)
            if let note {
                Text(note)
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
                    .lineLimit(2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .hxElevatedCard()
    }
}

// MARK: - Chip

/// Selectable / static pill chip.
struct HXChip: View {
    let text: String
    var isSelected: Bool = false
    var action: (() -> Void)?

    var body: some View {
        let label = Text(text)
            .font(.caption.weight(.semibold))
            .foregroundStyle(isSelected ? .white : HXColor.textPrimary.opacity(0.78))
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background {
                if isSelected {
                    Capsule().fill(HXColor.accentGradient)
                } else {
                    Capsule().fill(HXColor.accentSoftFill)
                }
            }
            .overlay(
                Capsule().stroke(
                    isSelected ? Color.clear : HXColor.accent.opacity(0.18),
                    lineWidth: 1
                )
            )

        if let action {
            Button(action: action) { label }
                .buttonStyle(.plain)
        } else {
            label
        }
    }
}

// MARK: - Screen Header

/// Large, editorial screen header with title, optional subtitle, and trailing accessory.
/// Primary heading for screens; establishes visual hierarchy per Hinge-style editorial design.
struct HXScreenHeader<Trailing: View>: View {
    let title: String
    var subtitle: String?
    @ViewBuilder var trailing: () -> Trailing

    init(
        _ title: String,
        subtitle: String? = nil,
        @ViewBuilder trailing: @escaping () -> Trailing = { EmptyView() }
    ) {
        self.title = title
        self.subtitle = subtitle
        self.trailing = trailing
    }

    var body: some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm) {
            HStack(alignment: .top, spacing: HXSpacing.lg) {
                VStack(alignment: .leading, spacing: HXSpacing.xs) {
                    Text(title)
                        .hxDisplay()
                    if let subtitle {
                        Text(subtitle)
                            .font(.subheadline)
                            .foregroundStyle(HXColor.textSecondary)
                    }
                }
                Spacer(minLength: HXSpacing.lg)
                trailing()
            }
        }
        .padding(.horizontal, HXSpacing.lg)
        .padding(.vertical, HXSpacing.lg)
    }
}

// MARK: - Content Card

/// Photo-forward editorial card: image, title, subtitle, optional badge + action.
/// Primary pattern for candidate profiles, sessions, etc. (Hinge-style content cards).
struct HXContentCard: View {
    let imageURL: String?
    let imageName: String?  // SF Symbol fallback
    let title: String
    var subtitle: String?
    var badge: String?
    var badgeColor: Color = HXColor.accent
    var action: (() -> Void)?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Image is optional — only render the media block when there's something to show,
            // so the card degrades to a clean text card (restrained, not forced photo-forward).
            if hasImage {
                ZStack(alignment: .topTrailing) {
                    imageContent
                    if let badge {
                        badgeView(badge)
                            .padding(HXSpacing.lg)
                    }
                }
                .frame(height: 160)
                .clipped()
            }

            VStack(alignment: .leading, spacing: HXSpacing.sm) {
                if let badge, !hasImage {
                    badgeView(badge)
                }

                Text(title)
                    .hxSectionTitle()
                    .lineLimit(2)

                if let subtitle {
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(HXColor.textSecondary)
                        .lineLimit(2)
                }

                if let action {
                    Button(action: action) {
                        Text("查看").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(HXSecondaryButtonStyle())
                    .padding(.top, HXSpacing.xs)
                }
            }
            .padding(HXSpacing.lg)
        }
        .background(
            HXColor.cardBackground,
            in: RoundedRectangle(cornerRadius: HXRadius.cardLarge, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: HXRadius.cardLarge, style: .continuous)
                .stroke(HXColor.cardStroke, lineWidth: 1)
        )
    }

    private var hasImage: Bool {
        (imageURL.map { !$0.isEmpty } ?? false) || imageName != nil
    }

    @ViewBuilder
    private var imageContent: some View {
        if let imageURL, let url = URL(string: imageURL), !imageURL.isEmpty {
            AsyncImage(url: url) { phase in
                switch phase {
                case .success(let image):
                    image.resizable().scaledToFill()
                case .failure, .empty:
                    fallbackImage
                @unknown default:
                    fallbackImage
                }
            }
        } else if let imageName {
            // SF Symbols must not be stretched to fill — center at a fixed size on a tinted field.
            ZStack {
                HXColor.accentSoftFill
                Image(systemName: imageName)
                    .font(.system(size: 40, weight: .light))
                    .foregroundStyle(HXColor.accent)
            }
        } else {
            fallbackImage
        }
    }

    private func badgeView(_ badge: String) -> some View {
        Text(badge)
            .font(.caption.weight(.semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, HXSpacing.md)
            .padding(.vertical, HXSpacing.xs)
            .background(badgeColor, in: Capsule())
    }

    private var fallbackImage: some View {
        ZStack {
            HXColor.accentSoftFill
            Image(systemName: "photo")
                .font(.system(size: 28, weight: .light))
                .foregroundStyle(HXColor.accent)
        }
    }
}

// MARK: - Segmented Control (Refined)

/// Refined segmented/tab control with on-brand styling and smooth animation.
struct HXSegmented<T: Hashable>: View {
    @Binding var selection: T
    let options: [(label: String, value: T)]

    var body: some View {
        HStack(spacing: HXSpacing.xs) {
            ForEach(options, id: \.value) { option in
                VStack {
                    Button(action: { withAnimation(.easeInOut(duration: 0.2)) { selection = option.value } }) {
                        Text(option.label)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(selection == option.value ? .white : HXColor.textSecondary)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, HXSpacing.md)
                    }
                    .background {
                        if selection == option.value {
                            Capsule().fill(HXColor.accentGradient)
                        } else {
                            Capsule().fill(HXColor.cardBackgroundMuted)
                        }
                    }
                }
            }
        }
        .padding(HXSpacing.sm)
        .background(HXColor.cardBackgroundMuted, in: Capsule())
    }
}

// MARK: - List Row

/// Consistent list row for table-like layouts: leading icon/avatar, title/subtitle, trailing accessory.
/// Used in history, preference lists, archives, etc.
struct HXListRow<Leading: View, Trailing: View>: View {
    @ViewBuilder var leading: () -> Leading
    let title: String
    var subtitle: String?
    @ViewBuilder var trailing: () -> Trailing
    var action: (() -> Void)?

    var body: some View {
        let content = HStack(alignment: .center, spacing: HXSpacing.lg) {
            leading()
                .frame(width: 44, height: 44)
                .clipped()

            VStack(alignment: .leading, spacing: HXSpacing.xs) {
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HXColor.textPrimary)
                    .lineLimit(1)

                if let subtitle {
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(HXColor.textTertiary)
                        .lineLimit(1)
                }
            }

            Spacer(minLength: HXSpacing.md)

            trailing()
        }
        .padding(HXSpacing.lg)
        .background(HXColor.cardBackground)
        .cornerRadius(HXRadius.card)

        if let action {
            Button(action: action) { content }
                .buttonStyle(.plain)
        } else {
            content
        }
    }
}

// MARK: - Chat-first shared language (nav bar + bubble)

/// Slim serif masthead with an optional hairline progress bar — replaces heavy header cards
/// on the chat-first screens (onboarding / unified chat).
struct HXChatNavBar<Trailing: View>: View {
    private let title: String
    private let progress: Double?
    private let progressLabel: String?
    @ViewBuilder private let trailing: () -> Trailing

    init(
        _ title: String,
        progress: Double? = nil,
        progressLabel: String? = nil,
        @ViewBuilder trailing: @escaping () -> Trailing
    ) {
        self.title = title
        self.progress = progress
        self.progressLabel = progressLabel
        self.trailing = trailing
    }

    var body: some View {
        VStack(spacing: HXSpacing.sm) {
            HStack(alignment: .center, spacing: HXSpacing.md) {
                Text(title)
                    .font(.system(size: 23, weight: .medium, design: .serif))
                    .foregroundStyle(HXColor.textPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)

                Spacer(minLength: HXSpacing.sm)

                trailing()
            }

            if let progress {
                HStack(spacing: HXSpacing.sm) {
                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            Capsule()
                                .fill(HXColor.cardStroke)
                                .frame(height: 3)
                            Capsule()
                                .fill(HXColor.accentGradient)
                                .frame(
                                    width: max(0, min(1, progress)) * geo.size.width,
                                    height: 3
                                )
                        }
                    }
                    .frame(height: 3)

                    if let progressLabel {
                        Text(progressLabel)
                            .font(.caption2.weight(.semibold).monospacedDigit())
                            .foregroundStyle(HXColor.textTertiary)
                            .fixedSize()
                    }
                }
            }
        }
        .padding(.horizontal, HXSpacing.lg)
        .padding(.top, HXSpacing.sm)
        .padding(.bottom, HXSpacing.sm)
    }
}

/// Messenger/iMessage-style chat bubble: flat fill with a small tail corner toward the speaker.
/// User = soft top-fade rose gradient; assistant = neutral gray.
/// Caller is responsible for text foreground color.
struct HXChatBubble: ViewModifier {
    let isUser: Bool

    func body(content: Content) -> some View {
        let shape = UnevenRoundedRectangle(
            topLeadingRadius: 20,
            bottomLeadingRadius: isUser ? 20 : 6,
            bottomTrailingRadius: isUser ? 6 : 20,
            topTrailingRadius: 20,
            style: .continuous
        )
        return content
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background {
                if isUser {
                    shape.fill(HXColor.userBubbleGradient)
                } else {
                    shape.fill(HXColor.assistantBubbleFill)
                }
            }
    }
}

extension View {
    func hxChatBubble(isUser: Bool) -> some View {
        modifier(HXChatBubble(isUser: isUser))
    }
}

// MARK: - Toast (transient success / error feedback)

enum HXToastStyle: Equatable {
    case success
    case error
    case info

    var tint: Color {
        switch self {
        case .success: return HXColor.success
        case .error: return HXColor.danger
        case .info: return HXColor.accent
        }
    }

    var systemImage: String {
        switch self {
        case .success: return "checkmark.circle.fill"
        case .error: return "exclamationmark.triangle.fill"
        case .info: return "info.circle.fill"
        }
    }
}

/// A lightweight transient toast payload. Set a new value to show; it auto-dismisses.
struct HXToastData: Equatable, Identifiable {
    let id = UUID()
    var message: String
    var style: HXToastStyle

    static func == (lhs: HXToastData, rhs: HXToastData) -> Bool {
        lhs.id == rhs.id
    }
}

private struct HXToastModifier: ViewModifier {
    @Binding var toast: HXToastData?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .overlay(alignment: .top) {
                if let toast {
                    banner(toast)
                        .padding(.horizontal, HXSpacing.lg)
                        .padding(.top, HXSpacing.sm)
                        .transition(
                            reduceMotion
                                ? .opacity
                                : .move(edge: .top).combined(with: .opacity)
                        )
                        .id(toast.id)
                        .task(id: toast.id) {
                            try? await Task.sleep(nanoseconds: 2_600_000_000)
                            withAnimation(.easeInOut(duration: 0.25)) {
                                self.toast = nil
                            }
                        }
                }
            }
            .animation(.spring(response: 0.4, dampingFraction: 0.85), value: toast)
    }

    private func banner(_ toast: HXToastData) -> some View {
        HStack(spacing: HXSpacing.sm) {
            Image(systemName: toast.style.systemImage)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(toast.style.tint)
            Text(toast.message)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(HXColor.textPrimary)
                .lineLimit(2)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, HXSpacing.lg)
        .padding(.vertical, HXSpacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: HXRadius.card, style: .continuous)
                .stroke(toast.style.tint.opacity(0.35), lineWidth: 1)
        )
        .shadow(color: HXColor.cardShadow, radius: 12, x: 0, y: 6)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(toast.message)
    }
}

extension View {
    /// Presents a transient, auto-dismissing toast anchored to the top of this view.
    func hxToast(_ toast: Binding<HXToastData?>) -> some View {
        modifier(HXToastModifier(toast: toast))
    }
}

// MARK: - Inline Retry (recoverable load failure)

/// Compact inline failure card with a retry button. Use in place of silent failures
/// or alert-only error handling on content that can be reloaded.
struct HXInlineRetry: View {
    var title: String = "加载失败"
    let message: String
    var retryTitle: String = "重试"
    let onRetry: () -> Void

    var body: some View {
        VStack(spacing: HXSpacing.md) {
            Image(systemName: "wifi.exclamationmark")
                .font(.system(size: 26, weight: .medium))
                .foregroundStyle(HXColor.textTertiary)
            VStack(spacing: HXSpacing.xs) {
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HXColor.textPrimary)
                Text(message)
                    .font(.caption)
                    .foregroundStyle(HXColor.textSecondary)
                    .multilineTextAlignment(.center)
                    .lineSpacing(2)
            }
            Button(action: onRetry) {
                Text(retryTitle)
            }
            .buttonStyle(HXSecondaryButtonStyle())
            .fixedSize()
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, HXSpacing.lg)
        .padding(.vertical, HXSpacing.xl)
    }
}

