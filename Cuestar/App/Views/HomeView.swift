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
            HStack(spacing: 28) {
                VStack(alignment: .leading, spacing: 10) {
                    Image("AppLogo")
                        .resizable()
                        .frame(width: 74, height: 74)
                        .clipShape(RoundedRectangle(cornerRadius: 17, style: .continuous))
                        .shadow(color: .black.opacity(0.5), radius: 10, y: 4)
                    Text("PRAIREBALL")
                        .font(.system(size: 40, weight: .black, design: .rounded))
                        .foregroundStyle(LinearGradient(colors: [Theme.accent, .orange], startPoint: .top, endPoint: .bottom))
                        .minimumScaleFactor(0.6)
                        .lineLimit(1)
                    Text("Billar y snooker con física realista")
                        .font(.subheadline).foregroundStyle(Theme.muted)
                    Spacer().frame(height: 6)
                    HStack(spacing: 10) {
                        Button { showSettings = true } label: { Label("Ajustes", systemImage: "gearshape") }
                            .buttonStyle(SecondaryButton())
                        Button { showCredits = true } label: { Label("Créditos", systemImage: "info.circle") }
                            .buttonStyle(SecondaryButton())
                    }
                    Button { showCrates = true } label: {
                        HStack(spacing: 6) {
                            Text("🎁 Cajas")
                            if store.crateCount > 0 {
                                Text("\(store.crateCount)").font(.caption2.weight(.bold)).foregroundStyle(.white)
                                    .padding(.horizontal, 6).padding(.vertical, 2)
                                    .background(Capsule().fill(Theme.danger))
                            }
                        }
                    }
                    .buttonStyle(SecondaryButton())
                }
                .frame(maxWidth: 330, alignment: .leading)

                VStack(spacing: 12) {
                    card(title: "Partida rápida", subtitle: "Elige modo y rival, y a jugar", action: onQuick) {
                        HStack(spacing: -8) {
                            ForEach([Color.yellow, .blue, .red, .black], id: \.self) { c in
                                Circle().fill(RadialGradient(colors: [c.opacity(0.75), c], center: .init(x: 0.35, y: 0.3), startRadius: 1, endRadius: 16))
                                    .frame(width: 26, height: 26)
                                    .overlay(Circle().stroke(.white.opacity(0.25)))
                            }
                        }
                        .frame(width: 70)
                    }
                    card(title: "Carrera", subtitle: careerSubtitle, action: onCareer) {
                        if let c = store.career { AvatarView(id: c.me.avatar, size: 48).frame(width: 70) }
                        else { Image(systemName: "person.crop.circle.badge.plus").font(.system(size: 34)).foregroundStyle(Theme.accent).frame(width: 70) }
                    }
                    card(title: "Torneos", subtitle: arcadeSubtitle, action: onArcade) {
                        Text("🏆").font(.system(size: 36)).frame(width: 70)
                    }
                }
                .frame(maxWidth: 420)
            }
            .padding(.horizontal, 28)
            .padding(.vertical, 18)
        }
        .sheet(isPresented: $showSettings) { SettingsView(controller: nil).environmentObject(settings).environmentObject(store) }
        .sheet(isPresented: $showCredits) { CreditsView() }
        .fullScreenCover(isPresented: $showCrates) { CratesView().environmentObject(settings).environmentObject(store) }
    }

    private var careerSubtitle: String {
        guard let c = store.career else { return "Crea tu jugador y llega a número uno" }
        return "\(c.me.name) · Temporada \(c.season) · n.º \(c.rank(of: "me"))"
    }
    private var arcadeSubtitle: String {
        guard let a = store.arcade, let def = a.calendar.first, !(a.event?.done ?? false) else { return "Juega cualquier torneo del circuito" }
        return "En curso: \(def.name)"
    }

    private func card<Art: View>(title: String, subtitle: String, action: @escaping () -> Void, @ViewBuilder art: () -> Art) -> some View {
        Button(action: action) {
            HStack(spacing: 12) {
                art()
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).font(.title3.weight(.heavy)).foregroundStyle(Theme.ink)
                    Text(subtitle).font(.caption).foregroundStyle(Theme.muted).lineLimit(2).multilineTextAlignment(.leading)
                }
                Spacer()
                Image(systemName: "chevron.right").font(.headline).foregroundStyle(Theme.accent)
            }
            .frame(maxWidth: .infinity, minHeight: 58)
            .glass(padding: 12)
        }
        .buttonStyle(.plain)
    }
}
