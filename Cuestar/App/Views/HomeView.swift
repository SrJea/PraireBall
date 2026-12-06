import SwiftUI

/// Pantalla de inicio: partida rápida, carrera y torneos.
struct HomeView: View {
    @EnvironmentObject var settings: AppSettings
    @EnvironmentObject var store: CareerStore
    var onQuick: () -> Void
    var onCareer: () -> Void
    var onArcade: () -> Void
    @State private var showSettings = false
    @State private var showCredits = false
    @State private var showCrates = false

    var body: some View {
        ZStack {
            ScreenBackground()
            VStack(spacing: 16) {
                header
                HStack(spacing: 14) {
                    heroCard
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .layoutPriority(1.35)
                    VStack(spacing: 14) {
                        HStack(spacing: 14) {
                            tile(title: "Carrera", subtitle: careerSubtitle, button: "Entrar",
                                 colors: [Color(red: 1, green: 0.62, blue: 0.04), Color(red: 0.71, green: 0.28, blue: 0.04)], action: onCareer) {
                                if let c = store.career {
                                    AvatarView(id: c.me.avatar, size: 64)
                                } else {
                                    Image(systemName: "person.crop.circle.badge.plus").font(.system(size: 44)).foregroundStyle(.white)
                                }
                            }
                            tile(title: "Torneos", subtitle: arcadeSubtitle, button: "Jugar",
                                 colors: [Color(red: 0.75, green: 0.35, blue: 0.95), Color(red: 0.29, green: 0.11, blue: 0.56)], action: onArcade) {
                                Text("🏆").font(.system(size: 54)).rotationEffect(.degrees(-8)).shadow(color: .black.opacity(0.4), radius: 10, y: 8)
                            }
                        }
                        tile(title: "Cajas de premio", subtitle: store.crateCount > 0 ? "Tienes \(store.crateCount) por abrir" : "Gánalas en torneos y partidas",
                             button: "Abrir", colors: [Color(red: 0.04, green: 0.52, blue: 1), Color(red: 0.04, green: 0.18, blue: 0.48)],
                             action: { showCrates = true }) {
                            Text("🎁").font(.system(size: 54)).shadow(color: .black.opacity(0.4), radius: 10, y: 8)
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                .frame(maxHeight: 520)
            }
            .padding(.horizontal, 22)
            .padding(.vertical, 14)
        }
        .sheet(isPresented: $showSettings) { SettingsView(controller: nil).environmentObject(settings).environmentObject(store) }
        .sheet(isPresented: $showCredits) { CreditsView() }
        .fullScreenCover(isPresented: $showCrates) { CratesView().environmentObject(settings).environmentObject(store) }
    }

    private var header: some View {
        HStack(spacing: 12) {
            Image("AppLogo")
                .resizable()
                .frame(width: 50, height: 50)
                .clipShape(RoundedRectangle(cornerRadius: 11, style: .continuous))
                .shadow(color: .black.opacity(0.5), radius: 10, y: 4)
            VStack(alignment: .leading, spacing: 2) {
                Text("PraireBall").font(.largeTitle.weight(.heavy)).foregroundStyle(.white)
                    .minimumScaleFactor(0.6).lineLimit(1)
                Text("Billar y snooker con física realista").font(.footnote.weight(.medium)).foregroundStyle(Theme.muted)
            }
            Spacer()
            Button { showCrates = true } label: {
                HStack(spacing: 6) {
                    Text("🎁")
                    Text("Cajas")
                    if store.crateCount > 0 {
                        Text("\(store.crateCount)").font(.caption2.weight(.bold)).foregroundStyle(.white)
                            .padding(.horizontal, 6).padding(.vertical, 2)
                            .background(Capsule().fill(Theme.danger))
                    }
                }
            }
            .buttonStyle(SecondaryButton())
            Button { showSettings = true } label: { Image(systemName: "gearshape.fill") }
                .buttonStyle(SecondaryButton())
                .accessibilityLabel("Ajustes")
            Button { showCredits = true } label: { Image(systemName: "info.circle.fill") }
                .buttonStyle(SecondaryButton())
                .accessibilityLabel("Créditos")
        }
    }

    /// Tarjeta destacada: tapete con un triángulo de bolas y la blanca.
    private var heroCard: some View {
        Button(action: onQuick) {
            ZStack(alignment: .bottomLeading) {
                GeometryReader { g in
                    let d = min(g.size.width, g.size.height) * 0.11
                    let rack: [(Color, Double, Double)] = [
                        (.yellow, 0, 0), (.blue, 1, -0.5), (.red, 1, 0.5), (.black, 2, 0),
                        (.orange, 2, -1), (.purple, 2, 1), (Color(red: 0.04, green: 0.49, blue: 0.23), 3, -0.5),
                    ]
                    ZStack {
                        RadialGradient(colors: [Color(red: 0.18, green: 0.7, blue: 0.42), Color(red: 0.07, green: 0.44, blue: 0.25), Color(red: 0.04, green: 0.25, blue: 0.15)],
                                       center: UnitPoint(x: 0.6, y: 0.35), startRadius: 0, endRadius: g.size.width * 0.8)
                        ForEach(rack.indices, id: \.self) { i in
                            let (c, col, row) = rack[i]
                            HeroBall(color: c, size: d)
                                .position(x: g.size.width * 0.56 + col * d * 0.88, y: g.size.height * 0.3 + row * d * 1.02)
                        }
                        HeroBall(color: Color(white: 0.96), size: d)
                            .position(x: g.size.width * 0.24, y: g.size.height * 0.45)
                        Capsule()
                            .fill(LinearGradient(colors: [Color(red: 0.23, green: 0.14, blue: 0.07), Color(red: 0.78, green: 0.58, blue: 0.35), Color(red: 0.95, green: 0.9, blue: 0.82)],
                                                 startPoint: .leading, endPoint: .trailing))
                            .frame(width: g.size.width * 0.3, height: 5)
                            .rotationEffect(.degrees(-12))
                            .position(x: g.size.width * 0.24 - d * 0.6 - g.size.width * 0.15, y: g.size.height * 0.45 + g.size.width * 0.032)
                            .shadow(color: .black.opacity(0.4), radius: 6, y: 6)
                    }
                }
                LinearGradient(colors: [.clear, .black.opacity(0.45)], startPoint: .center, endPoint: .bottom)
                VStack(alignment: .leading, spacing: 6) {
                    Text("10 MODOS · SNOOKER, POOL, SINUCA Y PIRÁMIDE").font(.caption2.weight(.bold)).tracking(0.6).foregroundStyle(.white.opacity(0.75))
                    Text("Partida rápida").font(.system(size: 34, weight: .heavy)).foregroundStyle(.white)
                        .minimumScaleFactor(0.6).lineLimit(1)
                    Text("Elige modo y rival, y a jugar").font(.subheadline.weight(.medium)).foregroundStyle(.white.opacity(0.85))
                    playPill("Jugar")
                }
                .padding(20)
            }
            .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
            .overlay(GlassEdge(shape: RoundedRectangle(cornerRadius: 28, style: .continuous)))
            .shadow(color: .black.opacity(0.5), radius: 24, y: 14)
        }
        .buttonStyle(TileButtonStyle())
    }

    private func playPill(_ text: String) -> some View {
        Text(text).font(.subheadline.weight(.bold)).foregroundStyle(.black)
            .padding(.horizontal, 20).padding(.vertical, 8)
            .background(Capsule().fill(.white))
            .shadow(color: .black.opacity(0.3), radius: 8, y: 4)
            .padding(.top, 4)
    }

    private func tile<Art: View>(title: String, subtitle: String, button: String, colors: [Color],
                                 action: @escaping () -> Void, @ViewBuilder art: () -> Art) -> some View {
        Button(action: action) {
            ZStack(alignment: .bottomLeading) {
                LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing)
                LinearGradient(colors: [.white.opacity(0.18), .clear], startPoint: .top, endPoint: UnitPoint(x: 0.5, y: 0.4))
                art().frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing).padding(14)
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).font(.title2.weight(.heavy)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.7)
                    Text(subtitle).font(.caption.weight(.medium)).foregroundStyle(.white.opacity(0.85)).lineLimit(2)
                        .multilineTextAlignment(.leading)
                    playPill(button)
                }
                .padding(16)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .clipShape(RoundedRectangle(cornerRadius: 26, style: .continuous))
            .overlay(GlassEdge(shape: RoundedRectangle(cornerRadius: 26, style: .continuous)))
            .shadow(color: .black.opacity(0.45), radius: 18, y: 10)
        }
        .buttonStyle(TileButtonStyle())
    }

    private var careerSubtitle: String {
        guard let c = store.career else { return "Crea tu jugador y llega a número uno" }
        return "\(c.me.name) · Temporada \(c.season) · n.º \(c.rank(of: "me"))"
    }
    private var arcadeSubtitle: String {
        guard let a = store.arcade, let def = a.calendar.first, !(a.event?.done ?? false) else { return "Juega cualquier torneo del circuito" }
        return "En curso: \(def.name)"
    }
}

/// Bola con brillo para las ilustraciones.
struct HeroBall: View {
    var color: Color
    var size: CGFloat
    var body: some View {
        Circle()
            .fill(RadialGradient(colors: [.white, color, color.opacity(0.55)], center: UnitPoint(x: 0.34, y: 0.28),
                                 startRadius: 0, endRadius: size * 0.75))
            .frame(width: size, height: size)
            .shadow(color: .black.opacity(0.45), radius: size * 0.18, x: size * 0.12, y: size * 0.2)
    }
}

/// Pulsación con muelle para las tarjetas.
struct TileButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(response: 0.35, dampingFraction: 0.6), value: configuration.isPressed)
    }
}
