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
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity)
            .background(
                isEnabled ? HXColor.accent : HXColor.accent.opacity(0.5),
                in: RoundedRectangle(cornerRadius: HXRadius.button, style: .continuous)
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
            .background(
                isEnabled ? HXColor.accent : HXColor.accent.opacity(0.5),
                in: RoundedRectangle(cornerRadius: HXRadius.button, style: .continuous)
            )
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
