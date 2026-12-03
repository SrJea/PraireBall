import SwiftUI

/// Estilo común de los menús (mismos colores que la web).
enum Theme {
    static let bg = Color(red: 0.043, green: 0.094, blue: 0.071)
    static let panel = Color(red: 0.078, green: 0.149, blue: 0.114)
    static let panel2 = Color(red: 0.11, green: 0.2, blue: 0.157)
    static let ink = Color(red: 0.918, green: 0.953, blue: 0.925)
    static let muted = Color(red: 0.616, green: 0.71, blue: 0.651)
    static let accent = Color(red: 0.949, green: 0.757, blue: 0.306)
    static let accent2 = Color(red: 0.247, green: 0.698, blue: 0.498)
    static let danger = Color(red: 0.89, green: 0.365, blue: 0.365)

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

/// Fondo de las pantallas de menú.
struct ScreenBackground: View {
    var body: some View {
        ZStack {
            Theme.bg
            RadialGradient(colors: [Color(red: 0.12, green: 0.25, blue: 0.18), .clear], center: .top, startRadius: 0, endRadius: 520)
            RadialGradient(colors: [Theme.accent.opacity(0.07), .clear], center: .bottomTrailing, startRadius: 0, endRadius: 420)
        }
        .ignoresSafeArea()
    }
}

/// Tarjeta de cristal.
struct Glass: ViewModifier {
    var highlight = false
    var padding: CGFloat = 14
    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(LinearGradient(colors: [Theme.panel2.opacity(0.92), Theme.panel.opacity(0.92)], startPoint: .topLeading, endPoint: .bottomTrailing))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(highlight ? Theme.accent : Color.white.opacity(0.08), lineWidth: highlight ? 1.5 : 1)
            )
    }
}

extension View {
    func glass(highlight: Bool = false, padding: CGFloat = 14) -> some View { modifier(Glass(highlight: highlight, padding: padding)) }
}

struct PrimaryButton: ButtonStyle {
    var big = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(big ? .headline.weight(.heavy) : .subheadline.weight(.bold))
            .foregroundStyle(Color(red: 0.106, green: 0.086, blue: 0.031))
            .padding(.horizontal, big ? 26 : 18).padding(.vertical, big ? 12 : 9)
            .background(Capsule().fill(LinearGradient(colors: [Theme.accent, Color(red: 0.9, green: 0.6, blue: 0.2)], startPoint: .top, endPoint: .bottom)))
            .shadow(color: Theme.accent.opacity(0.35), radius: configuration.isPressed ? 2 : 8, y: 2)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
    }
}

struct SecondaryButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Theme.ink)
            .padding(.horizontal, 16).padding(.vertical, 9)
            .background(Capsule().fill(Color.white.opacity(configuration.isPressed ? 0.16 : 0.08)))
            .overlay(Capsule().stroke(Color.white.opacity(0.12)))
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
                Image(systemName: "chevron.left").font(.headline.bold())
                    .frame(width: 38, height: 38)
                    .background(Circle().fill(Color.white.opacity(0.08)))
            }
            .buttonStyle(.plain)
            .foregroundStyle(Theme.ink)
            Text(title).font(.title2.weight(.heavy)).foregroundStyle(Theme.ink)
            Spacer()
            trailing()
        }
    }
}

/// Selector segmentado con el estilo de la app.
struct Seg<T: Hashable>: View {
    var options: [(T, String)]
    @Binding var value: T
    var body: some View {
        HStack(spacing: 6) {
            ForEach(options.indices, id: \.self) { i in
                let v = options[i].0
                Button { value = v } label: {
                    Text(options[i].1).font(.caption.weight(value == v ? .bold : .regular))
                        .padding(.horizontal, 12).padding(.vertical, 7)
                        .frame(maxWidth: .infinity)
                        .background(RoundedRectangle(cornerRadius: 9).fill(value == v ? Theme.panel2 : Color.white.opacity(0.04)))
                        .overlay(RoundedRectangle(cornerRadius: 9).stroke(value == v ? Theme.accent : Color.white.opacity(0.1)))
                }
                .buttonStyle(.plain)
                .foregroundStyle(Theme.ink)
            }
        }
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
            .font(.system(size: 9, weight: .heavy))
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
        }
    }
}
