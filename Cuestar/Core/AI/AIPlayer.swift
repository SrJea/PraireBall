import Foundation

enum AIDifficulty: String, CaseIterable, Codable, Identifiable {
    case easy, medium, hard, pro
    var id: String { rawValue }

    var title: String {
        switch self {
        case .easy: return "Fácil"
        case .medium: return "Media"
        case .hard: return "Difícil"
        case .pro: return "Pro"
        }
    }

    /// Desviación típica del error de apuntado (grados).
    var aimNoiseDegrees: Double {
        switch self {
        case .easy: return 1.6
        case .medium: return 0.7
        case .hard: return 0.32
        case .pro: return 0.18
        }
    }

    var candidates: Int {
        switch self {
        case .easy: return 4
        case .medium: return 10
        case .hard: return 16
        case .pro: return 24
        }
    }

    /// Probabilidad de un fallo claro en un tiro (nadie limpia todas las mesas).
    var slipChance: Double {
        switch self {
        case .easy: return 0.2
        case .medium: return 0.12
        case .hard: return 0.08
        case .pro: return 0.05
        }
    }

    var safetyBudget: Int {
        switch self {
        case .easy: return 40
        case .medium: return 90
        case .hard: return 160
        case .pro: return 240
        }
    }
}

struct AIDecision {
    var shot: Shot
    var cuePlacement: Vec2?
    var calledPocket: PocketID?
    var takeFreeBall: Bool = true
    var playOnAfterFoul: Bool = true
    /// Pirámide rusa: bola elegida para tirar (nil = la bola de tiro actual).
    var striker: Int? = nil
    /// Puntuación interna del tiro elegido (para comparar bolas de tiro).
    var score: Double = -.infinity
}

/// Perfil de juego de un rival CPU (ver web/assets/roster.json).
struct AIProfile: Codable, Equatable {
    var noise: Double          // σ del error de apuntado (grados)
    var level: AIDifficulty
    var aggression: Double     // 0 = muy defensivo, 1 = siempre ataca
    var power: Double          // multiplicador de potencia
    var speed: Double = 1      // ritmo (solo presentación)

    init(noise: Double, level: AIDifficulty, aggression: Double = 0.8, power: Double = 1, speed: Double = 1) {
        self.noise = noise; self.level = level; self.aggression = aggression; self.power = power; self.speed = speed
    }

    init(difficulty: AIDifficulty) {
        self.init(noise: difficulty.aimNoiseDegrees, level: difficulty)
    }
}

/// Oponente CPU basado en búsqueda: genera tiros candidatos geométricamente y los
/// evalúa con el simulador físico completo y las reglas reales.
struct AIPlayer {
    var profile: AIProfile
    var options: PhysicsOptions = PhysicsOptions()

    var difficulty: AIDifficulty { profile.level }

    init(profile: AIProfile, options: PhysicsOptions = PhysicsOptions()) {
        self.profile = profile
        self.options = options
    }

    init(difficulty: AIDifficulty, options: PhysicsOptions = PhysicsOptions()) {
        self.init(profile: AIProfile(difficulty: difficulty), options: options)
    }

    struct Candidate {
        var targetID: Int
        var pocket: Pocket
        var angle: Double
        var ease: Double
    }

    /// Tiros a tronera sencillos disponibles desde la posición de la blanca.
    static func potCandidates(state: GameState, cuePos: Vec2? = nil, maxCut: Double = 75) -> [Candidate] {
        let R = state.R
        let cue = cuePos ?? state.cueBall.pos
        var out: [Candidate] = []
        for id in state.legalTargets {
            guard let obj = state.ball(id), obj.isOnTable else { continue }
            for pk in state.table.pockets {
                let toPocket = pk.mouth - obj.pos
                let dist2 = toPocket.length
                guard dist2 > 1e-6 else { continue }
                let dir = toPocket / dist2
                // Troneras centrales: ángulos muy cerrados no entran.
                if pk.id.isMiddle && abs(dir.y) < 0.35 { continue }
                let ghost = obj.pos - dir * (2 * R)
                let aim = ghost - cue
                let dist1 = aim.length
                guard dist1 > 1e-6 else { continue }
                let cut = acos((aim / dist1).dot(dir).clamped(-1, 1)) * 180 / .pi
                guard cut <= maxCut else { continue }
                guard state.table.isInsidePlayfield(ghost, R: R, margin: -R * 0.5) else { continue }
                var ignoring: Set<Int> = [0, id]
                if state.pathBlocked(from: cue, to: ghost, ignoring: ignoring) { continue }
                ignoring = [0, id]
                if state.pathBlocked(from: obj.pos, to: pk.mouth, ignoring: ignoring) { continue }
                let ease = cos(cut * .pi / 180) / (1 + 0.6 * dist1 + 0.9 * dist2)
                out.append(Candidate(targetID: id, pocket: pk, angle: aim.angle, ease: ease))
            }
        }
        return out.sorted { $0.ease > $1.ease }
    }

    func decide(state: GameState, rng: inout SeededRNG, timeBudget: Double = 4) -> AIDecision {
        guard state.mode == .pyramid, state.ballInHand == .none, !state.isBreakShot else {
            return decideCore(state: state, rng: &rng, timeBudget: timeBudget)
        }
        // Pirámide rusa: se puede tirar con cualquier bola; prueba las más prometedoras.
        let onTable = state.balls.filter(\.isOnTable)
        let pockets = state.table.pockets
        func rate(_ s: Ball) -> Double {
            var best = Double.infinity
            for o in onTable where o.id != s.id {
                for p in pockets {
                    let a = o.pos - s.pos, b = p.center - o.pos
                    let la = a.length, lb = b.length
                    guard la > 1e-9, lb > 1e-9, a.dot(b) / (la * lb) >= 0.75 else { continue }
                    best = min(best, la + lb)
                }
            }
            return best
        }
        var cands = onTable.map { ($0.id, rate($0)) }.sorted { $0.1 < $1.1 }.prefix(5).map(\.0)
        if !cands.contains(0) { cands.append(0) }
        var best: AIDecision? = nil
        for id in cands {
            var st = state
            if id != 0 { st.selectStriker(id) }
            var d = decideCore(state: st, rng: &rng, timeBudget: timeBudget / Double(cands.count))
            d.striker = id == 0 ? nil : id
            if best == nil || d.score > best!.score { best = d }
        }
        return best!
    }

    private func decideCore(state: GameState, rng: inout SeededRNG, timeBudget: Double) -> AIDecision {
        let deadline = Date().addingTimeInterval(timeBudget)
        var work = state
        var decision = AIDecision(shot: Shot(angle: 0, power: 0.5))

        // Decisión tras falta en snooker: jugar siempre, con bola libre si la hay.
        if case .snookerFoul(let fb) = work.pendingDecision {
            work.resolveSnookerFoulDecision(playOn: true, takeFreeBall: fb)
            decision.takeFreeBall = fb
            decision.playOnAfterFoul = true
        }

        let sim = Simulator(table: work.table, physics: work.mode.physics, cue: work.mode.cue, options: options)

        // Saque de pool: potente contra la bola de cabeza. (El de snooker se busca como jugada de seguridad.)
        if work.isBreakShot && !work.mode.usesSnookerSet {
            if work.ballInHand != .none {
                let m = work.markings
                let p = Vec2(m.headStringX - 0.05, Double.random(in: -0.2...0.2, using: &rng))
                work.balls[work.cueIndex].pos = work.findFreeSpot(near: p)
                decision.cuePlacement = work.balls[work.cueIndex].pos
            }
            let cue = work.cueBall.pos
            let apex = work.objectBallsOnTable.min { $0.pos.x < $1.pos.x }!
            decision.shot = Shot(angle: (apex.pos - cue).angle, power: 1.0, vertical: -0.1)
            decision.shot.angle += noise(&rng) * 0.5
            return decision
        }

        // Bola en mano: colocaciones detrás de la bola fantasma.
        var placements: [Vec2?] = [nil]
        if work.ballInHand != .none {
            placements = []
            let R = work.R
            for id in work.legalTargets.prefix(10) {
                guard let obj = work.ball(id) else { continue }
                for pk in work.table.pockets {
                    let dir = (pk.mouth - obj.pos).normalized
                    let ghost = obj.pos - dir * (2 * R)
                    for d in [0.25, 0.4] {
                        let p = ghost - dir * d
                        if work.isValidCuePlacement(p) { placements.append(p) }
                    }
                }
            }
        }

        struct Scored { var score: Double; var shot: Shot; var placement: Vec2?; var called: PocketID?; var state: GameState }
        var pool: [Scored] = []
        func consider(_ sc: Double, _ shot: Shot, _ placement: Vec2?, _ called: PocketID?, _ st: GameState) {
            pool.append(Scored(score: sc, shot: shot, placement: placement, called: called, state: st))
        }
        func withCue(_ p: Vec2?) -> GameState {
            var s = work
            if let p = p { s.balls[s.cueIndex].pos = p; s.balls[s.cueIndex].state = .stationary }
            return s
        }

        // Tiros a tronera
        var evaluatedPlacements = 0
        for placement in placements {
            let s = withCue(placement)
            let cands = Self.potCandidates(state: s).prefix(placement == nil ? difficulty.candidates : 2)
            if placement != nil {
                evaluatedPlacements += 1
                if evaluatedPlacements > 16 { break }
                if cands.isEmpty { continue }
            }
            let minEase = (1 - profile.aggression) * 0.12
            for c in cands where c.ease >= minEase || placement != nil {
                if Date() > deadline { break }
                for basePower in [0.18, 0.28, 0.4, 0.55, 0.75] {
                    let power = min(1, basePower * profile.power)
                    for vert in [-0.6, -0.25, 0.0, 0.3, 0.6] {
                        let shot = Shot(angle: c.angle, power: power, side: 0, vertical: vert)
                        consider(evaluate(state: s, sim: sim, shot: shot, called: c.pocket.id), shot, placement, c.pocket.id, s)
                    }
                }
            }
        }

        // Defensa: si no hay un tiro que siga el turno con seguridad
        let bestPot = pool.max { $0.score < $1.score }
        if bestPot == nil || bestPot!.score < 450 {
            var origins: [(GameState, Vec2?)] = []
            if work.ballInHand == .inD {
                let m = work.markings
                for fy in [-0.9, -0.65, -0.4, -0.15, 0.15, 0.4, 0.65, 0.9] {
                    let p = Vec2(m.baulkLineX - 0.07, fy * m.dRadius * 0.9)
                    if work.isValidCuePlacement(p) { origins.append((withCue(p), p)) }
                }
            }
            if origins.isEmpty {
                if work.ballInHand != .none {
                    let p = bestPot?.placement ?? work.findFreeSpot(near: work.cueBall.pos)
                    origins.append((withCue(p), p))
                } else {
                    origins.append((work, nil))
                }
            }
            var safeties: [(GameState, Vec2?, Shot)] = []
            var kicks: [(GameState, Vec2?, Shot)] = []
            let R = work.R
            for (st, placement) in origins {
                let cue = st.cueBall.pos
                let targets = st.legalTargets.compactMap { st.ball($0) }.filter { $0.isOnTable }
                    .sorted { $0.pos.distance(to: cue) < $1.pos.distance(to: cue) }.prefix(10)
                let hl = st.table.halfLength - R, hw = st.table.halfWidth - R
                for t in targets {
                    // Escapes a una banda: imagen especular de la bola respecto a cada banda.
                    for m in [Vec2(2 * hl - t.pos.x, t.pos.y), Vec2(-2 * hl - t.pos.x, t.pos.y),
                              Vec2(t.pos.x, 2 * hw - t.pos.y), Vec2(t.pos.x, -2 * hw - t.pos.y)] {
                        for p in [0.3, 0.45, 0.6] { kicks.append((st, placement, Shot(angle: (m - cue).angle, power: p))) }
                    }
                    let toT = t.pos - cue
                    let perp = Vec2(-toT.y, toT.x).normalized
                    if st.pathBlocked(from: cue, to: t.pos, ignoring: [0, t.id])
                        && st.pathBlocked(from: cue, to: t.pos + perp * (1.6 * R), ignoring: [0, t.id])
                        && st.pathBlocked(from: cue, to: t.pos - perp * (1.6 * R), ignoring: [0, t.id]) { continue }
                    let d = max(toT.length, 0.1)
                    for f in [0.0, 0.4, -0.4, 0.75, -0.75, 0.93, -0.93] {
                        let o = asin((f * 2 * R / d).clamped(-0.99, 0.99))
                        for p in [0.14, 0.22, 0.32, 0.45] {
                            let side = abs(f) > 0.7 ? (f > 0 ? -0.3 : 0.3) : 0
                            safeties.append((st, placement, Shot(angle: toT.angle + o, power: p, side: side, vertical: f == 0 ? -0.3 : 0)))
                        }
                    }
                }
            }
            safeties.shuffle(using: &rng)
            var list = Array(safeties.prefix(difficulty.safetyBudget))
            if safeties.isEmpty { list = kicks }
            else if (bestPot?.score ?? -1) < 0 { list += kicks.prefix(30) }
            for (st, placement, shot) in list {
                if Date() > deadline.addingTimeInterval(1) { break }
                consider(evaluate(state: st, sim: sim, shot: shot, called: nil), shot, placement, nil, st)
            }
        }

        // Robustez: repetir los mejores con el error de puntería del perfil y elegir el más fiable.
        pool.sort { $0.score > $1.score }
        var chosen = pool.first
        if pool.count > 1 && profile.noise > 0.02 {
            let dA = max(profile.noise, 0.08) * .pi / 180
            var bestR = -Double.infinity
            for c in pool.prefix(difficulty == .easy ? 3 : 6) {
                if Date() > deadline.addingTimeInterval(2) { break }
                var sum = 0.4 * c.score
                for sg in [-1.0, 1.0] {
                    var sh = c.shot
                    sh.angle += sg * dA
                    sum += 0.3 * evaluate(state: c.state, sim: sim, shot: sh, called: c.called)
                }
                if sum > bestR { bestR = sum; chosen = c }
            }
        }

        if let b = chosen {
            decision.shot = b.shot
            decision.cuePlacement = b.placement
            decision.calledPocket = b.called
            decision.score = b.score
        } else {
            // Último recurso: golpe suave a la bola legal más cercana
            let cue = work.cueBall.pos
            if let t = work.legalTargets.compactMap({ work.ball($0) }).min(by: { $0.pos.distance(to: cue) < $1.pos.distance(to: cue) }) {
                decision.shot = Shot(angle: (t.pos - cue).angle, power: 0.4)
            }
        }
        // Error humano: dispersión normal y, de vez en cuando, un fallo claro.
        let k = Double.random(in: 0..<1, using: &rng) < difficulty.slipChance ? 3 + Double.random(in: 0..<3, using: &rng) : 1
        decision.shot.angle += noise(&rng) * k
        decision.shot.power = (decision.shot.power * (1 + noise(&rng) / max(profile.noise * .pi / 180, 1e-9) * 0.04 * k)).clamped(0.05, 1)
        return decision
    }

    private func noise(_ rng: inout SeededRNG) -> Double {
        // Box-Muller
        let u1 = max(1e-12, Double.random(in: 0..<1, using: &rng))
        let u2 = Double.random(in: 0..<1, using: &rng)
        let z = (-2 * log(u1)).squareRoot() * cos(2 * .pi * u2)
        return z * profile.noise * .pi / 180
    }

    /// Tiros fáciles (corte ≤ 45º) disponibles para quien tenga el turno.
    static func easyPots(_ s: GameState) -> Int {
        if s.frameOver { return 0 }
        if !s.cueBall.isOnTable || s.ballInHand != .none { return 6 }
        return potCandidates(state: s, maxCut: 45).count
    }

    static func nearestTargetDistance(_ s: GameState) -> Double {
        guard s.cueBall.isOnTable else { return 0 }
        let cue = s.cueBall.pos
        let d = s.legalTargets.compactMap { s.ball($0) }.filter { $0.isOnTable }.map { $0.pos.distance(to: cue) }.min()
        return d ?? 0
    }

    /// Puntúa el resultado de un tiro. Una falta nunca sale más barata que una jugada legal.
    func evaluate(state: GameState, sim: Simulator, shot: Shot, called: PocketID?) -> Double {
        var cfg = Simulator.Config()
        cfg.recordFrames = false
        cfg.maxTime = 30
        let res = sim.simulate(balls: state.balls, shot: shot, cueIndex: state.cueIndex, config: cfg)
        var after = state
        let me = state.current
        let rep = after.apply(res, calledPocket: state.requiresCalledPocket ? called : nil)
        if rep.frameOver { return rep.winner == me ? 10_000 : -10_000 }
        if case .snookerFoul(let fb) = after.pendingDecision { after.resolveSnookerFoulDecision(playOn: true, takeFreeBall: fb) }
        let e = Double(min(Self.easyPots(after), 5))
        if rep.foul {
            return (state.mode.isScored ? -900 - 60 * Double(max(rep.foulPoints, 4)) : -1200) - 40 * e
        }
        if rep.turnContinues && after.current == me {
            let pts = state.mode.isScored ? Double(rep.pointsScored) : Double(res.pocketedIDs.filter { $0 != 0 }.count * 3)
            let d = Self.nearestTargetDistance(after)
            var s = 500 + pts * 25 + 45 * min(e, 3) + (d > 0.12 && d < 1.2 ? 30 : 0)
            if e == 0 { s -= 120 }
            return s
        }
        var s = -90 * e + 40 * min(Self.nearestTargetDistance(after), 2.5)
        if state.mode.isSnooker && after.isSnookered() { s += 260 }
        if !state.mode.usesSnookerSet && after.ballInHand != .none { s -= 300 }
        if state.mode == .sinuca && after.ballInHand == .inD { s -= 300 }
        return s
    }
}
