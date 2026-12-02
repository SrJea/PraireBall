import SwiftUI

struct MenuView: View {
    @EnvironmentObject var settings: AppSettings
    var onStart: (GameMode, Opponent?, String) -> Void

    @State private var mode: GameMode = .snooker15
    @State private var vsCPU = true
    @State private var rosterID: String = "custom"
    @State private var customLevel: AIDifficulty = .medium
    @State private var player2 = "Jugador 2"
    @State private var showSettings = false
    @State private var showCredits = false

    private var roster: [RosterPlayer] { Roster.shared.players.filter { $0.plays(mode) } }

    var body: some View {
        ZStack {
            LinearGradient(colors: [Color(red: 0.03, green: 0.18, blue: 0.1), Color(red: 0.02, green: 0.05, blue: 0.06)],
                           startPoint: .topLeading, endPoint: .bottomTrailing)
                .ignoresSafeArea()
            HStack(alignment: .top, spacing: 24) {
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 12) {
                        Image("AppLogo")
                            .resizable()
                            .frame(width: 56, height: 56)
                            .clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
                            .shadow(radius: 6)
                        Text("PRAIREBALL")
                            .font(.system(size: 36, weight: .black, design: .rounded))
                            .foregroundStyle(LinearGradient(colors: [.yellow, .orange], startPoint: .top, endPoint: .bottom))
                    }
                    Text("Snooker y pool").font(.subheadline).foregroundStyle(.secondary)
                    ScrollView {
                        VStack(spacing: 8) {
                            ForEach(GameMode.allCases) { m in
                                Button { mode = m; rosterID = "custom" } label: {
                                    HStack {
                                        VStack(alignment: .leading) {
                                            Text(m.title).font(.headline)
                                            Text(m.subtitle).font(.caption).foregroundStyle(.secondary)
                                        }
                                        Spacer()
                                        if mode == m { Image(systemName: "checkmark.circle.fill").foregroundStyle(.yellow) }
                                    }
                                    .padding(10)
                                    .background(RoundedRectangle(cornerRadius: 10).fill(mode == m ? Color.white.opacity(0.14) : Color.white.opacity(0.05)))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
                .frame(maxWidth: 320)

                VStack(alignment: .leading, spacing: 12) {
                    Picker("Rival", selection: $vsCPU) {
                        Text("Contra la CPU").tag(true)
                        Text("2 jugadores").tag(false)
                    }
                    .pickerStyle(.segmented)

                    HStack {
                        Text("Tu nombre")
                        TextField("Jugador", text: $settings.playerName)
                            .textFieldStyle(.roundedBorder)
                    }
                    if vsCPU {
                        ScrollView {
                            VStack(spacing: 6) {
                                opponentRow(id: "custom", title: "Personalizado", subtitle: nil, flag: "🎱", level: nil)
                                if rosterID == "custom" {
                                    Picker("Nivel", selection: $customLevel) {
                                        ForEach(AIDifficulty.allCases) { Text($0.title).tag($0) }
                                    }
                                    .pickerStyle(.segmented)
                                }
                                ForEach(roster) { p in
                                    opponentRow(id: p.id, title: p.name, subtitle: p.nickname, flag: p.country, level: p.difficulty)
                                }
                            }
                        }
                    } else {
                        HStack {
                            Text("Jugador 2")
                            TextField("Jugador 2", text: $player2).textFieldStyle(.roundedBorder)
                        }
                        Spacer()
                    }
                    HStack {
                        Button { showSettings = true } label: { Label("Ajustes", systemImage: "gearshape") }
                        Button { showCredits = true } label: { Label("Créditos", systemImage: "info.circle") }
                        Spacer()
                        Button(action: start) {
                            Text("Jugar").font(.title3.bold()).padding(.horizontal, 28).padding(.vertical, 10)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.orange)
                    }
                }
            }
            .padding(20)
        }
        .sheet(isPresented: $showSettings) { SettingsView(controller: nil).environmentObject(settings) }
        .sheet(isPresented: $showCredits) { CreditsView() }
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
                if rosterID == id { Image(systemName: "checkmark").foregroundStyle(.yellow) }
            }
            .padding(8)
            .background(RoundedRectangle(cornerRadius: 8).fill(rosterID == id ? Color.white.opacity(0.14) : Color.white.opacity(0.04)))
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
                Section("Rivales") {
                    Text(Roster.shared.disclaimer)
                }
            }
            .navigationTitle("Créditos")
            .toolbar { Button("Cerrar") { dismiss() } }
        }
    }
}
