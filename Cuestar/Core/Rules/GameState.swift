import Foundation

enum GameMode: String, CaseIterable, Codable, Identifiable {
    case snooker15, snooker6, eightBall, nineBall, heyball, points8, sinuca, sinuquinha, bolinho, pyramid

    var id: String { rawValue }

    var title: String {
        switch self {
        case .snooker15: return "Snooker 15 rojas"
        case .snooker6: return "Snooker 6 rojas"
        case .eightBall: return "8 Bolas clásico"
        case .nineBall: return "9 Bolas"
        case .heyball: return "Heyball"
        case .points8: return "Bola 8 a puntos"
        case .sinuca: return "Sinuca brasileña"
        case .sinuquinha: return "Sinuquinha"
        case .bolinho: return "Bolinho"
        case .pyramid: return "Pirámide rusa"
        }
    }

    var subtitle: String {
        switch self {
        case .snooker15: return "Mesa de 12 pies, reglas WPBSA"
        case .snooker6: return "Formato rápido de 6 rojas"
        case .eightBall: return "Lisas y rayadas, cantar tronera de la 8"
        case .nineBall: return "Toca siempre la bola más baja"
        case .heyball: return "8 bolas chino, troneras estrechas"
        case .points8: return "Cada bola vale su número"
        case .sinuca: return "Bola de la vez y castigo de 7"
        case .sinuquinha: return "Bola 8 de bar: sin bola en mano"
        case .bolinho: return "3 bolas: gana quien mete la última"
        case .pyramid: return "Bolas blancas, tira con cualquiera"
        }
    }

    /// Snooker con reglas WPBSA (fases roja/color, bola libre, decisión tras falta).
    var isSnooker: Bool { self == .snooker15 || self == .snooker6 }
    /// Juego con bolas y mesa de snooker (incluye la sinuca): bola en mano en la D.
    var usesSnookerSet: Bool { isSnooker || self == .sinuca }
    /// El marcador es por puntos.
    var isScored: Bool { usesSnookerSet || self == .points8 || self == .pyramid }
    /// Lisas y rayadas (con la 8 al final).
    var isEightBallFamily: Bool { self == .eightBall || self == .heyball || self == .sinuquinha }

    var tableSpec: TableSpec {
        switch self {
        case .snooker15, .snooker6: return .snooker12ft
        case .eightBall, .nineBall, .points8: return .pool9ft
        case .heyball: return .heyball
        case .sinuca: return .sinuca
        case .sinuquinha, .bolinho: return .bar
        case .pyramid: return .pyramid
        }
    }

    var physics: BallPhysics {
        switch self {
        case .sinuquinha, .bolinho: return .bar
        case .pyramid: return .pyramid
        default: return usesSnookerSet ? .snooker : .pool
        }
    }
    var cue: CueSpecs { self == .pyramid ? .pyramid : usesSnookerSet ? .snooker : .pool }
}

enum PoolGroup: String, Codable {
    case solids, stripes

    var opposite: PoolGroup { self == .solids ? .stripes : .solids }
    var name: String { self == .solids ? "Lisas" : "Rayadas" }

    func contains(_ n: Int) -> Bool {
        switch self {
        case .solids: return (1...7).contains(n)
        case .stripes: return (9...15).contains(n)
        }
    }
}

enum BallInHandZone: Equatable, Codable {
    case none
    case anywhere
    case behindHeadString
    case inD
}

enum SnookerPhase: Equatable, Codable {
    /// Toca roja.
    case red
    /// Tras meter roja: cualquier color (se nomina el primero que toque la blanca).
    case colour
    /// Sin rojas: colores en orden.
    case clearance(SnookerColour)
}

struct PlayerState: Codable, Equatable {
    var name: String
    var isCPU: Bool
    var score: Int = 0
    var framesWon: Int = 0
    var group: PoolGroup? = nil
    var consecutiveFouls: Int = 0
    var highestBreak: Int = 0
}

/// Decisión que debe tomar el jugador entrante antes de tirar.
enum PendingDecision: Equatable, Codable {
    case none
    /// Snooker tras falta: jugar o hacer que el infractor vuelva a tirar. Puede incluir bola libre.
    case snookerFoul(freeBallAvailable: Bool)
}

struct ShotReport: Equatable {
    var foul: Bool = false
    var foulReason: String? = nil
    var pointsScored: Int = 0
    var foulPoints: Int = 0
    var pottedIDs: [Int] = []
    var turnContinues: Bool = false
    var messages: [String] = []
    var frameOver: Bool = false
    var winner: Int? = nil
    /// Sinuquinha: bola que retira el rival tras una falta.
    var removedID: Int? = nil
}

/// Estado completo de una partida. Es un valor: se puede copiar para deshacer/IA.
struct GameState {
    var mode: GameMode
    var balls: [Ball]
    var players: [PlayerState]
    var current: Int = 0
    var breaker: Int = 0
    var isBreakShot: Bool = true
    var ballInHand: BallInHandZone
    var pendingDecision: PendingDecision = .none
    var frameOver: Bool = false
    var winner: Int? = nil
    var frameNumber: Int = 1
    var rackSeed: UInt64

    // Pool
    var tableOpen: Bool = true

    // Snooker
    var snookerPhase: SnookerPhase = .red
    var freeBall: Bool = false
    var currentBreak: Int = 0
    var respottedBlack: Bool = false

    // Sinuca
    var sinucaState: SinucaState = .start

    var lastReport: ShotReport? = nil

    var table: TableGeometry { TableGeometry(spec: mode.tableSpec) }
    var markings: TableMarkings { TableMarkings(spec: mode.tableSpec) }
    var R: Double { mode.physics.R }

    init(mode: GameMode, players: [PlayerState], seed: UInt64 = UInt64.random(in: 1...UInt64.max >> 1)) {
        self.mode = mode
        self.players = players
        self.rackSeed = seed
        self.balls = []
        self.ballInHand = mode.usesSnookerSet ? .inD : .behindHeadString
        rack()
    }

    mutating func rack() {
        let m = markings
        let R = self.R
        var list: [Ball]
        switch mode {
        case .snooker15: list = Racks.snooker(table: m, R: R, reds: 15)
        case .snooker6: list = Racks.snooker(table: m, R: R, reds: 6)
        case .eightBall, .heyball, .points8, .sinuquinha: list = Racks.eightBall(table: m, R: R, seed: rackSeed)
        case .nineBall: list = Racks.nineBall(table: m, R: R, seed: rackSeed)
        case .sinuca: list = Racks.sinuca(table: m, R: R, width: mode.tableSpec.width)
        case .bolinho: list = Racks.bolinho(table: m, R: R)
        case .pyramid: list = Racks.pyramid(table: m, R: R)
        }
        let cueStart = mode.usesSnookerSet ? Vec2(m.baulkLineX - m.dRadius * 0.5, m.dRadius * 0.4) : Vec2(m.headStringX - 0.1, 0)
        list.append(mode == .pyramid ? Ball(id: 0, kind: .pyrCue, pos: cueStart) : .cue(at: cueStart))
        balls = list.sorted { $0.id < $1.id }
        isBreakShot = true
        ballInHand = mode.usesSnookerSet ? .inD : .behindHeadString
        sinucaState = .start
        tableOpen = true
        snookerPhase = .red
        freeBall = false
        currentBreak = 0
        respottedBlack = false
        frameOver = false
        winner = nil
        pendingDecision = .none
        for i in players.indices {
            players[i].group = nil
            players[i].consecutiveFouls = 0
            if mode.isScored { players[i].score = 0 }
        }
    }

    /// Nueva partida/frame: alterna el jugador que saca.
    mutating func nextFrame() {
        frameNumber += 1
        rackSeed = rackSeed &* 6364136223846793005 &+ 1442695040888963407
        breaker = 1 - breaker
        current = breaker
        rack()
    }

    // MARK: - Consultas

    var cueIndex: Int { balls.firstIndex { $0.id == 0 }! }
    var cueBall: Ball { balls[cueIndex] }

    func index(of id: Int) -> Int? { balls.firstIndex { $0.id == id } }
    func ball(_ id: Int) -> Ball? { balls.first { $0.id == id } }

    var objectBallsOnTable: [Ball] { balls.filter { $0.id != 0 && $0.isOnTable } }

    var redsOnTable: Int { balls.filter { $0.isRed && $0.isOnTable }.count }

    /// Puntos que quedan en la mesa (snooker).
    var snookerPointsRemaining: Int {
        let colours = balls.compactMap { b -> Int? in
            guard b.isOnTable, let c = b.snookerColour else { return nil }
            return c.value
        }.reduce(0, +)
        let reds = redsOnTable
        switch snookerPhase {
        case .red: return reds * 8 + colours
        case .colour: return 7 + reds * 8 + colours
        case .clearance: return colours
        }
    }

    /// Bolas que se pueden tocar primero legalmente (ids). Usado por la IA y la interfaz.
    var legalTargets: [Int] {
        switch mode {
        case .snooker15, .snooker6:
            var ids: [Int]
            switch snookerPhase {
            case .red: ids = balls.filter { $0.isRed && $0.isOnTable }.map(\.id)
            case .colour: ids = balls.filter { $0.snookerColour != nil && $0.isOnTable }.map(\.id)
            case .clearance(let c): ids = [c.rawValue]
            }
            if freeBall {
                ids += balls.filter { $0.snookerColour != nil && $0.isOnTable }.map(\.id)
            }
            return Array(Set(ids)).sorted()
        case .nineBall:
            if let low = objectBallsOnTable.map(\.id).min() { return [low] }
            return []
        case .sinuca:
            let on = sinucaOnBall()
            if sinucaState == .mustOn { return on.map { [$0] } ?? [] }
            return objectBallsOnTable.map(\.id).sorted()
        case .points8, .bolinho, .pyramid:
            return objectBallsOnTable.map(\.id).sorted()
        case .eightBall, .heyball, .sinuquinha:
            if isBreakShot { return objectBallsOnTable.map(\.id) }
            guard let g = players[current].group, !tableOpen else {
                return objectBallsOnTable.map(\.id).filter { $0 != 8 }
            }
            let mine = objectBallsOnTable.map(\.id).filter { g.contains($0) }
            return mine.isEmpty ? [8] : mine
        }
    }

    /// ¿El jugador actual tira a la 8 (y debe cantar tronera en 8 bolas)?
    var isShootingEight: Bool {
        guard mode.isEightBallFamily, !tableOpen, !isBreakShot,
              let g = players[current].group else { return false }
        return !objectBallsOnTable.contains { g.contains($0.id) }
    }

    var requiresCalledPocket: Bool { mode == .eightBall && isShootingEight }

    // MARK: - Bola en mano

    func isValidCuePlacement(_ p: Vec2) -> Bool {
        let R = self.R
        guard table.isInsidePlayfield(p, R: R) else { return false }
        for b in balls where b.id != 0 && b.isOnTable {
            if b.pos.distance(to: p) < 2 * R + 1e-4 { return false }
        }
        switch ballInHand {
        case .none, .anywhere: return true
        case .behindHeadString: return markings.isBehindHeadString(p)
        case .inD: return markings.isInD(p)
        }
    }

    // MARK: - Aplicar resultado de un tiro

    mutating func apply(_ result: SimulationResult, calledPocket: PocketID? = nil) -> ShotReport {
        // Copiar posiciones finales
        let before = balls
        balls = result.finalBalls.map { b in
            var c = b
            c.vel = .zero; c.spin = .zero
            if c.isOnTable { c.state = .stationary }
            return c
        }
        var report: ShotReport
        switch mode {
        case .snooker15, .snooker6: report = applySnooker(result)
        case .eightBall, .heyball: report = applyEightBall(result, calledPocket: calledPocket, before: before)
        case .nineBall: report = applyNineBall(result, before: before)
        case .sinuca: report = applySinuca(result, before: before)
        case .points8: report = applyPoints8(result)
        case .sinuquinha: report = applySinuquinha(result, before: before)
        case .bolinho: report = applyBolinho(result)
        case .pyramid: report = applyPyramid(result)
        }
        report.pottedIDs = result.pocketedIDs
        isBreakShot = false
        if report.frameOver {
            frameOver = true
            winner = report.winner
            if let w = report.winner { players[w].framesWon += 1 }
        }
        lastReport = report
        return report
    }

    /// Recoloca una bola de pool en el punto de pie (o detrás, sobre la línea larga).
    mutating func respotPoolBall(_ id: Int) {
        guard let i = index(of: id) else { return }
        var p = markings.footSpot
        let step = R * 0.25
        while !isFree(p, ignoring: id) && p.x < table.halfLength - R { p.x += step }
        if !isFree(p, ignoring: id) {
            p = markings.footSpot
            while !isFree(p, ignoring: id) && p.x > -table.halfLength + R { p.x -= step }
        }
        balls[i].pos = p
        balls[i].state = .stationary
        balls[i].pocket = nil
    }

    func isFree(_ p: Vec2, ignoring id: Int) -> Bool {
        for b in balls where b.id != id && b.isOnTable {
            if b.pos.distance(to: p) < 2 * R + 1e-4 { return false }
        }
        return true
    }

    mutating func switchTurn() {
        current = 1 - current
    }
}
