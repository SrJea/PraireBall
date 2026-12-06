import SwiftUI

/// Estilo común: interfaz de juego con lenguaje de diseño de Apple (cristal, cápsulas, luz ambiental).
enum Theme {
    static let bg = Color(red: 0.02, green: 0.031, blue: 0.039)
    static let panel = Color.white.opacity(0.08)
    static let panel2 = Color.white
    static let ink = Color.white
    static let muted = Color.white.opacity(0.65)
    static let accent = Color(red: 0.188, green: 0.82, blue: 0.345)
    static let accent2 = Color(red: 0.188, green: 0.82, blue: 0.345)
    static let danger = Color(red: 1, green: 0.271, blue: 0.227)
    static let separator = Color.white.opacity(0.14)
    /// Fondo opaco de hojas y alertas.
    static let sheet = Color(red: 0.13, green: 0.14, blue: 0.16)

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

/// Fondo: oscuro con luz ambiental (verde tapete, azul, oro y violeta).
struct ScreenBackground: View {
    var body: some View {
        ZStack {
            Theme.bg
            RadialGradient(colors: [Color(red: 0.12, green: 0.48, blue: 0.29).opacity(0.4), .clear], center: UnitPoint(x: 0.1, y: 0.05), startRadius: 0, endRadius: 520)
            RadialGradient(colors: [Color(red: 0.04, green: 0.52, blue: 1).opacity(0.22), .clear], center: UnitPoint(x: 0.95, y: 0.15), startRadius: 0, endRadius: 460)
            RadialGradient(colors: [Color(red: 1, green: 0.84, blue: 0.04).opacity(0.12), .clear], center: UnitPoint(x: 0.7, y: 1.05), startRadius: 0, endRadius: 460)
            RadialGradient(colors: [Color(red: 0.75, green: 0.35, blue: 0.95).opacity(0.14), .clear], center: UnitPoint(x: 0, y: 1), startRadius: 0, endRadius: 380)
        }
        .ignoresSafeArea()
    }
}

/// Borde de cristal: brillo arriba y filo tenue.
struct GlassEdge<S: InsettableShape>: View {
    var shape: S
    var body: some View {
        shape.strokeBorder(LinearGradient(colors: [.white.opacity(0.45), .white.opacity(0.08), .white.opacity(0.18)],
                                          startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 1)
    }
}

/// Tarjeta de cristal.
struct Glass: ViewModifier {
    var highlight = false
    var padding: CGFloat = 14
    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: 22, style: .continuous)
        content
            .padding(padding)
            .background(shape.fill(.ultraThinMaterial))
            .background(shape.fill(Color.white.opacity(highlight ? 0.16 : 0.04)))
            .overlay(GlassEdge(shape: shape))
            .overlay(shape.strokeBorder(Color.white, lineWidth: highlight ? 2 : 0))
            .shadow(color: highlight ? .white.opacity(0.18) : .black.opacity(0.35), radius: highlight ? 14 : 16, y: highlight ? 0 : 8)
            .environment(\.colorScheme, .dark)
    }
}

extension View {
    func glass(highlight: Bool = false, padding: CGFloat = 14) -> some View { modifier(Glass(highlight: highlight, padding: padding)) }
}

/// Botón principal: cápsula blanca con texto negro (como «Jugar» en Apple Arcade).
struct PrimaryButton: ButtonStyle {
    var big = false
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(big ? .headline.weight(.bold) : .subheadline.weight(.bold))
            .foregroundStyle(.black)
            .padding(.horizontal, big ? 34 : 22).padding(.vertical, big ? 14 : 10)
            .background(Capsule().fill(.white))
            .shadow(color: .black.opacity(0.35), radius: 10, y: 5)
            .scaleEffect(configuration.isPressed ? 0.94 : 1)
            .animation(.spring(response: 0.3, dampingFraction: 0.55), value: configuration.isPressed)
            .opacity(enabled ? 1 : 0.35)
    }
}

/// Botón secundario: cápsula de cristal.
struct SecondaryButton: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, 18).padding(.vertical, 10)
            .background(Capsule().fill(.ultraThinMaterial))
            .overlay(GlassEdge(shape: Capsule()))
            .shadow(color: .black.opacity(0.3), radius: 8, y: 4)
            .scaleEffect(configuration.isPressed ? 0.94 : 1)
            .animation(.spring(response: 0.3, dampingFraction: 0.55), value: configuration.isPressed)
            .opacity(enabled ? 1 : 0.35)
            .environment(\.colorScheme, .dark)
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
                Image(systemName: "chevron.left").font(.headline.weight(.semibold))
                    .frame(width: 40, height: 40)
                    .background(Circle().fill(.ultraThinMaterial))
                    .overlay(GlassEdge(shape: Circle()))
            }
            .buttonStyle(.plain)
            .foregroundStyle(Theme.ink)
            Text(title).font(.largeTitle.weight(.heavy)).foregroundStyle(Theme.ink).minimumScaleFactor(0.6).lineLimit(1)
            Spacer()
            trailing()
        }
    }
}

/// Selector segmentado: cápsula de cristal con píldora blanca deslizante.
struct Seg<T: Hashable>: View {
    var options: [(T, String)]
    @Binding var value: T
    @Namespace private var ns
    var body: some View {
        HStack(spacing: 2) {
            ForEach(options.indices, id: \.self) { i in
                let v = options[i].0
                Button { value = v } label: {
                    Text(options[i].1).font(.caption.weight(.semibold))
                        .padding(.horizontal, 12).padding(.vertical, 8)
                        .frame(maxWidth: .infinity)
                        .background {
                            if value == v {
                                Capsule().fill(.white).shadow(color: .black.opacity(0.3), radius: 6, y: 2)
                                    .matchedGeometryEffect(id: "pill", in: ns)
                            }
                        }
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .foregroundStyle(value == v ? Color.black : Theme.muted)
            }
        }
        .padding(4)
        .background(Capsule().fill(.ultraThinMaterial))
        .overlay(GlassEdge(shape: Capsule()))
        .environment(\.colorScheme, .dark)
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: value)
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
