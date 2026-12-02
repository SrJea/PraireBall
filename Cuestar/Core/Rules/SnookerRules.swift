import Foundation

/// Reglas de snooker (WPBSA), simplificadas donde un videojuego lo requiere:
/// - El color tras una roja se nomina automáticamente: el primero que toca la blanca.
/// - La bola libre se nomina igual: la primera bola tocada.
/// - Regla de "miss" no implementada; tras una falta el rival puede obligar a repetir.
extension GameState {

    var snookerBallOnValue: Int {
        switch snookerPhase {
        case .red: return 1
        case .colour: return 0 // depende de la nominación
        case .clearance(let c): return c.value
        }
    }

    mutating func applySnooker(_ r: SimulationResult) -> ShotReport {
        var rep = ShotReport()
        let first = r.firstContactBallID
        let potted = r.pocketedIDs.filter { $0 != 0 }
        let cuePotted = r.pocketedIDs.contains(0)
        let firstBall = first.flatMap { id in balls.first { $0.id == id } }
        let usingFreeBall = freeBall
        freeBall = false

        // Bola nominada (color tras roja o bola libre)
        var nominated: Int? = nil
        if let fb = firstBall, fb.snookerColour != nil {
            switch snookerPhase {
            case .colour: nominated = fb.id
            case .red: if usingFreeBall { nominated = fb.id }
            case .clearance(let c): if usingFreeBall && fb.snookerColour != c { nominated = fb.id }
            }
        }

        var foulValues: [Int] = [4]
        var foul = false
        var reason: String? = nil
        func addFoul(_ msg: String, _ values: Int...) {
            if !foul { reason = msg }
            foul = true
            foulValues.append(contentsOf: values)
        }

        // Valor de la bola "en juego"
        let onValue: Int = {
            switch snookerPhase {
            case .red: return 1
            case .colour: return nominated.flatMap { id in balls.first { $0.id == id }?.snookerValue } ?? 0
            case .clearance(let c): return c.value
            }
        }()
        foulValues.append(onValue)

        // 1) Primer contacto
        if let fb = firstBall {
            let legalFirst: Bool
            switch snookerPhase {
            case .red: legalFirst = fb.isRed || (usingFreeBall && fb.snookerColour != nil)
            case .colour: legalFirst = fb.snookerColour != nil
            case .clearance(let c): legalFirst = fb.snookerColour == c || (usingFreeBall && fb.snookerColour != nil)
            }
            if !legalFirst {
                addFoul("Primera bola tocada incorrecta (\(Self.snookerName(fb)))", fb.snookerValue)
            }
        } else {
            addFoul("La blanca no tocó ninguna bola")
        }

        // 2) Bolas metidas
        var legalPoints = 0
        var pottedOn: [Int] = []
        for id in potted {
            guard let b = before(id, r) else { continue }
            switch snookerPhase {
            case .red:
                if b.isRed { legalPoints += 1; pottedOn.append(id) }
                else if id == nominated { legalPoints += 1; pottedOn.append(id) }
                else { addFoul("Metió \(Self.snookerName(b)) sin estar en juego", b.snookerValue) }
            case .colour:
                if id == nominated && pottedOn.isEmpty {
                    legalPoints += b.snookerValue; pottedOn.append(id)
                } else {
                    addFoul("Metió \(Self.snookerName(b)) sin estar en juego", b.snookerValue)
                }
            case .clearance(let c):
                if b.snookerColour == c && pottedOn.isEmpty { legalPoints += c.value; pottedOn.append(id) }
                else if id == nominated && pottedOn.isEmpty { legalPoints += c.value; pottedOn.append(id) }
                else { addFoul("Metió \(Self.snookerName(b)) sin estar en juego", b.snookerValue) }
            }
        }
        if cuePotted { addFoul("Blanca a tronera") }

        // Si en .colour la nominada era la primera tocada y se metió además otra bola, es falta (arriba).
        if foul {
            let pts = min(7, foulValues.max() ?? 4)
            rep.foul = true
            rep.foulReason = reason
            rep.foulPoints = pts
            players[1 - current].score += pts
            players[current].consecutiveFouls += 1
            rep.messages.append("Falta: \(reason ?? "") — \(pts) puntos para \(players[1 - current].name)")

            // Recolocar colores metidos (las rojas se quedan fuera)
            for id in potted {
                if let b = ball(id), b.snookerColour != nil { respotColour(id) }
            }
            endBreak()

            // ¿Falta en la negra final? Termina el frame (salvo empate).
            if case .clearance(.black) = snookerPhase {
                if finishSnookerFrameIfNeeded(&rep, blackGone: true) { return rep }
            }
            if case .clearance = snookerPhase {
                // sigue en juego el mismo color
            } else if redsOnTable == 0 {
                snookerPhase = .clearance(lowestColourOnTable() ?? .black)
            } else {
                snookerPhase = .red
            }

            switchTurn()
            if cuePotted {
                ballInHand = .inD
                if let ci = index(of: 0) {
                    balls[ci].state = .stationary
                    balls[ci].pocket = nil
                    balls[ci].pos = findFreeSpot(near: markings.brownSpot - Vec2(markings.dRadius * 0.5, 0))
                }
                pendingDecision = .snookerFoul(freeBallAvailable: false)
            } else {
                ballInHand = .none
                pendingDecision = .snookerFoul(freeBallAvailable: isSnookered())
            }
            return rep
        }

        // Tiro legal
        players[current].consecutiveFouls = 0
        ballInHand = .none
        pendingDecision = .none
        rep.pointsScored = legalPoints
        if legalPoints > 0 {
            players[current].score += legalPoints
            currentBreak += legalPoints
            players[current].highestBreak = max(players[current].highestBreak, currentBreak)
        }

        switch snookerPhase {
        case .red:
            // La bola libre metida como roja se recoloca.
            if let n = nominated, pottedOn.contains(n) { respotColour(n) }
            if !pottedOn.isEmpty {
                snookerPhase = .colour
                rep.turnContinues = true
            } else {
                snookerPhase = redsOnTable > 0 ? .red : .clearance(lowestColourOnTable() ?? .black)
            }
        case .colour:
            if let id = pottedOn.first { respotColour(id) }
            snookerPhase = redsOnTable > 0 ? .red : .clearance(lowestColourOnTable() ?? .black)
            rep.turnContinues = !pottedOn.isEmpty
        case .clearance(let c):
            if let id = pottedOn.first {
                if id == nominated && id != c.rawValue {
                    respotColour(id) // bola libre: se recoloca y sigue en juego el mismo color
                } else {
                    rep.turnContinues = true
                    if c == .black {
                        if finishSnookerFrameIfNeeded(&rep, blackGone: true) { return rep }
                    }
                    snookerPhase = .clearance(lowestColourOnTable() ?? .black)
                }
                rep.turnContinues = true
            }
        }

        if rep.turnContinues {
            if legalPoints > 0 { rep.messages.append("+\(legalPoints) (tacada \(currentBreak))") }
        } else {
            endBreak()
            switchTurn()
        }
        return rep
    }

    /// Termina el frame si procede. Devuelve true si el frame terminó.
    private mutating func finishSnookerFrameIfNeeded(_ rep: inout ShotReport, blackGone: Bool) -> Bool {
        let s0 = players[0].score, s1 = players[1].score
        if s0 == s1 {
            // Negra de desempate
            respotColour(SnookerColour.black.rawValue)
            snookerPhase = .clearance(.black)
            respottedBlack = true
            current = Int.random(in: 0...1)
            ballInHand = .inD
            pendingDecision = .none
            rep.turnContinues = false
            rep.messages.append("Empate: se recoloca la negra. Sale \(players[current].name) desde la D")
            return true
        }
        rep.frameOver = true
        rep.winner = s0 > s1 ? 0 : 1
        rep.messages.append("\(players[rep.winner!].name) gana el frame \(max(s0, s1))–\(min(s0, s1))")
        endBreak()
        return true
    }

    private mutating func endBreak() {
        players[current].highestBreak = max(players[current].highestBreak, currentBreak)
        currentBreak = 0
    }

    private func before(_ id: Int, _ r: SimulationResult) -> Ball? {
        r.finalBalls.first { $0.id == id }
    }

    static func snookerName(_ b: Ball) -> String {
        if b.isRed { return "roja" }
        return b.snookerColour?.name.lowercased() ?? "blanca"
    }

    func lowestColourOnTable() -> SnookerColour? {
        balls.compactMap { $0.isOnTable ? $0.snookerColour : nil }.min()
    }

    /// Recoloca un color: su punto; si está ocupado, el punto libre de mayor valor;
    /// si no hay ninguno, lo más cerca posible de su punto hacia la banda superior.
    mutating func respotColour(_ id: Int) {
        guard let i = index(of: id), let c = balls[i].snookerColour else { return }
        let m = markings
        var target = Racks.spot(for: c, m)
        if !isFree(target, ignoring: id) {
            if let alt = SnookerColour.allCases.reversed().map({ Racks.spot(for: $0, m) }).first(where: { isFree($0, ignoring: id) }) {
                target = alt
            } else {
                var p = Racks.spot(for: c, m)
                let step = R * 0.2
                while !isFree(p, ignoring: id) && p.x < table.halfLength - R { p.x += step }
                if !isFree(p, ignoring: id) {
                    p = Racks.spot(for: c, m)
                    while !isFree(p, ignoring: id) && p.x > -table.halfLength + R { p.x -= step }
                }
                target = p
            }
        }
        balls[i].pos = target
        balls[i].state = .stationary
        balls[i].pocket = nil
    }

    /// Bola libre: ¿está la blanca "snookered" respecto a todas las bolas en juego?
    /// Se considera snookered si para ninguna bola en juego se pueden golpear ambos extremos en línea recta.
    func isSnookered() -> Bool {
        let cue = cueBall.pos
        let R = self.R
        let ons: [Ball]
        switch snookerPhase {
        case .red: ons = balls.filter { $0.isRed && $0.isOnTable }
        case .colour: ons = balls.filter { $0.snookerColour != nil && $0.isOnTable }
        case .clearance(let c): ons = balls.filter { $0.snookerColour == c && $0.isOnTable }
        }
        for target in ons {
            let dir = (target.pos - cue).normalized
            let perp = dir.perp
            var bothClear = true
            for sgn in [-1.0, 1.0] {
                // Centro de la blanca al rozar el extremo del objetivo
                let ghost = target.pos + perp * (sgn * 2 * R * 0.999)
                if pathBlocked(from: cue, to: ghost, ignoring: [0, target.id]) { bothClear = false; break }
            }
            if bothClear { return false }
        }
        return !ons.isEmpty
    }

    func pathBlocked(from a: Vec2, to b: Vec2, ignoring: Set<Int>) -> Bool {
        let R = self.R
        let ab = b - a
        let len = ab.length
        guard len > 1e-9 else { return false }
        let u = ab / len
        for o in balls where o.isOnTable && !ignoring.contains(o.id) {
            let t = (o.pos - a).dot(u)
            guard t > 0, t < len + 2 * R else { continue }
            let closest = a + u * min(t, len)
            if closest.distance(to: o.pos) < 2 * R - 1e-6 { return true }
        }
        return false
    }

    // MARK: - Decisión tras falta

    /// El jugador entrante decide jugar (con bola libre si la hay) o que el infractor repita.
    mutating func resolveSnookerFoulDecision(playOn: Bool, takeFreeBall: Bool) {
        guard case .snookerFoul(let fbAvailable) = pendingDecision else { return }
        pendingDecision = .none
        if playOn {
            freeBall = fbAvailable && takeFreeBall
        } else {
            switchTurn()
            freeBall = false
        }
    }
}
