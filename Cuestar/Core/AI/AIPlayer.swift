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
        case .easy: return 1.2
        case .medium: return 0.5
        case .hard: return 0.15
        case .pro: return 0.04
        }
    }

    var candidates: Int {
        switch self {
        case .easy: return 4
        case .medium: return 8
        case .hard: return 12
        case .pro: return 16
        }
    }
}

struct AIDecision {
    var shot: Shot
    var cuePlacement: Vec2?
    var calledPocket: PocketID?
    var takeFreeBall: Bool = true
    var playOnAfterFoul: Bool = true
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

    func decide(state: GameState, rng: inout SeededRNG) -> AIDecision {
        var work = state
        var decision = AIDecision(shot: Shot(angle: 0, power: 0.5))

        // Decisión tras falta en snooker: jugar siempre, con bola libre si la hay.
        if case .snookerFoul(let fb) = work.pendingDecision {
            work.resolveSnookerFoulDecision(playOn: true, takeFreeBall: fb)
            decision.takeFreeBall = fb
            decision.playOnAfterFoul = true
        }

        let sim = Simulator(table: work.table, physics: work.mode.physics, cue: work.mode.cue, options: options)

        // Saque
        if work.isBreakShot {
            if work.ballInHand != .none {
                let m = work.markings
                let p = work.mode.isSnooker ? Vec2(m.baulkLineX, m.dRadius * 0.6) : Vec2(m.headStringX - 0.05, Double.random(in: -0.2...0.2, using: &rng))
                work.balls[work.cueIndex].pos = work.findFreeSpot(near: p)
                decision.cuePlacement = work.balls[work.cueIndex].pos
            }
            let cue = work.cueBall.pos
            if work.mode.isSnooker {
                // Saque de snooker: fino a la roja de la esquina trasera con efecto.
                let reds = work.balls.filter { $0.isRed }
                let back = reds.max { a, b in a.pos.x - abs(a.pos.y) * 0.01 < b.pos.x - abs(b.pos.y) * 0.01 }!
                let edge = reds.max { abs($0.pos.y) < abs($1.pos.y) && $0.pos.x <= back.pos.x }!
                let target = edge.pos + Vec2(0, (edge.pos.y >= 0 ? 1 : -1) * 2 * work.R * 0.9)
                decision.shot = Shot(angle: (target - cue).angle, power: 0.45, side: 0.6, vertical: 0)
            } else {
                let apex = work.objectBallsOnTable.min { $0.pos.x < $1.pos.x }!
                decision.shot = Shot(angle: (apex.pos - cue).angle, power: 1.0, vertical: -0.1)
            }
            decision.shot.angle += noise(&rng) * 0.5
            return decision
        }

        // Bola en mano: elegir la mejor colocación.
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
            if placements.isEmpty { placements = [work.findFreeSpot(near: work.cueBall.pos)] }
        }

        struct Scored { var score: Double; var shot: Shot; var placement: Vec2?; var called: PocketID? }
        var best: Scored? = nil

        // Evaluar colocaciones (limitado) y tiros
        var evaluatedPlacements = 0
        for placement in placements {
            var s = work
            if let p = placement {
                s.balls[s.cueIndex].pos = p
                s.balls[s.cueIndex].state = .stationary
            }
            let cands = Self.potCandidates(state: s).prefix(placement == nil ? difficulty.candidates : 2)
            if placement != nil {
                evaluatedPlacements += 1
                if evaluatedPlacements > 12 { break }
                if cands.isEmpty { continue }
            }
            for c in cands {
                for basePower in [0.2, 0.35, 0.55, 0.8] {
                    let power = min(1, basePower * profile.power)
                    for vert in [-0.6, 0.0, 0.6] {
                        let shot = Shot(angle: c.angle, power: power, side: 0, vertical: vert)
                        let score = evaluate(state: s, sim: sim, shot: shot, called: c.pocket.id)
                        if best == nil || score > best!.score {
                            best = Scored(score: score, shot: shot, placement: placement, called: c.pocket.id)
                        }
                    }
                }
            }
        }

        // Defensa si no hay tiro bueno
        // Jugadores defensivos exigen más margen antes de atacar.
        let attackThreshold = 100 + (1 - profile.aggression) * 400
        if best == nil || best!.score < attackThreshold {
            var s = work
            let placement: Vec2? = placements.first ?? nil
            if let p = placement { s.balls[s.cueIndex].pos = p }
            let cue = s.cueBall.pos
            for id in s.legalTargets.prefix(8) {
                guard let obj = s.ball(id) else { continue }
                let base = (obj.pos - cue).angle
                for off in [-0.6, -0.3, 0.0, 0.3, 0.6] {
                    let a = base + off * asin(min(1, 2 * s.R / max(cue.distance(to: obj.pos), 2 * s.R)))
                    for power in [0.12, 0.22, 0.35] {
                        let shot = Shot(angle: a, power: power, vertical: -0.2)
                        let score = evaluate(state: s, sim: sim, shot: shot, called: nil, safety: true)
                        if best == nil || score > best!.score {
                            best = Scored(score: score, shot: shot, placement: placement, called: nil)
                        }
                    }
                }
            }
        }

        if let b = best {
            decision.shot = b.shot
            decision.cuePlacement = b.placement
            decision.calledPocket = b.called
        }
        decision.shot.angle += noise(&rng)
        return decision
    }

    private func noise(_ rng: inout SeededRNG) -> Double {
        // Box-Muller
        let u1 = max(1e-12, Double.random(in: 0..<1, using: &rng))
        let u2 = Double.random(in: 0..<1, using: &rng)
        let z = (-2 * log(u1)).squareRoot() * cos(2 * .pi * u2)
        return z * profile.noise * .pi / 180
    }

    func evaluate(state: GameState, sim: Simulator, shot: Shot, called: PocketID?, safety: Bool = false) -> Double {
        var cfg = Simulator.Config()
        cfg.recordFrames = false
        cfg.maxTime = 30
        let res = sim.simulate(balls: state.balls, shot: shot, cueIndex: state.cueIndex, config: cfg)
        var after = state
        let me = state.current
        let rep = after.apply(res, calledPocket: state.requiresCalledPocket ? called : nil)
        if rep.frameOver {
            return rep.winner == me ? 10_000 : -10_000
        }
        if rep.foul {
            return state.mode.isSnooker ? -200 - Double(rep.foulPoints) * 30 : -500
        }
        if rep.turnContinues {
            let next = Self.potCandidates(state: after).prefix(6).reduce(0) { $0 + $1.ease }
            return 300 + Double(rep.pointsScored) * 20 + 150 * next
        }
        // Turno para el rival: minimizar sus opciones.
        let opp = Self.potCandidates(state: after).prefix(6).reduce(0) { $0 + $1.ease }
        return (safety ? 50 : 0) - 150 * opp
    }
}
