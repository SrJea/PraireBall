import SwiftUI

/// Carrera (o torneo arcade): creación del jugador y panel con pestañas.
struct CareerView: View {
    @EnvironmentObject var store: CareerStore
    var slot: CareerStore.Slot
    var onExit: () -> Void
    var onPlay: () -> Void

    var body: some View {
        ZStack {
            ScreenBackground()
            if let c = store.get(slot) {
                CareerHub(slot: slot, career: c, onExit: onExit, onPlay: onPlay)
            } else {
                CareerCreation(onCancel: onExit) { name, country, avatar, tour, length in
                    store.set(.career, Career(name: name, country: country, avatar: avatar, tour: tour, length: length, roster: CareerStore.roster))
                }
            }
        }
    }
}

// MARK: - Creación

struct CareerCreation: View {
    @EnvironmentObject var settings: AppSettings
    var onCancel: () -> Void
    var onCreate: (String, String, String, Tour, MatchLength) -> Void
    @State private var name = ""
    @State private var country = Avatars.flags[0]
    @State private var avatar = Avatars.all[0].id
    @State private var tour: Tour = .pool
    @State private var length: MatchLength = .normal

    var body: some View {
        VStack(spacing: 12) {
            SubHeader(title: "Nueva carrera", onBack: onCancel) {
                Button("Empezar carrera") {
                    let n = name.trimmingCharacters(in: .whitespaces)
                    onCreate(n.isEmpty ? settings.playerName : n, country, avatar, tour, length)
                }
                .buttonStyle(PrimaryButton(big: true))
            }
            ScrollView {
                HStack(alignment: .top, spacing: 16) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("Crea tu jugador, entra en el circuito y llega a número uno.")
                            .font(.subheadline).foregroundStyle(Theme.muted)
                        field("NOMBRE") {
                            TextField(settings.playerName, text: $name).textFieldStyle(.roundedBorder)
                        }
                        field("CIRCUITO") { Seg(options: [(Tour.pool, "Pool"), (.snooker, "Snooker")], value: $tour) }
                        field("DURACIÓN DE LOS PARTIDOS") { Seg(options: MatchLength.allCases.map { ($0, $0.title) }, value: $length) }
                    }
                    .glass()
                    VStack(alignment: .leading, spacing: 12) {
                        field("MASCOTA") {
                            HStack(spacing: 10) {
                                ForEach(Avatars.all, id: \.id) { a in
                                    Button { avatar = a.id } label: {
                                        VStack(spacing: 4) {
                                            AvatarView(id: a.id, size: 50)
                                                .opacity(avatar == a.id ? 1 : 0.55)
                                                .scaleEffect(avatar == a.id ? 1.08 : 1)
                                            Text(a.name).font(.caption2).foregroundStyle(avatar == a.id ? Theme.accent : Theme.muted)
                                        }
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                        field("PAÍS") {
                            LazyVGrid(columns: Array(repeating: GridItem(.fixed(36), spacing: 6), count: 9), spacing: 6) {
                                ForEach(Avatars.flags, id: \.self) { f in
                                    Button { country = f } label: {
                                        Text(f).font(.title3)
                                            .frame(width: 36, height: 32)
                                            .background(RoundedRectangle(cornerRadius: 8).fill(country == f ? Color.white.opacity(0.22) : .clear))
                                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(country == f ? Theme.accent : .clear))
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                    }
                    .glass()
                }
            }
        }
        .padding(.horizontal, 20).padding(.vertical, 12)
    }

    private func field<C: View>(_ label: String, @ViewBuilder _ c: () -> C) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
            c()
        }
    }
}

// MARK: - Panel

struct CareerHub: View {
    enum Tab: String, CaseIterable, Identifiable {
        case home = "Inicio", player = "Jugador", calendar = "Calendario", ranking = "Ranking", trophies = "Vitrina", shop = "Tienda"
        var id: String { rawValue }
    }

    @EnvironmentObject var store: CareerStore
    var slot: CareerStore.Slot
    var career: Career
    var onExit: () -> Void
    var onPlay: () -> Void
    @State private var tab: Tab = .home
    @State private var summary: Career.SeasonSummary?
    @State private var confirmWithdraw = false
    @State private var confirmDelete = false

    private var c: Career { career }
    private var tabs: [Tab] { slot == .arcade ? [.home, .ranking] : Tab.allCases }

    var body: some View {
        VStack(spacing: 10) {
            header
            HStack(spacing: 6) {
                ForEach(tabs) { t in
                    Button { tab = t } label: {
                        Text(t.rawValue).font(.caption.weight(tab == t ? .heavy : .medium))
                            .padding(.horizontal, 12).padding(.vertical, 6)
                            .background(Capsule().fill(tab == t ? Theme.accent : Color.white.opacity(0.06)))
                            .foregroundStyle(tab == t ? Color.black : Theme.ink)
                    }
                    .buttonStyle(.plain)
                }
                Spacer()
                if slot == .career && tab == .player {
                    Button("Borrar carrera") { confirmDelete = true }.font(.caption).foregroundStyle(Theme.danger)
                }
            }
            ScrollView {
                Group {
                    switch tab {
                    case .home: homeTab
                    case .player: playerTab
                    case .calendar: calendarTab
                    case .ranking: rankingTab
                    case .trophies: trophiesTab
                    case .shop: shopTab
                    }
                }
                .padding(.bottom, 12)
            }
        }
        .padding(.horizontal, 18).padding(.top, 10)
        .alert(summary.map { "Fin de la temporada \($0.season)" } ?? "", isPresented: Binding(get: { summary != nil }, set: { if !$0 { summary = nil } })) {
            Button("Seguir") { summary = nil }
        } message: {
            if let s = summary {
                Text("Ranking final: n.º \(s.rank)\nTítulos: \(s.titles)" + (s.sponsor.map { "\n\($0): " + (s.met ? "objetivo cumplido, +\(Career.money(s.bonus))" : "objetivo no cumplido") } ?? ""))
            }
        }
        .confirmationDialog("¿Retirarte del torneo?", isPresented: $confirmWithdraw, titleVisibility: .visible) {
            Button("Retirarse", role: .destructive) { store.update(slot) { $0.simulateEvent() } }
        } message: { Text("Se simula el resto del torneo y no cobras premio.") }
        .confirmationDialog("¿Borrar la carrera?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Borrar", role: .destructive) { store.set(.career, nil) }
        } message: { Text("Se pierde todo el progreso. Los objetos desbloqueados se quedan.") }
    }

    // MARK: Cabecera
    private var header: some View {
        HStack(spacing: 12) {
            AvatarView(id: c.me.avatar, size: 50)
            VStack(alignment: .leading, spacing: 3) {
                Text("\(c.me.country) \(c.me.name)").font(.headline.weight(.semibold)).foregroundStyle(Theme.ink)
                Text(c.arcade ? "\(c.calendar[0].name) · \(c.level.title)" : "Nivel \(c.me.level) · Temporada \(c.season) · \(c.tour == .snooker ? "Snooker" : "Pool")")
                    .font(.caption).foregroundStyle(Theme.muted)
                if !c.arcade {
                    GeometryReader { g in
                        ZStack(alignment: .leading) {
                            Capsule().fill(Color.white.opacity(0.1))
                            Capsule().fill(Theme.accent2).frame(width: g.size.width * min(1, Double(c.me.xp) / Double(c.me.level * Career.xpPerLevel)))
                        }
                    }
                    .frame(width: 150, height: 5)
                }
            }
            Spacer()
            if !c.arcade {
                kpi("\(c.overall)", "MEDIA", big: true)
                kpi("n.º \(c.rank(of: "me"))", "RANKING")
                kpi(Career.money(c.money), "DINERO")
            }
            Button(action: onExit) {
                Image(systemName: "xmark").font(.headline)
                    .frame(width: 36, height: 36)
                    .background(Circle().fill(Color.white.opacity(0.08)))
            }
            .buttonStyle(.plain).foregroundStyle(Theme.ink)
        }
        .glass(padding: 10)
    }

    private func kpi(_ v: String, _ l: String, big: Bool = false) -> some View {
        VStack(spacing: 1) {
            Text(v).font(big ? .title2.weight(.black) : .headline.weight(.semibold)).foregroundStyle(big ? Theme.accent : Theme.ink)
            Text(l).font(.system(size: 9, weight: .semibold)).foregroundStyle(Theme.muted)
        }
        .padding(.horizontal, 6)
    }

    // MARK: Inicio
    private var action: Career.Action { var copy = c; return copy.nextAction() }

    private var homeTab: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(spacing: 12) {
                actionCard
                if let ev = c.event, let def = c.currentDef { BracketView(career: c, event: ev, def: def).glass(padding: 10) }
            }
            .frame(maxWidth: .infinity)
            VStack(alignment: .leading, spacing: 8) {
                Text("NOTICIAS").font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
                ForEach(c.news.prefix(12)) { n in
                    HStack(alignment: .top, spacing: 8) {
                        Text(newsIcon(n.kind))
                        Text(n.text).font(.caption).foregroundStyle(Theme.ink).fixedSize(horizontal: false, vertical: true)
                    }
                    Divider().overlay(Color.white.opacity(0.06))
                }
            }
            .frame(width: 250, alignment: .leading)
            .glass(padding: 12)
        }
    }

    private func newsIcon(_ k: String) -> String {
        switch k {
        case "title": return "🏆"
        case "win": return "✅"
        case "loss": return "❌"
        case "upset": return "⚡"
        case "level": return "⬆️"
        case "unlock": return "🎁"
        case "story": return "📰"
        default: return "•"
        }
    }

    @ViewBuilder
    private var actionCard: some View {
        switch action {
        case .sponsor:
            VStack(alignment: .leading, spacing: 10) {
                Text("Elige patrocinador para la temporada \(c.season)").font(.headline).foregroundStyle(Theme.ink)
                HStack(spacing: 10) {
                    ForEach(Sponsor.all) { s in
                        Button { store.update(slot) { $0.chooseSponsor(s.id) } } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(s.name).font(.subheadline.bold()).foregroundStyle(Theme.ink)
                                Text("\(Career.money(s.perWin)) por victoria").font(.caption).foregroundStyle(Theme.accent2)
                                Text(s.goalText).font(.caption2).foregroundStyle(Theme.muted)
                                Text("Bonus: \(Career.money(s.bonus))").font(.caption2.bold()).foregroundStyle(Theme.accent)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(10)
                            .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.05)))
                            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.1)))
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .glass()
        case .seasonEnd:
            infoCard(title: "Temporada \(c.season) terminada", text: "Ranking actual: n.º \(c.rank(of: "me")). Cierra la temporada para cobrar el patrocinio y empezar la siguiente.",
                     button: "Cerrar temporada") { summary = store.update(slot) { $0.endSeason() } }
        case .arcadeDone:
            let r = c.history.last?.reached
            infoCard(title: r == .W ? "¡Campeón!" : "Torneo terminado", text: "\(c.calendar[0].name): \(r?.name ?? "—").",
                     button: "Salir", action: onExit)
        case .notInvited(let def):
            infoCard(title: def.name, text: "Solo los 8 mejores del ranking juegan las Finales del Tour.", button: "Siguiente torneo") {
                store.update(slot) { $0.nextEvent() }
            }
        case .eventDone(let def):
            let mine = c.event?.results["me"]
            infoCard(title: def.name, text: "Tu resultado: \(mine?.name ?? "—")." + (c.arcade ? "" : " Premio: \(Career.money((mine?.prize ?? 0) * def.tier.mult))."),
                     button: c.arcade ? "Ver resultado" : "Siguiente torneo") { store.update(slot) { $0.nextEvent() } }
        case .simulate(let def):
            infoCard(title: def.name, text: "Se juegan el resto de partidos de la ronda.", button: "Simular ronda") { store.update(slot) { $0.simulateRound() } }
        case .match(let def, let opp, let race, let round, _):
            matchCard(def: def, opp: opp, race: race, round: round)
        }
    }

    private func infoCard(title: String, text: String, button: String, action: @escaping () -> Void) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.title3.weight(.semibold)).foregroundStyle(Theme.ink)
            Text(text).font(.subheadline).foregroundStyle(Theme.muted)
            Button(button, action: action).buttonStyle(PrimaryButton())
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .glass()
    }

    private func matchCard(def: EventDef, opp: String, race: Int, round: String) -> some View {
        let o = c.player(opp)
        let live = c.live?.opp == opp ? c.live : nil
        return VStack(spacing: 10) {
            HStack {
                TierBadge(tier: def.tier)
                Text("\(def.name) · \(def.city)").font(.caption.bold()).foregroundStyle(Theme.ink)
                Spacer()
                Text(def.mode.shortTitle).font(.caption).foregroundStyle(Theme.muted)
            }
            HStack(spacing: 14) {
                VStack(spacing: 4) {
                    AvatarView(id: c.me.avatar, size: 58)
                    Text(c.me.name).font(.subheadline.bold()).foregroundStyle(Theme.ink).lineLimit(1)
                    Text(c.arcade ? " " : "Media \(c.overall)").font(.caption2).foregroundStyle(Theme.muted)
                }
                .frame(maxWidth: .infinity)
                VStack(spacing: 2) {
                    Text(round.uppercased()).font(.caption2.weight(.semibold)).foregroundStyle(Theme.accent)
                    Text(live.map { "\($0.me) – \($0.them)" } ?? "VS").font(.system(size: 30, weight: .bold)).foregroundStyle(Theme.ink)
                    Text("Al mejor de \(race * 2 - 1)").font(.caption2).foregroundStyle(Theme.muted)
                }
                VStack(spacing: 4) {
                    Text(o?.country ?? "🎱").font(.system(size: 40)).frame(width: 58, height: 58)
                        .background(Circle().fill(Color.white.opacity(0.06)))
                    Text(o?.name ?? "?").font(.subheadline.bold()).foregroundStyle(Theme.ink).lineLimit(1)
                    Text(o.map { "Media \(Career.ovr(of: $0))" + (opp == c.rival ? " · Rival" : "") } ?? "").font(.caption2)
                        .foregroundStyle(opp == c.rival ? Theme.danger : Theme.muted)
                }
                .frame(maxWidth: .infinity)
            }
            if let h = c.stats.h2h[opp] {
                Text("Cara a cara: \(h[0]) – \(h[1])").font(.caption2).foregroundStyle(Theme.muted)
            }
            HStack {
                Button("Retirarse") { confirmWithdraw = true }.buttonStyle(SecondaryButton())
                Spacer()
                Button(live == nil ? "Jugar partido" : "Reanudar partido", action: onPlay).buttonStyle(PrimaryButton(big: true))
            }
        }
        .glass(highlight: true)
    }

    // MARK: Jugador
    private var playerTab: some View {
        let m = c.mods
        return HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text("ATRIBUTOS").font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
                    Spacer()
                    Text(c.me.points > 0 ? "\(c.me.points) puntos para repartir" : "Gana partidos para subir de nivel")
                        .font(.caption.bold()).foregroundStyle(c.me.points > 0 ? Theme.accent : Theme.muted)
                }
                ForEach(Attr.allCases) { a in
                    let v = c.me.attrs[a] ?? 50
                    HStack(spacing: 10) {
                        VStack(alignment: .leading, spacing: 1) {
                            Text(a.name).font(.subheadline.bold()).foregroundStyle(Theme.ink)
                            Text(a.hint).font(.caption2).foregroundStyle(Theme.muted)
                        }
                        .frame(width: 170, alignment: .leading)
                        GeometryReader { g in
                            ZStack(alignment: .leading) {
                                Capsule().fill(Color.white.opacity(0.08))
                                Capsule().fill(LinearGradient(colors: [Theme.accent2, Theme.accent], startPoint: .leading, endPoint: .trailing))
                                    .frame(width: g.size.width * Double(v) / 99)
                            }
                        }
                        .frame(height: 8)
                        Text("\(v)").font(.headline.monospacedDigit().weight(.semibold)).foregroundStyle(Theme.ink).frame(width: 30)
                        Button { store.update(slot) { $0.spend(a) } } label: {
                            Image(systemName: "plus").font(.caption.bold())
                                .frame(width: 28, height: 28)
                                .background(Circle().fill(c.me.points > 0 ? Theme.accent : Color.white.opacity(0.06)))
                                .foregroundStyle(c.me.points > 0 ? Color.black : Theme.muted)
                        }
                        .buttonStyle(.plain)
                        .disabled(c.me.points == 0 || v >= 99)
                    }
                }
                Text("En tus partidos: potencia máxima \(Int(m.powerMax * 100)) % · efecto hasta \(Int(m.spinMax * 100)) % · temblor ±\(String(format: "%.2f", m.aimSigma * 180 / .pi))° · reloj \(m.clockBonus >= 0 ? "+" : "")\(m.clockBonus) s · guía \(guideText(m)).")
                    .font(.caption2).foregroundStyle(Theme.muted)
            }
            .glass()
            VStack(alignment: .leading, spacing: 8) {
                Text("ESTADÍSTICAS").font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
                stat("Partidos", "\(c.stats.won) / \(c.stats.played)")
                stat("Frames", "\(c.stats.framesFor) – \(c.stats.framesAgainst)")
                stat("Títulos", "\(c.stats.titles)")
                stat("Mejor ranking", c.stats.bestRank.map { "n.º \($0)" } ?? "—")
                if c.tour == .snooker { stat("Mejor tacada", "\(c.stats.highestBreak)") }
                stat("Nivel", "\(c.me.level) (\(c.me.xp)/\(c.me.level * Career.xpPerLevel) XP)")
                if let r = c.rival, let p = c.player(r) {
                    let h = c.stats.h2h[r] ?? [0, 0]
                    stat("Gran rival", "\(p.country) \(p.name) (\(h[0])–\(h[1]))")
                }
            }
            .frame(width: 250)
            .glass()
        }
    }

    private func guideText(_ m: PlayerMods) -> String {
        switch m.guideCap {
        case "basic": return "básica"
        case "physics": return "física completa"
        default: return "extendida, \(m.bounceCap) rebote\(m.bounceCap > 1 ? "s" : "")"
        }
    }

    private func stat(_ l: String, _ v: String) -> some View {
        HStack {
            Text(l).font(.caption).foregroundStyle(Theme.muted)
            Spacer()
            Text(v).font(.caption.bold()).foregroundStyle(Theme.ink).lineLimit(1)
        }
    }

    // MARK: Calendario
    private var calendarTab: some View {
        VStack(spacing: 6) {
            ForEach(Array(c.calendar.enumerated()), id: \.offset) { i, def in
                let h = c.history.last { $0.season == c.season && $0.event == def.name }
                HStack(spacing: 10) {
                    Text("\(i + 1)").font(.caption.monospacedDigit().bold()).foregroundStyle(Theme.muted).frame(width: 18)
                    TierBadge(tier: def.tier).frame(width: 110, alignment: .leading)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(def.name).font(.subheadline.bold()).foregroundStyle(Theme.ink)
                        Text("\(def.mode.shortTitle) · \(def.city) · \(def.size) jugadores").font(.caption2).foregroundStyle(Theme.muted)
                    }
                    Spacer()
                    if i == c.eventIdx { Text("AHORA").font(.caption2.weight(.semibold)).foregroundStyle(Theme.accent) }
                    else if i < c.eventIdx {
                        Text(h?.reached?.name ?? "—").font(.caption.bold()).foregroundStyle(Theme.reached(h?.reached))
                        if let h, h.prize > 0 { Text(Career.money(h.prize)).font(.caption2).foregroundStyle(Theme.muted) }
                    } else {
                        Text("\(def.tier.mult * Reached.W.points) pts").font(.caption2).foregroundStyle(Theme.muted)
                    }
                }
                .glass(highlight: i == c.eventIdx, padding: 10)
            }
        }
    }

    // MARK: Ranking
    private var rankingTab: some View {
        VStack(spacing: 4) {
            ForEach(Array(c.standings().enumerated()), id: \.element.id) { i, p in
                let me = p.id == "me"
                HStack(spacing: 10) {
                    Text("\(i + 1)").font(.caption.monospacedDigit().weight(.semibold)).foregroundStyle(i < 8 ? Theme.accent : Theme.muted).frame(width: 24)
                    Text(p.country)
                    Text(me ? c.me.name : p.name).font(.subheadline.weight(me ? .heavy : .medium)).foregroundStyle(me ? Theme.accent : Theme.ink)
                    if p.id == c.rival { Text("RIVAL").font(.system(size: 9, weight: .semibold)).foregroundStyle(Theme.danger) }
                    Spacer()
                    if !c.arcade { Text("\(p.total) pts").font(.caption.monospacedDigit()).foregroundStyle(Theme.muted) }
                    Text("\(me && !c.arcade ? c.overall : Career.ovr(of: p))").font(.caption.monospacedDigit().bold()).foregroundStyle(Theme.ink).frame(width: 28)
                }
                .padding(.horizontal, 12).padding(.vertical, 6)
                .background(RoundedRectangle(cornerRadius: 10).fill(me ? Theme.accent.opacity(0.12) : Color.white.opacity(i % 2 == 0 ? 0.04 : 0.02)))
            }
            if !c.arcade {
                Text("Puntos de las dos últimas temporadas. Los 16 primeros entran directos en Majors y Mundial; los 8 primeros, en las Finales.")
                    .font(.caption2).foregroundStyle(Theme.muted).padding(.top, 6)
            }
        }
    }

    // MARK: Vitrina
    private var trophiesTab: some View {
        VStack(alignment: .leading, spacing: 12) {
            if c.trophies.isEmpty {
                Text("Todavía no hay trofeos. Gana un torneo para estrenar la vitrina.").font(.subheadline).foregroundStyle(Theme.muted)
                    .frame(maxWidth: .infinity).glass()
            } else {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 10)], spacing: 10) {
                    ForEach(c.trophies) { t in
                        VStack(spacing: 4) {
                            Text(t.tier == .world ? "🏆" : t.tier == .major ? "🥇" : "🏅").font(.system(size: 34))
                            Text(t.event).font(.caption.bold()).foregroundStyle(Theme.ink).multilineTextAlignment(.center)
                            Text("Temporada \(t.season)").font(.caption2).foregroundStyle(Theme.muted)
                        }
                        .frame(maxWidth: .infinity)
                        .glass(highlight: t.tier == .world, padding: 10)
                    }
                }
            }
            Text("HISTORIAL").font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
            ForEach(c.history.reversed()) { h in
                HStack {
                    Text("T\(h.season)").font(.caption2.bold()).foregroundStyle(Theme.muted).frame(width: 26)
                    Text(h.event).font(.caption).foregroundStyle(Theme.ink)
                    Spacer()
                    Text(h.reached?.name ?? "—").font(.caption.bold()).foregroundStyle(Theme.reached(h.reached))
                    Text("\(h.points) pts").font(.caption2).foregroundStyle(Theme.muted).frame(width: 60, alignment: .trailing)
                }
            }
        }
    }

    // MARK: Tienda
    private var shopTab: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Gasta tus premios en equipo. Lo que compres queda desbloqueado para todos los modos.")
                .font(.caption).foregroundStyle(Theme.muted)
            ForEach(ShopItem.all) { item in
                let owned = store.unlocks.contains(item.id)
                HStack(spacing: 12) {
                    Image(systemName: item.kind == "table" ? "rectangle.fill" : item.kind == "ball" ? "circle.fill" : "line.diagonal")
                        .font(.title2).foregroundStyle(Theme.accent).frame(width: 40)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.name).font(.subheadline.bold()).foregroundStyle(Theme.ink)
                        Text(item.kind == "table" ? "Mesa" : "Solo en la versión web por ahora").font(.caption2).foregroundStyle(Theme.muted)
                    }
                    Spacer()
                    if owned {
                        Label("Tuyo", systemImage: "checkmark.seal.fill").font(.caption.bold()).foregroundStyle(Theme.accent2)
                    } else {
                        Button(Career.money(item.price)) { _ = store.update(slot) { $0.buy(item.id, owned: store.unlocks) } }
                            .buttonStyle(PrimaryButton())
                            .disabled(c.money < item.price)
                            .opacity(c.money < item.price ? 0.5 : 1)
                    }
                }
                .glass(padding: 10)
            }
            Text("Trofeos especiales: ganar el Mundial desbloquea las Bolas de Oro y ganar las Finales del Tour, el Taco del Campeón.")
                .font(.caption2).foregroundStyle(Theme.muted)
        }
    }
}

// MARK: - Cuadro

struct BracketView: View {
    var career: Career
    var event: Career.Event
    var def: EventDef

    var body: some View {
        let names = Career.roundNames(def.size)
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(alignment: .center, spacing: 10) {
                ForEach(0..<names.count, id: \.self) { r in
                    VStack(spacing: 6) {
                        Text(names[r].uppercased()).font(.system(size: 9, weight: .semibold)).foregroundStyle(r == event.round ? Theme.accent : Theme.muted)
                        if r < event.rounds.count {
                            ForEach(Array(event.rounds[r].enumerated()), id: \.offset) { _, m in matchBox(m) }
                        } else {
                            ForEach(0..<(def.size >> (r + 1)), id: \.self) { _ in matchBox(nil) }
                        }
                    }
                    .frame(maxHeight: .infinity)
                }
            }
        }
    }

    private func matchBox(_ m: Career.Match?) -> some View {
        VStack(spacing: 0) {
            row(m?.a, score: m?.w == nil ? nil : m?.sa, won: m?.w != nil && m?.w == m?.a)
            Divider().overlay(Color.white.opacity(0.08))
            row(m?.b, score: m?.w == nil ? nil : m?.sb, won: m?.w != nil && m?.w == m?.b)
        }
        .frame(width: 128)
        .background(RoundedRectangle(cornerRadius: 7).fill(Color.white.opacity(0.05)))
        .overlay(RoundedRectangle(cornerRadius: 7).stroke(m?.a == "me" || m?.b == "me" ? Theme.accent : Color.white.opacity(0.08)))
    }

    private func row(_ id: String?, score: Int?, won: Bool) -> some View {
        HStack(spacing: 4) {
            Text(id.map { career.displayName($0) } ?? "—").font(.system(size: 10, weight: id == "me" ? .heavy : won ? .bold : .regular))
                .foregroundStyle(id == "me" ? Theme.accent : won ? Theme.ink : Theme.muted).lineLimit(1)
            Spacer(minLength: 2)
            if let score { Text("\(score)").font(.system(size: 10, weight: .bold).monospacedDigit()).foregroundStyle(won ? Theme.ink : Theme.muted) }
        }
        .padding(.horizontal, 6).padding(.vertical, 3)
    }
}
