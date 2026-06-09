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
        light: UIColor(red: 0.97, green: 0.96, blue: 0.94, alpha: 1),
        dark: UIColor(red: 0.08, green: 0.08, blue: 0.09, alpha: 1)
    )

    static let elevatedBackground = dynamic(
        light: UIColor(red: 0.99, green: 0.98, blue: 0.97, alpha: 1),
        dark: UIColor(red: 0.11, green: 0.11, blue: 0.12, alpha: 1)
    )

    static let cardBackground = dynamic(
        light: .white,
        dark: UIColor(red: 0.14, green: 0.14, blue: 0.16, alpha: 1)
    )

    static let cardBackgroundMuted = dynamic(
        light: UIColor(red: 0.99, green: 0.97, blue: 0.96, alpha: 1),
        dark: UIColor(red: 0.18, green: 0.18, blue: 0.20, alpha: 1)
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

    static let accent = Color(red: 0.85, green: 0.39, blue: 0.34)

    // Deeper, more saturated coral for emphasis (headings, key CTAs).
    static let accentStrong = Color(red: 0.78, green: 0.29, blue: 0.27)

    // Warm coral -> rose gradient end stop for filled surfaces / CTAs.
    static let accentGradientEnd = Color(red: 0.91, green: 0.47, blue: 0.50)

    // Primary brand gradient (top-leading coral -> bottom-trailing rose).
    static let accentGradient = LinearGradient(
        colors: [accentStrong, accentGradientEnd],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    // Soft warm wash used behind hero headers (cream -> faint coral).
    static let heroGradient = LinearGradient(
        colors: [
            dynamic(
                light: UIColor(red: 0.99, green: 0.93, blue: 0.90, alpha: 1),
                dark: UIColor(red: 0.20, green: 0.13, blue: 0.13, alpha: 1)
            ),
            dynamic(
                light: UIColor(red: 0.99, green: 0.97, blue: 0.95, alpha: 1),
                dark: UIColor(red: 0.12, green: 0.12, blue: 0.14, alpha: 1)
            ),
        ],
        startPoint: .top,
        endPoint: .bottom
    )

    // Soft ambient shadow tuned per appearance (kept subtle in dark mode).
    static let cardShadow = dynamic(
        light: UIColor(red: 0.55, green: 0.34, blue: 0.30, alpha: 0.16),
        dark: UIColor(white: 0.0, alpha: 0.55)
    )

    static let accentLight = dynamic(
        light: UIColor(red: 0.99, green: 0.90, blue: 0.87, alpha: 1),
        dark: UIColor(red: 0.33, green: 0.17, blue: 0.16, alpha: 1)
    )

    static let accentSoftFill = dynamic(
        light: UIColor(red: 0.85, green: 0.39, blue: 0.34, alpha: 0.08),
        dark: UIColor(red: 0.85, green: 0.39, blue: 0.34, alpha: 0.18)
    )

    static let surfaceGlassPrimary = dynamic(
        light: UIColor(white: 1.0, alpha: 0.84),
        dark: UIColor(red: 0.16, green: 0.16, blue: 0.18, alpha: 0.84)
    )

    static let surfaceGlassSecondary = dynamic(
        light: UIColor(white: 1.0, alpha: 0.62),
        dark: UIColor(red: 0.18, green: 0.18, blue: 0.21, alpha: 0.74)
    )

    static let surfaceGlassTertiary = dynamic(
        light: UIColor(white: 1.0, alpha: 0.34),
        dark: UIColor(red: 0.23, green: 0.23, blue: 0.26, alpha: 0.58)
    )

    static let glassStroke = dynamic(
        light: UIColor(white: 1.0, alpha: 0.78),
        dark: UIColor(white: 1.0, alpha: 0.12)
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
    static let capsule: CGFloat = 10
    static let button: CGFloat = 12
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
                color: HXColor.accent.opacity(isEnabled ? 0.32 : 0),
                radius: 10, x: 0, y: 5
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
            .shadow(color: HXColor.cardShadow, radius: 14, x: 0, y: 8)
    }
}

extension View {
    func hxElevatedCard(padding: CGFloat = 16) -> some View {
        modifier(HXElevatedCard(padding: padding))
    }
}

// MARK: - Typography Scale

extension Text {
    /// Large screen / hero title.
    func hxTitle() -> some View {
        self
            .font(.system(size: 28, weight: .bold, design: .rounded))
            .foregroundStyle(HXColor.textPrimary)
    }

    /// Section heading inside a card.
    func hxSectionTitle() -> some View {
        self
            .font(.system(size: 17, weight: .semibold, design: .rounded))
            .foregroundStyle(HXColor.textPrimary)
    }

    /// Standard body copy.
    func hxBody() -> some View {
        self
            .font(.subheadline)
            .foregroundStyle(HXColor.textSecondary)
            .lineSpacing(3)
    }

    /// Small supporting caption.
    func hxCaption() -> some View {
        self
            .font(.caption)
            .foregroundStyle(HXColor.textTertiary)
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

    var body: some View {
        Group {
            if let urlString, let url = URL(string: urlString), !urlString.isEmpty {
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

