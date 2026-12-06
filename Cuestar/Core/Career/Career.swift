import Foundation

// Modo carrera y torneos arcade: circuito, calendario, cuadros, ranking, premios,
// patrocinadores, noticias y progresión del jugador. Misma lógica que web/src/career.js.
// Todo es Codable para guardarlo tal cual en disco.

enum Tier: String, Codable, CaseIterable {
    case challenger, open, major, world, finals
    var name: String {
        switch self {
        case .challenger: return "Challenger"
        case .open: return "Open"
        case .major: return "Major"
        case .world: return "Mundial"
        case .finals: return "Finales del Tour"
        }
    }
    var mult: Int {
        switch self {
        case .challenger: return 1
        case .open: return 2
        case .major: return 4
        case .world: return 8
        case .finals: return 3
        }
    }
}

enum Reached: String, Codable {
    case W, F, SF, QF, R16, Q, RET
    var name: String {
        switch self {
        case .W: return "Campeón"
        case .F: return "Finalista"
        case .SF: return "Semifinal"
        case .QF: return "Cuartos"
        case .R16: return "Octavos"
        case .Q: return "Previa"
        case .RET: return "Retirado"
        }
    }
    var points: Int {
        switch self {
        case .W: return 1000
        case .F: return 600
        case .SF: return 360
        case .QF: return 180
        case .R16: return 90
        case .Q, .RET: return 0
        }
    }
    var prize: Int {
        switch self {
        case .W: return 5000
        case .F: return 2500
        case .SF: return 1200
        case .QF: return 600
        case .R16: return 300
        case .Q, .RET: return 0
        }
    }
}

enum Tour: String, Codable { case pool, snooker }

enum MatchLength: String, Codable, CaseIterable, Identifiable {
    case short, normal, long
    var id: String { rawValue }
    var title: String {
        switch self {
        case .short: return "Corta"
        case .normal: return "Normal"
        case .long: return "Larga"
        }
    }
    var race: [Int] {
        switch self {
        case .short: return [1, 1, 1, 2]
        case .normal: return [1, 2, 2, 3]
        case .long: return [2, 3, 3, 4]
        }
    }
}

struct EventDef: Codable, Hashable, Identifiable {
    var id: String
    var name: String
    var mode: GameMode
    var tier: Tier
    var size: Int
    var city: String
}

enum Calendars {
    static let pool: [EventDef] = [
        EventDef(id: "pradera", name: "Abierto de la Pradera", mode: .eightBall, tier: .challenger, size: 16, city: "Valladolid"),
        EventDef(id: "primavera9", name: "Copa 9 Bolas de Primavera", mode: .nineBall, tier: .open, size: 16, city: "Lisboa"),
        EventDef(id: "heymasters", name: "Masters de Heyball", mode: .heyball, tier: .open, size: 16, city: "Qingdao"),
        EventDef(id: "clasico8", name: "Clásico del 8", mode: .eightBall, tier: .major, size: 16, city: "Las Vegas"),
        EventDef(id: "desafio9", name: "Desafío Nueve", mode: .nineBall, tier: .challenger, size: 16, city: "Manila"),
        EventDef(id: "otono", name: "Gran Premio de Otoño", mode: .eightBall, tier: .open, size: 16, city: "Viena"),
        EventDef(id: "heycopa", name: "Gran Copa de Heyball", mode: .heyball, tier: .major, size: 16, city: "Shanghái"),
        EventDef(id: "mundial9", name: "Campeonato del Mundo", mode: .nineBall, tier: .world, size: 16, city: "Doha"),
        EventDef(id: "finales", name: "Finales del Tour", mode: .eightBall, tier: .finals, size: 8, city: "Londres"),
    ]
    static let snooker: [EventDef] = [
        EventDef(id: "madriguera", name: "Clásico de la Madriguera", mode: .snooker6, tier: .challenger, size: 16, city: "Sheffield"),
        EventDef(id: "altas", name: "Open de las Tierras Altas", mode: .snooker6, tier: .open, size: 16, city: "Glasgow"),
        EventDef(id: "norte", name: "Trofeo del Norte", mode: .snooker6, tier: .open, size: 16, city: "Leeds"),
        EventDef(id: "masters", name: "Masters de Invierno", mode: .snooker15, tier: .major, size: 16, city: "Londres"),
        EventDef(id: "seisrojas", name: "Copa de las Seis Rojas", mode: .snooker6, tier: .challenger, size: 16, city: "Bangkok"),
        EventDef(id: "dorado", name: "Gran Premio Dorado", mode: .snooker6, tier: .open, size: 16, city: "Berlín"),
        EventDef(id: "internacional", name: "Campeonato Internacional", mode: .snooker15, tier: .major, size: 16, city: "Pekín"),
        EventDef(id: "mundial", name: "Campeonato del Mundo", mode: .snooker15, tier: .world, size: 16, city: "Sheffield"),
        EventDef(id: "finales", name: "Finales del Tour", mode: .snooker6, tier: .finals, size: 8, city: "Manchester"),
    ]
    static func of(_ t: Tour) -> [EventDef] { t == .snooker ? snooker : pool }
    static func custom(_ mode: GameMode, size: Int) -> EventDef {
        EventDef(id: "custom", name: "Torneo personalizado", mode: mode, tier: .open, size: size, city: "Tu club")
    }
}

struct Sponsor: Identifiable {
    enum Goal { case semis(Int), rank(Int), titles(Int) }
    var id: String, name: String, perWin: Int, goal: Goal, bonus: Int
    var goalText: String {
        switch goal {
        case .semis(let n): return "Llegar a \(n) semifinales"
        case .rank(let n): return "Acabar la temporada entre los \(n) primeros"
        case .titles(let n): return n == 1 ? "Ganar un torneo" : "Ganar \(n) torneos"
        }
    }
    static let all: [Sponsor] = [
        Sponsor(id: "tiza", name: "Tizas Pradera", perWin: 400, goal: .semis(2), bonus: 8000),
        Sponsor(id: "topo", name: "Bebidas Topo", perWin: 250, goal: .rank(16), bonus: 15000),
        Sponsor(id: "madriguera", name: "Seguros Madriguera", perWin: 150, goal: .titles(1), bonus: 25000),
    ]
}

struct ShopItem: Identifiable {
    var id: String, kind: String, name: String, price: Int
    static let all: [ShopItem] = [
        ShopItem(id: "cue:cobra", kind: "cue", name: "Taco Cobra", price: 15000),
        ShopItem(id: "ball:galaxy", kind: "ball", name: "Bolas Galaxia", price: 25000),
        ShopItem(id: "table:terciopelo-real", kind: "table", name: "Mesa Terciopelo real", price: 40000),
    ]
    static let trophyUnlocks: [Tier: String] = [.world: "ball:gold", .finals: "cue:champion"]
}

enum Attr: String, Codable, CaseIterable, Identifiable {
    case precision, power, spin, vision, nerve
    var id: String { rawValue }
    var name: String {
        switch self {
        case .precision: return "Precisión"
        case .power: return "Potencia"
        case .spin: return "Efecto"
        case .vision: return "Visión"
        case .nerve: return "Temple"
        }
    }
    var hint: String {
        switch self {
        case .precision: return "Menos temblor al apuntar"
        case .power: return "Golpe máximo más fuerte"
        case .spin: return "Más margen para golpear fuera del centro"
        case .vision: return "Guía más larga y con más rebotes"
        case .nerve: return "Más segundos en el reloj de tiro"
        }
    }
}

/// Cómo cambian los atributos la partida (solo en la carrera).
struct PlayerMods: Equatable {
    var powerMax: Double
    var spinMax: Double
    var aimSigma: Double      // radianes
    var clockBonus: Int
    var guideCap: String   // basic, extended, physics (GuideMode en la app)
    var bounceCap: Int
}

enum ArcadeLevel: String, Codable, CaseIterable, Identifiable {
    case easy, normal, hard, legend
    var id: String { rawValue }
    var title: String {
        switch self {
        case .easy: return "Fácil"
        case .normal: return "Normal"
        case .hard: return "Difícil"
        case .legend: return "Leyenda"
        }
    }
    var range: ClosedRange<Double> {
        switch self {
        case .easy: return 1290...1520
        case .normal: return 1440...1720
        case .hard: return 1600...1880
        case .legend: return 1760...1980
        }
    }
}

struct RosterEntry {
    var id: String, name: String, nickname: String, country: String, discipline: String, level: String
    var noise: Double, aggression: Double, power: Double, speed: Double
}

struct Career: Codable {
    struct Me: Codable {
        var name: String
        var country: String
        var avatar: String
        var attrs: [Attr: Int]
        var xp: Int = 0
        var level: Int = 1
        var points: Int = 0
    }
    struct TourPlayer: Codable, Identifiable {
        var id: String
        var name: String
        var nickname: String
        var country: String
        var rating: Double
        var ai: AIProfile?
        var pts: [Int] = [0, 0]
        var total: Int { pts[0] + pts[1] }
    }
    struct Match: Codable {
        var a: String, b: String
        var sa = 0, sb = 0
        var w: String?
    }
    struct Event: Codable {
        var idx: Int
        var season: Int
        var entrants: [String]
        var rounds: [[Match]]
        var round = 0
        var qualifierOpp: String?
        var qualifierDone = false
        var invited = true
        var done = false
        var withdrew = false
        var results: [String: Reached] = [:]
    }
    struct Live: Codable { var opp: String; var qualifier: Bool; var me = 0; var them = 0; var race: Int; var highestBreak = 0 }
    struct News: Codable, Identifiable {
        var id = UUID()
        var season: Int, event: String, text: String, kind: String
    }
    struct Trophy: Codable, Identifiable { var id = UUID(); var season: Int, event: String, tier: Tier, mode: GameMode }
    struct HistoryItem: Codable, Identifiable {
        var id = UUID()
        var season: Int, event: String, tier: Tier, mode: GameMode, reached: Reached?, prize: Int, points: Int
    }
    struct Stats: Codable {
        var played = 0, won = 0, framesFor = 0, framesAgainst = 0, highestBreak = 0, titles = 0
        var bestRank: Int?
        var h2h: [String: [Int]] = [:]  // id -> [ganados, perdidos]
    }

    var arcade = false
    var seed: UInt32
    var tour: Tour
    var length: MatchLength
    var level: ArcadeLevel = .normal
    var customCalendar: [EventDef]?
    var me: Me
    var season = 1
    var eventIdx = 0
    var money = 0
    var sponsor: String?
    var players: [TourPlayer] = []
    var event: Event?
    var news: [News] = []
    var trophies: [Trophy] = []
    var history: [HistoryItem] = []
    var live: Live?
    var stats = Stats()
    var semisThisSeason = 0
    var titlesThisSeason = 0
    var rival: String?
    /// Desbloqueos nuevos que la app debe guardar (fuera de la carrera).
    var pendingUnlocks: [String] = []
    /// Cajas ganadas que la app debe sumar ("tipo|motivo"). Opcional para leer partidas guardadas antiguas.
    var pendingCrates: [String]? = nil

    static let startAttrs: [Attr: Int] = [.precision: 52, .power: 58, .spin: 48, .vision: 50, .nerve: 50]
    static let xpPerLevel = 300
    static func ratingFromOvr(_ o: Int) -> Double { 1250 + Double(o - 40) * 12.4 }
    static func ovr(of p: TourPlayer) -> Int { max(1, min(99, Int((40 + (p.rating - 1250) / 12.4).rounded()))) }

    // MARK: - Azar reproducible
    private mutating func rnd() -> Double {
        seed = seed &* 1664525 &+ 1013904223
        return Double(seed) / 4294967296
    }
    private mutating func pick<T>(_ a: [T]) -> T { a[min(a.count - 1, Int(rnd() * Double(a.count)))] }
    private mutating func shuffled<T>(_ a: [T]) -> [T] { a.map { (rnd(), $0) }.sorted { $0.0 < $1.0 }.map { $0.1 } }

    private static let first = ["Tomás", "Iker", "Lars", "Mateo", "Yusuf", "Kenji", "Rafa", "Oliver", "Bruno", "Nico", "Hugo", "Andrés", "Samir", "Piotr", "Dario", "Callum", "Jonas", "Felipe", "Ruan", "Aleks", "Luca", "Marco", "Ivo", "Tariq", "Wen", "Diego", "Elias", "Joel"]
    private static let last = ["Ribera", "Varga", "Lindqvist", "Okafor", "Takeda", "Moreau", "Kowalczyk", "Brennan", "Castell", "Duarte", "Haugen", "Petrov", "Salgado", "Novak", "Ferreira", "McAllan", "Vos", "Quintero", "Aydin", "Larsen", "Bianchi", "Esposito", "Zhou", "Mbeki", "Navarro", "Olsen", "Pacheco", "Roux"]
    private static let flags = ["🇪🇸", "🇬🇧", "🇺🇸", "🇩🇪", "🇫🇷", "🇮🇹", "🇵🇱", "🇳🇱", "🇧🇪", "🇳🇴", "🇸🇪", "🇵🇹", "🇲🇽", "🇦🇷", "🇨🇳", "🇯🇵", "🇵🇭", "🇹🇭", "🇮🇪", "🇦🇺", "🇹🇷", "🇿🇦"]
    private static let nicks = ["El Metódico", "Mano de Seda", "El Relámpago", "La Muralla", "El Calculador", "Tiza Fina", "El Zurdo", "El Silencioso", "", "", "", ""]
    private static let levelRating: [String: Double] = ["easy": 1300, "medium": 1500, "hard": 1700, "pro": 1880]

    // MARK: - Creación
    init(name: String, country: String, avatar: String, tour: Tour, length: MatchLength, roster: [RosterEntry], seed: UInt32? = nil) {
        self.seed = seed ?? UInt32(truncatingIfNeeded: Int(Date().timeIntervalSince1970 * 1000))
        self.tour = tour
        self.length = length
        self.me = Me(name: String(name.prefix(16)), country: country, avatar: avatar, attrs: Career.startAttrs)
        let ok = tour == .snooker ? ["snooker", "all"] : ["pool", "heyball", "all"]
        for r in roster where ok.contains(r.discipline) {
            players.append(TourPlayer(id: r.id, name: r.name, nickname: r.nickname, country: r.country,
                                      rating: Career.levelRating[r.level] ?? 1500,
                                      ai: AIProfile(noise: r.noise, level: AIDifficulty(rawValue: r.level) ?? .medium, aggression: r.aggression, power: r.power, speed: r.speed)))
        }
        fillGenerated(upTo: 31, range: 1340...1740)
        for i in players.indices {
            let k = max(0, (players[i].rating - 1250) / 650)
            players[i].pts[0] = Int(((k * k * 9000 + rnd() * 600) / 10).rounded()) * 10
        }
        players.append(TourPlayer(id: "me", name: me.name, nickname: "", country: country, rating: Career.ratingFromOvr(overall)))
        let pool = players.filter { $0.id != "me" && $0.rating > 1420 && $0.rating < 1620 }
        rival = (pool.isEmpty ? players[0] : pick(pool)).id
        addNews("\(country) \(me.name) debuta en el circuito profesional de \(tour == .snooker ? "snooker" : "pool"). Su gran rival: \(player(rival!)?.name ?? "").", "story")
        stats.bestRank = rank(of: "me")
    }

    /// Torneo arcade: un solo torneo con rivales del nivel elegido.
    init(arcade def: EventDef, level: ArcadeLevel, length: MatchLength, name: String, country: String, avatar: String, roster: [RosterEntry], seed: UInt32? = nil) {
        self.seed = seed ?? UInt32(truncatingIfNeeded: Int(Date().timeIntervalSince1970 * 1000))
        self.arcade = true
        self.tour = def.mode.isSnooker ? .snooker : .pool
        self.length = length
        self.level = level
        self.customCalendar = [def]
        self.me = Me(name: String(name.prefix(16)), country: country, avatar: avatar, attrs: Career.startAttrs)
        let r = level.range
        let disc = def.mode == .heyball ? ["heyball", "pool", "all"] : def.mode.isSnooker ? ["snooker", "all"] : ["pool", "all"]
        var cands = roster.filter { disc.contains($0.discipline) }
            .map { ($0, Career.levelRating[$0.level] ?? 1500) }
            .filter { $0.1 >= r.lowerBound - 60 && $0.1 <= r.upperBound + 60 }
        cands = shuffled(cands)
        for (e, rating) in cands.prefix((def.size) / 2) {
            players.append(TourPlayer(id: e.id, name: e.name, nickname: e.nickname, country: e.country, rating: rating,
                                      ai: AIProfile(noise: e.noise, level: AIDifficulty(rawValue: e.level) ?? .medium, aggression: e.aggression, power: e.power, speed: e.speed)))
        }
        fillGenerated(upTo: def.size - 1, range: r)
        players.append(TourPlayer(id: "me", name: me.name, nickname: "", country: country, rating: (r.lowerBound + r.upperBound) / 2))
        addNews("\(def.name): \(def.size) jugadores, nivel \(level.title.lowercased()).", "story")
    }

    private mutating func fillGenerated(upTo n: Int, range: ClosedRange<Double>) {
        var used = Set(players.map(\.name))
        while players.count < n {
            let nm = "\(pick(Career.first)) \(pick(Career.last))"
            if used.contains(nm) { continue }
            used.insert(nm)
            let rating = (range.lowerBound + rnd() * (range.upperBound - range.lowerBound)).rounded()
            players.append(TourPlayer(id: "g\(players.count)", name: nm, nickname: pick(Career.nicks), country: pick(Career.flags), rating: rating))
        }
    }

    // MARK: - Consultas
    var calendar: [EventDef] { customCalendar ?? Calendars.of(tour) }
    var currentDef: EventDef? { eventIdx < calendar.count ? calendar[eventIdx] : nil }
    func player(_ id: String) -> TourPlayer? { players.first { $0.id == id } }
    func displayName(_ id: String) -> String { id == "me" ? me.name : (player(id)?.name ?? "?") }
    var overall: Int { Int((Double(me.attrs.values.reduce(0, +)) / Double(Attr.allCases.count)).rounded()) }
    func standings() -> [TourPlayer] {
        players.sorted { $0.total != $1.total ? $0.total > $1.total : $0.rating > $1.rating }
    }
    func rank(of id: String) -> Int { (standings().firstIndex { $0.id == id } ?? players.count - 1) + 1 }

    static func roundNames(_ size: Int) -> [String] { size == 16 ? ["Octavos", "Cuartos", "Semifinal", "Final"] : ["Cuartos", "Semifinal", "Final"] }
    private static func reachedKey(_ size: Int, _ round: Int) -> Reached { (size == 16 ? [Reached.R16, .QF, .SF, .F] : [.QF, .SF, .F])[round] }

    func raceTo(_ def: EventDef, round: Int, qualifier: Bool = false) -> Int {
        if qualifier { return 1 }
        let total = def.size == 16 ? 4 : 3
        var r = length.race[round + (4 - total)]
        if def.tier == .world && round >= total - 2 { r += 1 }
        if def.mode == .snooker15 { r = max(1, r - 1) }
        return r
    }

    var mods: PlayerMods {
        let a = me.attrs
        let v = a[.vision] ?? 50
        let (g, b): (String, Int) = v < 56 ? ("basic", 0) : v < 70 ? ("extended", 1) : v < 84 ? ("extended", 2) : v < 94 ? ("extended", 3) : ("physics", 3)
        return PlayerMods(powerMax: 0.72 + 0.28 * Double(a[.power] ?? 50) / 99,
                          spinMax: 0.45 + 0.55 * Double(a[.spin] ?? 50) / 99,
                          aimSigma: pow(Double(99 - (a[.precision] ?? 50)) / 49, 1.6) * 0.0045,
                          clockBonus: Int((Double((a[.nerve] ?? 50) - 50) / 5).rounded()),
                          guideCap: g, bounceCap: b)
    }

    // MARK: - Progresión
    mutating func gainXP(_ xp: Int) {
        me.xp += xp
        var ups = 0
        while me.xp >= me.level * Career.xpPerLevel { me.xp -= me.level * Career.xpPerLevel; me.level += 1; me.points += 3; ups += 1 }
        if ups > 0 { addNews("\(me.name) sube a nivel \(me.level): tiene \(me.points) puntos de mejora.", "level") }
        if ups > 0 && !arcade { for _ in 0..<ups { award(.bronze, "Nivel \(me.level)") } }
        syncMyRating()
    }
    @discardableResult mutating func spend(_ a: Attr) -> Bool {
        guard me.points > 0, (me.attrs[a] ?? 0) < 99 else { return false }
        me.attrs[a, default: 50] += 1
        me.points -= 1
        syncMyRating()
        return true
    }
    private mutating func syncMyRating() {
        guard !arcade, let i = players.firstIndex(where: { $0.id == "me" }) else { return }
        players[i].rating = Career.ratingFromOvr(overall)
    }

    private mutating func addNews(_ text: String, _ kind: String = "info") {
        news.insert(News(season: season, event: currentDef?.name ?? "", text: text, kind: kind), at: 0)
        if news.count > 60 { news.removeLast(news.count - 60) }
    }

    // MARK: - Flujo
    enum Action {
        case sponsor, seasonEnd, arcadeDone
        case notInvited(EventDef), eventDone(EventDef), simulate(EventDef)
        case match(def: EventDef, opp: String, race: Int, round: String, qualifier: Bool)
    }

    mutating func nextAction() -> Action {
        if !arcade && sponsor == nil && eventIdx == 0 && event == nil { return .sponsor }
        guard let def = currentDef else { return arcade ? .arcadeDone : .seasonEnd }
        let ev = prepareEvent()
        if !ev.invited { return .notInvited(def) }
        if let q = ev.qualifierOpp, !ev.qualifierDone {
            return .match(def: def, opp: q, race: raceTo(def, round: 0, qualifier: true), round: "Previa", qualifier: true)
        }
        if ev.done { return .eventDone(def) }
        if let m = ev.rounds[ev.round].first(where: { ($0.a == "me" || $0.b == "me") && $0.w == nil }) {
            return .match(def: def, opp: m.a == "me" ? m.b : m.a, race: raceTo(def, round: ev.round), round: Career.roundNames(def.size)[ev.round], qualifier: false)
        }
        return .simulate(def)
    }

    @discardableResult mutating func prepareEvent() -> Event {
        if let e = event, e.idx == eventIdx, e.season == season { return e }
        let def = currentDef!
        let rk = standings().map(\.id)
        let others = rk.filter { $0 != "me" }
        var entrants: [String]
        var qualifier: String?
        var invited = true
        if arcade {
            entrants = players.map(\.id)
        } else if def.tier == .finals {
            entrants = Array(rk.prefix(8))
            invited = entrants.contains("me")
        } else if def.tier == .major || def.tier == .world {
            entrants = Array(rk.prefix(16))
            if !entrants.contains("me") {
                qualifier = entrants[15]
                entrants = Array(entrants.prefix(15)) + ["me"]
            }
        } else {
            let top = def.tier == .open ? Array(others.prefix(4)) : []
            let rest = shuffled(others.enumerated().filter { !top.contains($0.element) && (def.tier == .open || $0.offset >= 12) }.map(\.element))
            entrants = ["me"] + top + Array(rest.prefix(def.size - 1 - top.count))
        }
        var seeded = entrants.sorted { (rk.firstIndex(of: $0) ?? 99) < (rk.firstIndex(of: $1) ?? 99) }
        if arcade { seeded = shuffled(seeded) }
        else if def.tier == .challenger || def.tier == .open { seeded = Array(seeded.prefix(4)) + shuffled(Array(seeded.dropFirst(4))) }
        let seeds = def.size == 16 ? [1, 16, 8, 9, 5, 12, 4, 13, 3, 14, 6, 11, 7, 10, 2, 15] : [1, 8, 4, 5, 3, 6, 2, 7]
        let order = seeds.map { seeded[$0 - 1] }
        var first: [Match] = []
        for i in stride(from: 0, to: order.count, by: 2) { first.append(Match(a: order[i], b: order[i + 1])) }
        event = Event(idx: eventIdx, season: season, entrants: entrants, rounds: [first], qualifierOpp: qualifier, invited: invited)
        if qualifier != nil { addNews("\(def.name): \(me.name) (n.º \(rank(of: "me"))) necesita ganar la previa para entrar en el cuadro.") }
        if !invited { addNews("\(def.name): solo los 8 mejores del ranking están invitados. \(me.name) lo verá desde casa.") }
        return event!
    }

    private mutating func simMatch(_ m: inout Match, race: Int) {
        let ra = player(m.a)?.rating ?? 1500, rb = player(m.b)?.rating ?? 1500
        let p = 1 / (1 + pow(10, -(ra - rb) / 400))
        while m.sa < race && m.sb < race { if rnd() < p { m.sa += 1 } else { m.sb += 1 } }
        m.w = m.sa > m.sb ? m.a : m.b
        let (wi, li) = m.w == m.a ? (m.a, m.b) : (m.b, m.a)
        if let w = player(wi), let l = player(li), l.rating - w.rating > 150 {
            addNews("Sorpresa: \(w.name) elimina a \(l.name) (\(max(m.sa, m.sb))-\(min(m.sa, m.sb))).", "upset")
        }
    }

    /// Empieza o reanuda el partido del jugador.
    mutating func startLive() -> (def: EventDef, opp: TourPlayer, live: Live, round: String)? {
        guard case let .match(def, opp, race, round, q) = nextAction(), let o = player(opp) else { return nil }
        if live == nil || live!.opp != opp || live!.qualifier != q { live = Live(opp: opp, qualifier: q, race: race) }
        return (def, o, live!, round)
    }

    func profile(of p: TourPlayer) -> AIProfile {
        if let ai = p.ai { return ai }
        let r = p.rating
        let curve: [(Double, Double)] = [(1250, 1.8), (1300, 1.6), (1500, 0.7), (1700, 0.32), (1900, 0.18), (2000, 0.15)]
        var noise = 0.15
        for i in 1..<curve.count where r <= curve[i].0 {
            let (r0, n0) = curve[i - 1], (r1, n1) = curve[i]
            noise = n0 + (n1 - n0) * max(0, (r - r0) / (r1 - r0)); break
        }
        let level: AIDifficulty = r < 1400 ? .easy : r < 1600 ? .medium : r < 1790 ? .hard : .pro
        return AIProfile(noise: noise, level: level, aggression: 0.55 + Double(Int(r) % 37) / 37 * 0.4)
    }

    /// Anota un frame. Devuelve si el partido ha terminado.
    mutating func recordFrame(won: Bool, highestBreak: Int = 0) -> (done: Bool, me: Int, them: Int) {
        guard var L = live else { return (false, 0, 0) }
        if won { L.me += 1 } else { L.them += 1 }
        L.highestBreak = max(L.highestBreak, highestBreak)
        live = L
        stats.framesFor += won ? 1 : 0
        stats.framesAgainst += won ? 0 : 1
        stats.highestBreak = max(stats.highestBreak, highestBreak)
        gainXP(won ? 45 : 15)
        return (L.me >= L.race || L.them >= L.race, L.me, L.them)
    }

    /// Cierra el partido del jugador y avanza el torneo.
    @discardableResult mutating func finishLive() -> (won: Bool, me: Int, them: Int)? {
        guard let L = live, event != nil, let def = currentDef else { return nil }
        let won = L.me > L.them
        let oppName = displayName(L.opp)
        live = nil
        stats.played += 1
        if won { stats.won += 1 }
        var h = stats.h2h[L.opp] ?? [0, 0]
        h[won ? 0 : 1] += 1
        stats.h2h[L.opp] = h
        gainXP(won ? 90 : 20)
        if won, !arcade, let s = Sponsor.all.first(where: { $0.id == sponsor }) { money += s.perWin }
        let rivalTxt = L.opp == rival ? " ante su gran rival" : ""
        if L.qualifier {
            event!.qualifierDone = true
            if won {
                addNews("\(me.name) supera la previa\(rivalTxt) (\(L.me)-\(L.them)) y entra en el \(def.name).")
            } else {
                addNews("\(oppName) gana la previa a \(me.name)\(rivalTxt) (\(L.them)-\(L.me)).")
                replaceMe(with: L.opp)
                event!.results["me"] = .Q
                simulateEvent()
            }
            return (won, L.me, L.them)
        }
        let r = event!.round
        if let i = event!.rounds[r].firstIndex(where: { ($0.a == "me" || $0.b == "me") && $0.w == nil }) {
            if event!.rounds[r][i].a == "me" { event!.rounds[r][i].sa = L.me; event!.rounds[r][i].sb = L.them }
            else { event!.rounds[r][i].sb = L.me; event!.rounds[r][i].sa = L.them }
            event!.rounds[r][i].w = won ? "me" : L.opp
        }
        let rn = Career.roundNames(def.size)[r].lowercased()
        addNews(won ? "\(me.name) gana a \(oppName)\(rivalTxt) (\(L.me)-\(L.them)) en \(rn) del \(def.name)."
                    : "\(oppName) elimina a \(me.name)\(rivalTxt) (\(L.them)-\(L.me)) en \(rn).", won ? "win" : "loss")
        advanceRound()
        if !won { simulateEvent() }
        return (won, L.me, L.them)
    }

    private mutating func replaceMe(with id: String) {
        guard event != nil else { return }
        for i in event!.rounds[0].indices {
            if event!.rounds[0][i].a == "me" { event!.rounds[0][i].a = id }
            if event!.rounds[0][i].b == "me" { event!.rounds[0][i].b = id }
        }
        event!.entrants = event!.entrants.map { $0 == "me" ? id : $0 }
    }

    private mutating func advanceRound() {
        guard var ev = event, let def = currentDef else { return }
        let r = ev.round
        if ev.rounds[r].contains(where: { $0.w == nil && ($0.a == "me" || $0.b == "me") }) { return }
        for i in ev.rounds[r].indices where ev.rounds[r][i].w == nil {
            var m = ev.rounds[r][i]
            simMatch(&m, race: raceTo(def, round: r))
            ev.rounds[r][i] = m
        }
        for m in ev.rounds[r] { ev.results[m.w == m.a ? m.b : m.a] = Career.reachedKey(def.size, r) }
        if ev.rounds[r].count == 1 {
            ev.results[ev.rounds[r][0].w!] = .W
            event = ev
            closeEvent()
            return
        }
        var next: [Match] = []
        for i in stride(from: 0, to: ev.rounds[r].count, by: 2) { next.append(Match(a: ev.rounds[r][i].w!, b: ev.rounds[r][i + 1].w!)) }
        ev.rounds.append(next)
        ev.round += 1
        event = ev
    }

    mutating func simulateRound() { advanceRound() }

    /// Simula lo que queda; si el jugador sigue vivo, se retira.
    mutating func simulateEvent() {
        prepareEvent()
        if let q = event!.qualifierOpp, !event!.qualifierDone {
            event!.qualifierDone = true
            event!.results["me"] = .Q
            replaceMe(with: q)
        }
        let r = event!.round
        if let def = currentDef, let i = event!.rounds[r].firstIndex(where: { $0.w == nil && ($0.a == "me" || $0.b == "me") }) {
            event!.withdrew = true
            let race = raceTo(def, round: r)
            if event!.rounds[r][i].a == "me" { event!.rounds[r][i].sb = race; event!.rounds[r][i].w = event!.rounds[r][i].b }
            else { event!.rounds[r][i].sa = race; event!.rounds[r][i].w = event!.rounds[r][i].a }
        }
        live = nil
        var guardN = 0
        while !(event?.done ?? true) && guardN < 10 { advanceRound(); guardN += 1 }
    }

    private mutating func closeEvent() {
        guard var ev = event, let def = currentDef else { return }
        ev.done = true
        if ev.withdrew { ev.results["me"] = .RET }
        event = ev
        let mult = def.tier.mult
        for (id, key) in ev.results { if let i = players.firstIndex(where: { $0.id == id }) { players[i].pts[1] += key.points * mult } }
        let champ = displayName(ev.rounds.last![0].w!)
        let mine = ev.results["me"]
        if let mine {
            money += arcade ? 0 : mine.prize * mult
            if [.SF, .F, .W].contains(mine) { semisThisSeason += 1 }
        }
        history.append(HistoryItem(season: season, event: def.name, tier: def.tier, mode: def.mode, reached: mine, prize: arcade ? 0 : (mine?.prize ?? 0) * mult, points: (mine?.points ?? 0) * mult))
        if mine == .W {
            trophies.append(Trophy(season: season, event: def.name, tier: def.tier, mode: def.mode))
            stats.titles += 1
            titlesThisSeason += 1
            gainXP(150 * mult)
            addNews("¡\(me.name) campeón del \(def.name)!" + (arcade ? "" : " Se lleva \(Career.money(Reached.W.prize * mult))."), "title")
            if !arcade, let u = ShopItem.trophyUnlocks[def.tier] { pendingUnlocks.append(u); addNews("Desbloqueado: \(u == "ball:gold" ? "Bolas de Oro" : "Taco del Campeón").", "unlock") }
        } else {
            addNews("\(champ) gana el \(def.name).", "result")
        }
        for i in players.indices where players[i].id != "me" {
            players[i].rating = min(1980, max(1280, (players[i].rating + (rnd() - 0.5) * 16).rounded()))
        }
        if let t = CrateType.forResult(mine, arcade: arcade, level: level), let mine {
            award(t, "\(mine.name) · \(def.name)")
            addNews("\(t.name) por llegar a \(mine == .W ? "campeón" : mine.name.lowercased()) en el \(def.name).", "unlock")
        }
        let r = rank(of: "me")
        stats.bestRank = min(stats.bestRank ?? r, r)
    }

    mutating func award(_ t: CrateType, _ reason: String) {
        pendingCrates = (pendingCrates ?? []) + ["\(t.rawValue)|\(reason)"]
    }

    mutating func nextEvent() {
        if !(event?.done ?? false) { simulateEvent() }
        event = nil
        eventIdx += 1
    }

    mutating func chooseSponsor(_ id: String) {
        sponsor = id
        if let s = Sponsor.all.first(where: { $0.id == id }) { addNews("\(me.name) firma con \(s.name) para la temporada \(season).", "story") }
    }

    struct SeasonSummary { var season: Int, rank: Int, titles: Int, sponsor: String?, met: Bool, bonus: Int }
    mutating func endSeason() -> SeasonSummary {
        let r = rank(of: "me")
        var met = false, bonus = 0
        let s = Sponsor.all.first { $0.id == sponsor }
        if let s {
            switch s.goal {
            case .semis(let n): met = semisThisSeason >= n
            case .rank(let n): met = r <= n
            case .titles(let n): met = titlesThisSeason >= n
            }
            if met { money += s.bonus; bonus = s.bonus }
        }
        if r <= 8 { award(.silver, "Top 8 en la temporada \(season)") }
        let sum = SeasonSummary(season: season, rank: r, titles: titlesThisSeason, sponsor: s?.name, met: met, bonus: bonus)
        for i in players.indices { players[i].pts = [players[i].pts[1], 0] }
        season += 1; eventIdx = 0; event = nil; sponsor = nil; semisThisSeason = 0; titlesThisSeason = 0
        addNews("Arranca la temporada \(season). \(me.name) empieza como n.º \(rank(of: "me")) del mundo.", "story")
        return sum
    }

    /// Compra en la tienda. `owned` son los desbloqueos ya guardados.
    mutating func buy(_ id: String, owned: [String]) -> Bool {
        guard let item = ShopItem.all.first(where: { $0.id == id }), !owned.contains(id), money >= item.price else { return false }
        money -= item.price
        pendingUnlocks.append(id)
        addNews("Desbloqueado: \(item.name).", "unlock")
        return true
    }

    static func money(_ n: Int) -> String {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        f.locale = Locale(identifier: "es_ES")
        f.groupingSeparator = "."
        f.usesGroupingSeparator = true
        return (f.string(from: NSNumber(value: n)) ?? "\(n)") + " €"
    }
}
