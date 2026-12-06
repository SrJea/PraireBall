import Foundation

/// Estado de la tacada en la sinuca.
enum SinucaState: String, Codable {
    /// Inicio de tacada: bola de la vez sin castigo o numerada con castigo.
    case start
    /// Tras meter una numerada con castigo: hay que tocar la bola de la vez.
    case mustOn
    /// Tras meter la bola de la vez: tiro libre a cualquier bola sin castigo.
    case free
}

/// Sinuca brasileña, bola 8 a puntos, sinuquinha, bolinho y pirámide rusa
/// (mismas reglas que la web, `web/src/extra-rules.js`).
///
/// Sinuca: 7 bolas (roja 1 … negra 7). La «bola de la vez» es la de menor valor en la mesa.
///  - Cada tacada empieza por la bola de la vez (sin castigo) o por una numerada con castigo:
///    si no entra, 7 puntos para el rival.
///  - Numerada metida: suma, vuelve a su marca y hay que seguir con la bola de la vez.
///  - Bola de la vez metida: suma y se queda fuera; el siguiente tiro es libre.
///  - Falta: 7 puntos para el rival, bola en mano en la D; las bolas metidas en falta vuelven.
///  - Gana quien más puntos tenga al meter la última (empate: se recoloca la negra).
/// Bola 8 a puntos: cada bola metida suma su número; falta = 4 para el rival y las bolas vuelven.
/// Sinuquinha: lisas y rayadas sin bola en mano; tras una falta el rival retira su bola más baja.
/// Bolinho: tres bolas, vale cualquiera, gana quien mete la última.
/// Pirámide rusa (libre): se tira con cualquier bola; cada bola vale 1 y gana quien llega a 8.
extension GameState {
    static let sinucaFoul = 7
    static let points8Foul = 4
    static let pyramidTarget = 8

    // MARK: - Sinuca

    func sinucaOnBall(_ list: [Ball]? = nil) -> Int? {
        (list ?? balls).filter { $0.id != 0 && $0.isOnTable }.min { $0.snookerValue < $1.snookerValue }?.id
    }

    func sinucaSpot(_ id: Int) -> Vec2 {
        let m = markings
        if id >= 100 { return Vec2(m.pinkSpot.x, mode.tableSpec.width / 4) }
        guard let c = SnookerColour(rawValue: id) else { return .zero }
        return Racks.spot(for: c, m)
    }

    mutating func respotSinuca(_ id: Int) {
        guard let i = index(of: id) else { return }
        let base = sinucaSpot(id)
        var p = base
        let step = R * 0.25
        var k = 0
        while k < 80 && !isFree(p, ignoring: id) {
            let n = Double((k + 2) / 2)
            p = Vec2(base.x + (k % 2 == 0 ? 1 : -1) * step * n, base.y)
            k += 1
        }
        balls[i].pos = p
        balls[i].state = .stationary
        balls[i].pocket = nil
    }

    private mutating func cueToD() {
        let m = markings
        let start = Vec2(m.baulkLineX - m.dRadius * 0.5, 0)
        if let i = index(of: 0), !balls[i].isOnTable {
            balls[i].state = .stationary
            balls[i].pocket = nil
            balls[i].pos = start
        }
        ballInHand = .inD
        if !isValidCuePlacement(cueBall.pos) { balls[cueIndex].pos = findFreeSpot(near: start) }
    }

    private mutating func sinucaFoul(_ rep: inout ShotReport, _ reason: String, potted: [Int]) -> ShotReport {
        for id in potted { respotSinuca(id) }
        let me = current, opp = 1 - current
        rep.foul = true
        rep.foulReason = reason
        rep.foulPoints = Self.sinucaFoul
        players[opp].score += Self.sinucaFoul
        players[me].consecutiveFouls += 1
        rep.messages.append("Falta: \(reason). \(Self.sinucaFoul) puntos y bola en mano para \(players[opp].name)")
        endBreak()
        switchTurn()
        sinucaState = .start
        cueToD()
        return rep
    }

    mutating func sinucaFoulPublic(_ rep: inout ShotReport, _ reason: String) -> ShotReport {
        sinucaFoul(&rep, reason, potted: [])
    }

    private func sinucaName(_ b: Ball) -> String {
        if b.isRed { return "roja" }
        return b.snookerColour?.name.lowercased() ?? "bola"
    }

    mutating func applySinuca(_ r: SimulationResult, before: [Ball]) -> ShotReport {
        var rep = ShotReport()
        let potted = r.pocketedIDs.filter { $0 != 0 }
        let me = current
        guard let first = r.firstContactBallID, let firstBall = before.first(where: { $0.id == first }) else {
            return sinucaFoul(&rep, "la blanca no tocó ninguna bola", potted: potted)
        }
        if r.pocketedIDs.contains(0) { return sinucaFoul(&rep, "blanca a tronera", potted: potted) }
        let isOn = first == sinucaOnBall(before)
        let state = sinucaState
        if state == .mustOn && !isOn {
            return sinucaFoul(&rep, "tras meter una numerada toca la bola de la vez", potted: potted)
        }
        if potted.contains(where: { $0 != first }) {
            return sinucaFoul(&rep, "entró otra bola además de la jugada", potted: potted)
        }
        let risky = state == .start && !isOn
        let made = potted.contains(first)
        if risky && !made { return sinucaFoul(&rep, "castigo, no entró la \(sinucaName(firstBall))", potted: potted) }

        ballInHand = .none
        players[me].consecutiveFouls = 0
        if !made {
            rep.messages.append(state == .free ? "Tiro libre sin bola: cambio de turno" : "Sin bola: cambio de turno")
            endBreak()
            switchTurn()
            sinucaState = .start
            return rep
        }
        let val = firstBall.snookerValue
        players[me].score += val
        currentBreak += val
        rep.pointsScored = val
        rep.turnContinues = true
        if isOn {
            sinucaState = .free
            rep.messages.append("+\(val). Tiro libre: puedes ir a cualquier bola sin castigo")
        } else {
            respotSinuca(first)
            sinucaState = risky ? .mustOn : .start
            rep.messages.append("+\(val)\(risky ? ". Ahora a la bola de la vez" : "")")
        }
        if objectBallsOnTable.isEmpty {
            let s0 = players[0].score, s1 = players[1].score
            if s0 == s1 {
                respotSinuca(SnookerColour.black.rawValue)
                sinucaState = .start
                endBreak()
                switchTurn()
                cueToD()
                rep.turnContinues = false
                rep.messages.append("Empate: se recoloca la negra. Sale \(players[current].name) desde la D")
            } else {
                rep.frameOver = true
                rep.winner = s0 > s1 ? 0 : 1
                endBreak()
                rep.messages.append("\(players[rep.winner!].name) gana \(max(s0, s1))–\(min(s0, s1))")
            }
        }
        return rep
    }

    // MARK: - Bola 8 a puntos

    var points8Remaining: Int { objectBallsOnTable.map(\.id).reduce(0, +) }

    mutating func applyPoints8(_ r: SimulationResult) -> ShotReport {
        var rep = ShotReport()
        let potted = r.pocketedIDs.filter { $0 != 0 }
        let cuePotted = r.pocketedIDs.contains(0)
        let me = current, opp = 1 - current
        var reason: String? = nil
        if r.firstContactBallID == nil { reason = "La blanca no tocó ninguna bola" }
        else if cuePotted { reason = "Blanca a tronera" }
        else if isBreakShot && potted.isEmpty && r.objectBallsThatHitCushion.count < 4 { reason = "Saque ilegal: menos de 4 bolas a banda" }
        else if !isBreakShot && potted.isEmpty && !r.railAfterFirstContact { reason = "Ninguna bola tocó banda tras el contacto" }
        if let reason {
            for id in potted { respotPoolBall(id) }
            players[opp].score += Self.points8Foul
            rep.foulPoints = Self.points8Foul
            endBreak()
            return foulPool(&rep, reason: "\(reason) (+\(Self.points8Foul) para el rival)", zone: cuePotted ? .behindHeadString : .anywhere)
        }
        ballInHand = .none
        players[me].consecutiveFouls = 0
        let pts = potted.reduce(0, +)
        players[me].score += pts
        currentBreak += pts
        rep.pointsScored = pts
        if pts > 0 {
            rep.turnContinues = true
            rep.messages.append("+\(pts)")
        } else {
            endBreak()
            switchTurn()
        }
        if objectBallsOnTable.isEmpty {
            let s0 = players[0].score, s1 = players[1].score
            rep.frameOver = true
            // Empate: gana quien metió la última bola.
            rep.winner = s0 == s1 ? me : (s0 > s1 ? 0 : 1)
            endBreak()
            rep.messages.append("\(players[rep.winner!].name) gana \(max(s0, s1))–\(min(s0, s1))\(s0 == s1 ? " (metió la última)" : "")")
        }
        return rep
    }

    // MARK: - Sinuquinha

    mutating func applySinuquinha(_ r: SimulationResult, before: [Ball]) -> ShotReport {
        var rep = applyEightBall(r, calledPocket: nil, before: before)
        if rep.foul && !rep.frameOver { sinuquinhaPenalty(&rep) }
        return rep
    }

    /// El rival (ya es su turno) retira su bola más baja.
    mutating func sinuquinhaPenalty(_ rep: inout ShotReport) {
        let opp = players[current]
        guard let g = opp.group, !tableOpen else { return }
        guard let low = objectBallsOnTable.map(\.id).filter({ $0 != 8 && g.contains($0) }).min(),
              let i = index(of: low) else { return }
        balls[i].state = .pocketed
        balls[i].pocket = nil
        rep.removedID = low
        rep.messages.append("\(opp.name) retira la \(low): una menos que meter")
    }

    // MARK: - Bolinho

    mutating func cueBackToHead() {
        guard let i = index(of: 0), !balls[i].isOnTable else { return }
        let p = Vec2(markings.headStringX - 0.1, 0)
        balls[i].state = .stationary
        balls[i].pocket = nil
        balls[i].pos = p
        if !isFree(p, ignoring: 0) { balls[i].pos = findFreeSpot(near: p) }
    }

    mutating func applyBolinho(_ r: SimulationResult) -> ShotReport {
        var rep = ShotReport()
        let potted = r.pocketedIDs.filter { $0 != 0 }
        let me = current
        let reason: String? = r.firstContactBallID == nil ? "la blanca no tocó ninguna bola"
            : r.pocketedIDs.contains(0) ? "blanca a tronera" : nil
        ballInHand = .none
        if let reason {
            for id in potted { respotPoolBall(id) }
            cueBackToHead()
            rep.foul = true
            rep.foulReason = reason
            players[me].consecutiveFouls += 1
            switchTurn()
            rep.messages.append("Falta: \(reason)\(potted.isEmpty ? "" : " (las bolas vuelven)"). Turno de \(players[current].name)")
            return rep
        }
        players[me].consecutiveFouls = 0
        if !potted.isEmpty {
            if objectBallsOnTable.isEmpty {
                rep.frameOver = true
                rep.winner = me
                rep.messages.append("\(players[me].name) mete la última y gana")
                return rep
            }
            rep.turnContinues = true
        } else {
            switchTurn()
        }
        return rep
    }

    // MARK: - Pirámide rusa

    /// Elige la bola con la que tirar: pasa a ser la bola 0 (su aspecto viaja con ella).
    @discardableResult
    mutating func selectStriker(_ id: Int) -> Bool {
        guard mode == .pyramid, id != 0, let a = index(of: 0), let b = index(of: id), balls[b].isOnTable else { return false }
        balls[a].id = id
        balls[b].id = 0
        balls.sort { $0.id < $1.id }
        return true
    }

    private mutating func pyramidInHand() {
        let p = Vec2(markings.headStringX - 0.15, 0)
        if let i = index(of: 0), !balls[i].isOnTable {
            balls[i].state = .stationary
            balls[i].pocket = nil
            balls[i].pos = p
        }
        ballInHand = .behindHeadString
        if !isValidCuePlacement(cueBall.pos) { balls[cueIndex].pos = findFreeSpot(near: p) }
    }

    private mutating func pyramidWin(_ rep: inout ShotReport) {
        for k in 0..<2 where players[k].score >= Self.pyramidTarget {
            rep.frameOver = true
            rep.winner = k
            rep.messages.append("\(players[k].name) llega a \(Self.pyramidTarget) y gana \(players[k].score)–\(players[1 - k].score)")
            return
        }
        if objectBallsOnTable.isEmpty {
            rep.frameOver = true
            rep.winner = players[0].score >= players[1].score ? 0 : 1
        }
    }

    mutating func pyramidPenalty(_ rep: inout ShotReport, _ reason: String, potted: [Int], cuePotted: Bool) -> ShotReport {
        for id in potted { respotPoolBall(id) }
        let me = current, opp = 1 - current
        rep.foul = true
        rep.foulReason = reason
        rep.foulPoints = 1
        players[opp].score += 1
        players[me].consecutiveFouls += 1
        // Bola de castigo: el rival se lleva una bola de la mesa (la más cercana a una tronera).
        let pockets = table.pockets
        func near(_ b: Ball) -> Double { pockets.map { $0.center.distance(to: b.pos) }.min() ?? 0 }
        let left = objectBallsOnTable.sorted { near($0) < near($1) }
        if left.count > 1, let i = index(of: left[0].id) {
            balls[i].state = .pocketed
            balls[i].pocket = nil
        }
        endBreak()
        switchTurn()
        rep.messages.append("Falta: \(reason). +1 para \(players[opp].name)")
        if cuePotted { pyramidInHand() } else { ballInHand = .none }
        pyramidWin(&rep)
        return rep
    }

    mutating func applyPyramid(_ r: SimulationResult) -> ShotReport {
        var rep = ShotReport()
        let potted = r.pocketedIDs.filter { $0 != 0 }
        let cuePotted = r.pocketedIDs.contains(0)
        let me = current
        var reason: String? = nil
        if r.firstContactBallID == nil { reason = "la bola no tocó ninguna otra" }
        else if potted.isEmpty && !cuePotted && !r.railAfterFirstContact { reason = "ninguna bola llegó a banda" }
        if let reason { return pyramidPenalty(&rep, reason, potted: potted, cuePotted: cuePotted) }
        let pts = potted.count + (cuePotted ? 1 : 0)
        players[me].consecutiveFouls = 0
        players[me].score += pts
        currentBreak += pts
        rep.pointsScored = pts
        if pts > 0 {
            rep.turnContinues = true
            rep.messages.append(cuePotted ? "+\(pts) (entra también la bola que tiras: sigues con bola en mano)" : "+\(pts)")
            if cuePotted { pyramidInHand() } else { ballInHand = .none }
        } else {
            ballInHand = .none
            endBreak()
            switchTurn()
        }
        pyramidWin(&rep)
        if rep.frameOver { endBreak() }
        return rep
    }
}
