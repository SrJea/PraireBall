import SwiftUI

/// Estilo común de los menús: apariencia oscura de macOS (grises del sistema y azul de acento).
enum Theme {
    static let bg = Color(red: 0.118, green: 0.118, blue: 0.118)
    static let panel = Color.white.opacity(0.05)
    static let panel2 = Color(red: 0.388, green: 0.388, blue: 0.4)
    static let ink = Color.white.opacity(0.85)
    static let muted = Color.white.opacity(0.55)
    static let accent = Color(red: 0.039, green: 0.518, blue: 1)
    static let accent2 = Color(red: 0.188, green: 0.82, blue: 0.345)
    static let danger = Color(red: 1, green: 0.271, blue: 0.227)
    static let separator = Color.white.opacity(0.1)
    /// Fondo opaco de hojas y alertas.
    static let sheet = Color(red: 0.2, green: 0.2, blue: 0.21)

    static func tier(_ t: Tier) -> Color {
        switch t {
        case .challenger: return Color(red: 0.45, green: 0.62, blue: 0.75)
        case .open: return accent2
        case .major: return Color(red: 0.62, green: 0.45, blue: 0.85)
        case .world: return accent
        case .finals: return Color(red: 0.9, green: 0.45, blue: 0.3)
        }
    }

    static func reached(_ r: Reached?) -> Color {
        switch r {
        case .W: return accent
        case .F, .SF: return accent2
        case .RET, .Q, .none: return muted
        default: return ink
        }
    }
}

/// Fondo de las pantallas de menú (fondo de ventana del sistema).
struct ScreenBackground: View {
    var body: some View {
        Theme.bg.ignoresSafeArea()
    }
}

/// Grupo de contenido como los de Ajustes del Sistema.
struct Glass: ViewModifier {
    var highlight = false
    var padding: CGFloat = 14
    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background(
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .fill(highlight ? Theme.accent.opacity(0.18) : Theme.panel)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .strokeBorder(highlight ? Theme.accent : Theme.separator, lineWidth: highlight ? 1 : 0.5)
            )
    }
}

extension View {
    func glass(highlight: Bool = false, padding: CGFloat = 14) -> some View { modifier(Glass(highlight: highlight, padding: padding)) }
}

/// Botón por defecto (azul), como NSButton con keyEquivalent de retorno.
struct PrimaryButton: ButtonStyle {
    var big = false
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(big ? .body.weight(.semibold) : .subheadline.weight(.medium))
            .foregroundStyle(.white)
            .padding(.horizontal, big ? 24 : 16).padding(.vertical, big ? 9 : 6)
            .background(
                RoundedRectangle(cornerRadius: big ? 8 : 7, style: .continuous)
                    .fill(LinearGradient(colors: [Color(red: 0.18, green: 0.58, blue: 1), Color(red: 0.04, green: 0.49, blue: 0.96)], startPoint: .top, endPoint: .bottom))
            )
            .overlay(RoundedRectangle(cornerRadius: big ? 8 : 7, style: .continuous).strokeBorder(Color.black.opacity(0.35), lineWidth: 0.5))
            .shadow(color: .black.opacity(0.3), radius: 1, y: 1)
            .brightness(configuration.isPressed ? 0.08 : 0)
            .opacity(enabled ? 1 : 0.4)
    }
}

/// Botón normal (gris).
struct SecondaryButton: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.medium))
            .foregroundStyle(Theme.ink)
            .padding(.horizontal, 14).padding(.vertical, 6)
            .background(RoundedRectangle(cornerRadius: 7, style: .continuous).fill(Color.white.opacity(configuration.isPressed ? 0.2 : 0.13)))
            .overlay(RoundedRectangle(cornerRadius: 7, style: .continuous).strokeBorder(Color.black.opacity(0.45), lineWidth: 0.5))
            .shadow(color: .black.opacity(0.25), radius: 0.5, y: 0.5)
            .opacity(enabled ? 1 : 0.4)
    }
}

/// Cabecera de subpantalla: volver, título y acción.
struct SubHeader<Trailing: View>: View {
    var title: String
    var onBack: () -> Void
    @ViewBuilder var trailing: () -> Trailing
    var body: some View {
        HStack(spacing: 12) {
            Button(action: onBack) {
                Image(systemName: "chevron.left").font(.subheadline.weight(.semibold))
                    .frame(width: 30, height: 26)
                    .background(RoundedRectangle(cornerRadius: 6, style: .continuous).fill(Color.white.opacity(0.13)))
            }
            .buttonStyle(.plain)
            .foregroundStyle(Theme.ink)
            Text(title).font(.headline).foregroundStyle(Theme.ink)
            Spacer()
            trailing()
        }
    }
}

/// Control segmentado como NSSegmentedControl.
struct Seg<T: Hashable>: View {
    var options: [(T, String)]
    @Binding var value: T
    var body: some View {
        HStack(spacing: 2) {
            ForEach(options.indices, id: \.self) { i in
                let v = options[i].0
                Button { value = v } label: {
                    Text(options[i].1).font(.caption.weight(value == v ? .semibold : .regular))
                        .padding(.horizontal, 10).padding(.vertical, 5)
                        .frame(maxWidth: .infinity)
                        .background(
                            RoundedRectangle(cornerRadius: 6, style: .continuous)
                                .fill(value == v ? Theme.panel2 : .clear)
                                .shadow(color: .black.opacity(value == v ? 0.3 : 0), radius: 1.5, y: 1)
                        )
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .foregroundStyle(value == v ? Color.white : Theme.ink)
            }
        }
        .padding(2)
        .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(Color.white.opacity(0.07)))
        .animation(.easeOut(duration: 0.15), value: value)
    }
}

struct AvatarView: View {
    var id: String
    var size: CGFloat = 52
    var body: some View {
        Group {
            if let img = Avatars.image(id) {
                Image(uiImage: img).resizable().scaledToFill()
            } else {
                Theme.panel2
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .overlay(Circle().stroke(Theme.accent, lineWidth: 2))
    }
}

struct TierBadge: View {
    var tier: Tier
    var body: some View {
        Text(tier.name.uppercased())
            .font(.system(size: 9, weight: .semibold))
            .padding(.horizontal, 7).padding(.vertical, 3)
            .background(Capsule().fill(Theme.tier(tier).opacity(0.22)))
            .overlay(Capsule().stroke(Theme.tier(tier).opacity(0.7)))
            .foregroundStyle(Theme.tier(tier))
    }
}

extension GameMode {
    var shortTitle: String {
        switch self {
        case .snooker15: return "Snooker 15 rojas"
        case .snooker6: return "Snooker 6 rojas"
        case .eightBall: return "Bola 8"
        case .nineBall: return "Bola 9"
        case .heyball: return "Heyball"
        case .points8: return "8 a puntos"
        case .sinuca: return "Sinuca"
        case .sinuquinha: return "Sinuquinha"
        case .bolinho: return "Bolinho"
        case .pyramid: return "Pirámide"
        }
    }
}
