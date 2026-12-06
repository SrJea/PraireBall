import SwiftUI

struct MenuView: View {
    @EnvironmentObject var settings: AppSettings
    var onBack: () -> Void
    var onStart: (GameMode, Opponent?, String) -> Void

    @State private var mode: GameMode = .snooker15
    @State private var vsCPU = true
    @State private var rosterID: String = "custom"
    @State private var customLevel: AIDifficulty = .medium
    @State private var player2 = "Jugador 2"

    private var roster: [RosterPlayer] { Roster.shared.players.filter { $0.plays(mode) } }

    var body: some View {
        ZStack {
            ScreenBackground()
            VStack(spacing: 12) {
                SubHeader(title: "Partida rápida", onBack: onBack) {
                    Button("Jugar", action: start).buttonStyle(PrimaryButton(big: true))
                }
                HStack(alignment: .top, spacing: 16) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("MODO DE JUEGO").font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
                        ScrollView {
                            VStack(spacing: 8) {
                                ForEach(GameMode.allCases) { m in
                                    Button { mode = m; rosterID = "custom" } label: {
                                        HStack {
                                            VStack(alignment: .leading, spacing: 2) {
                                                Text(m.title).font(.headline).foregroundStyle(Theme.ink)
                                                Text(m.subtitle).font(.caption).foregroundStyle(Theme.muted)
                                            }
                                            Spacer()
                                            if mode == m { Image(systemName: "checkmark.circle.fill").foregroundStyle(Theme.accent) }
                                        }
                                        .glass(highlight: mode == m, padding: 10)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                    }
                    .frame(maxWidth: 320)

                    VStack(alignment: .leading, spacing: 10) {
                        Text("OPONENTE").font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
                        Seg(options: [(true, "Contra la CPU"), (false, "2 jugadores")], value: $vsCPU)
                        HStack {
                            Text("Tu nombre").font(.subheadline).foregroundStyle(Theme.muted)
                            TextField("Jugador", text: $settings.playerName)
                                .textFieldStyle(.roundedBorder)
                        }
                        if vsCPU {
                            ScrollView {
                                VStack(spacing: 6) {
                                    opponentRow(id: "custom", title: "Personalizado", subtitle: nil, flag: "🎱", level: nil)
                                    if rosterID == "custom" {
                                        Seg(options: AIDifficulty.allCases.map { ($0, $0.title) }, value: $customLevel)
                                    }
                                    ForEach(roster) { p in
                                        opponentRow(id: p.id, title: p.name, subtitle: p.nickname, flag: p.country, level: p.difficulty)
                                    }
                                }
                            }
                        } else {
                            HStack {
                                Text("Jugador 2").font(.subheadline).foregroundStyle(Theme.muted)
                                TextField("Jugador 2", text: $player2).textFieldStyle(.roundedBorder)
                            }
                            Spacer()
                        }
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 12)
        }
    }

    private func opponentRow(id: String, title: String, subtitle: String?, flag: String, level: AIDifficulty?) -> some View {
        Button { rosterID = id } label: {
            HStack {
                Text(flag).font(.title2)
                VStack(alignment: .leading) {
                    Text(title).font(.subheadline.bold())
                    if let subtitle { Text("“\(subtitle)”").font(.caption).foregroundStyle(.secondary) }
                }
                Spacer()
                if let level { Text(level.title).font(.caption.bold()).padding(4).background(Capsule().fill(.white.opacity(0.12))) }
                if rosterID == id { Image(systemName: "checkmark").foregroundStyle(Theme.accent) }
            }
            .glass(highlight: rosterID == id, padding: 8)
        }
        .buttonStyle(.plain)
    }

    private func start() {
        var opp: Opponent? = nil
        if vsCPU {
            if let p = roster.first(where: { $0.id == rosterID }) {
                opp = Opponent(name: p.name, profile: p.profile, nickname: p.nickname, country: p.country)
            } else {
                opp = Opponent(name: "CPU (\(customLevel.title))", profile: AIProfile(difficulty: customLevel))
            }
        }
        onStart(mode, opp, player2)
    }
}

struct CreditsView: View {
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            List {
                Section("Física") {
                    Text("Modelos físicos portados de pooltool (Evan Kiefl, licencia Apache 2.0): ecuaciones de deslizamiento y rodadura, choque bola-bola con fricción (Alciatore), banda de Han (2005) y golpe de taco con squirt.")
                    Link("github.com/ekiefl/pooltool", destination: URL(string: "https://github.com/ekiefl/pooltool")!)
                }
                Section("Fotografías de las mesas") {
                    ForEach(SkinCatalog.shared.skins.filter { $0.credit != nil }) { s in
                        VStack(alignment: .leading) {
                            Text(s.name).font(.headline)
                            Text("\(s.credit!.author) — \(s.credit!.license)").font(.caption)
                            if let url = URL(string: s.credit!.source) { Link("Ver en Wikimedia Commons", destination: url).font(.caption) }
                        }
                    }
                }
                Section("Música del menú") {
                    Text("Temas de ascensor de Pixabay (licencia de contenido de Pixabay): “Lounge Jazz Elevator Music” de HitsLab, “Lounge Jazz Elevator Music” de MondaMusic, “Elevator Music” de The_Mountain y “Elevator Music On Hold” de Alex Morgan.")
                }
                Section("Rivales") {
                    Text(Roster.shared.disclaimer)
                }
            }
            .navigationTitle("Créditos")
            .toolbar { Button("Cerrar") { dismiss() } }
        }
    }
}
