import SwiftUI

/// Torneos arcade: elige cualquier torneo del circuito (o uno personalizado) y júgalo suelto.
struct ArcadeView: View {
    @EnvironmentObject var settings: AppSettings
    @EnvironmentObject var store: CareerStore
    var onExit: () -> Void
    var onPlay: () -> Void

    @AppStorage("arcade.level") private var levelRaw = ArcadeLevel.normal.rawValue
    @AppStorage("arcade.length") private var lengthRaw = MatchLength.short.rawValue
    @State private var name = ""
    @State private var showHub = false
    @State private var customMode: GameMode = .eightBall
    @State private var customSize = 16
    @State private var confirmReplace: EventDef?

    private var level: Binding<ArcadeLevel> {
        Binding(get: { ArcadeLevel(rawValue: levelRaw) ?? .normal }, set: { levelRaw = $0.rawValue })
    }
    private var length: Binding<MatchLength> {
        Binding(get: { MatchLength(rawValue: lengthRaw) ?? .short }, set: { lengthRaw = $0.rawValue })
    }
    /// Torneo a medias (se puede reanudar).
    private var running: Career? {
        guard let a = store.arcade, a.eventIdx < a.calendar.count else { return nil }
        return a
    }

    var body: some View {
        ZStack {
            ScreenBackground()
            if showHub, store.arcade != nil {
                CareerHub(slot: .arcade, career: store.arcade!, onExit: { showHub = false }, onPlay: onPlay)
            } else {
                picker
            }
        }
        .onAppear {
            if name.isEmpty { name = store.career?.me.name ?? settings.playerName }
            if running != nil { showHub = true }
        }
        .confirmationDialog("Tienes un torneo a medias", isPresented: Binding(get: { confirmReplace != nil }, set: { if !$0 { confirmReplace = nil } }), titleVisibility: .visible) {
            Button("Empezar el nuevo", role: .destructive) { if let d = confirmReplace { start(d, force: true) } }
        } message: { Text("Si empiezas otro, el torneo en curso se pierde.") }
    }

    private var picker: some View {
        VStack(spacing: 10) {
            SubHeader(title: "Torneos", onBack: onExit) { EmptyView() }
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if let a = running, let def = a.calendar.first {
                        Button { showHub = true } label: {
                            HStack(spacing: 12) {
                                Text("▶︎").font(.title2).foregroundStyle(Theme.accent)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("Reanudar: \(def.name)").font(.headline).foregroundStyle(Theme.ink)
                                    Text("\(def.mode.shortTitle) · nivel \(a.level.title.lowercased())" + (a.event.map { " · \(Career.roundNames(def.size)[$0.round])" } ?? ""))
                                        .font(.caption).foregroundStyle(Theme.muted)
                                }
                                Spacer()
                                Image(systemName: "chevron.right").foregroundStyle(Theme.accent)
                            }
                            .glass(highlight: true)
                        }
                        .buttonStyle(.plain)
                    }
                    HStack(alignment: .top, spacing: 14) {
                        opt("TU NOMBRE") { TextField("Jugador", text: $name).textFieldStyle(.roundedBorder) }
                        opt("NIVEL DE LOS RIVALES") { Seg(options: ArcadeLevel.allCases.map { ($0, $0.title) }, value: level) }
                        opt("DURACIÓN") { Seg(options: MatchLength.allCases.map { ($0, $0.title) }, value: length) }
                    }
                    .glass()
                    section("Circuito de pool", Calendars.pool)
                    section("Circuito de snooker", Calendars.snooker)
                    Text("PERSONALIZADO").font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
                    HStack(spacing: 12) {
                        Picker("Modo", selection: $customMode) {
                            ForEach(GameMode.allCases) { Text($0.shortTitle).tag($0) }
                        }
                        .pickerStyle(.menu)
                        .tint(Theme.ink)
                        Seg(options: [(8, "8 jugadores"), (16, "16 jugadores")], value: $customSize).frame(width: 240)
                        Spacer()
                        Button("Empezar") { start(Calendars.custom(customMode, size: customSize)) }.buttonStyle(PrimaryButton())
                    }
                    .glass(padding: 10)
                }
                .padding(.bottom, 12)
            }
        }
        .padding(.horizontal, 20).padding(.vertical, 12)
    }

    private func opt<C: View>(_ label: String, @ViewBuilder _ c: () -> C) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
            c()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func section(_ title: String, _ defs: [EventDef]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title.uppercased()).font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 200), spacing: 10)], spacing: 10) {
                ForEach(defs) { def in
                    Button { start(def) } label: {
                        VStack(alignment: .leading, spacing: 5) {
                            TierBadge(tier: def.tier)
                            Text(def.name).font(.subheadline.bold()).foregroundStyle(Theme.ink).lineLimit(1)
                            Text("\(def.mode.shortTitle) · \(def.city) · \(def.size)").font(.caption2).foregroundStyle(Theme.muted)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .glass(padding: 10)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private func start(_ def: EventDef, force: Bool = false) {
        if running != nil && !force { confirmReplace = def; return }
        let me = store.career?.me
        let n = name.trimmingCharacters(in: .whitespaces)
        let c = Career(arcade: def, level: level.wrappedValue, length: length.wrappedValue,
                       name: n.isEmpty ? settings.playerName : n, country: me?.country ?? "🇪🇸", avatar: me?.avatar ?? "perrito",
                       roster: CareerStore.roster)
        store.set(.arcade, c)
        showHub = true
    }
}
