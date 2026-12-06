import Foundation

/// 8 bolas (WPA, con la 8 cantada como en los juegos móviles), Heyball y 9 bolas (WPA).
extension GameState {

    private func objectBallsOnTable(in balls: [Ball]) -> [Int] {
        balls.filter { $0.id != 0 && $0.isOnTable }.map(\.id)
    }

    // MARK: - 8 bolas / Heyball

    mutating func applyEightBall(_ r: SimulationResult, calledPocket: PocketID?, before: [Ball]) -> ShotReport {
        var rep = ShotReport()
        let first = r.firstContactBallID
        let potted = r.pocketedIDs.filter { $0 != 0 }
        let cuePotted = r.pocketedIDs.contains(0)
        let eightPotted = potted.contains(8)
        let me = current
        let shootingEight = isShootingEightBefore(before)
        // Sinuquinha: sin bola en mano, sin saque de 4 bandas ni banda obligatoria.
        let bar = mode == .sinuquinha
        let foulZone: BallInHandZone = bar ? .none : .anywhere

        var foul = false
        var reason: String? = nil
        func addFoul(_ m: String) { if !foul { reason = m }; foul = true }

        if isBreakShot {
            let legalBreak = !potted.isEmpty || r.objectBallsThatHitCushion.count >= 4
            if !legalBreak && !bar { addFoul("Saque ilegal: menos de 4 bolas a banda") }
            if cuePotted { addFoul("Blanca a tronera en el saque") }
            if first == nil { addFoul("La blanca no tocó ninguna bola") }
            if eightPotted {
                respotPoolBall(8)
                rep.messages.append("La 8 entró en el saque: se recoloca")
            }
            if foul {
                return foulPool(&rep, reason: reason, zone: bar ? .none : cuePotted ? .behindHeadString : .anywhere)
            }
            players[me].consecutiveFouls = 0
            ballInHand = .none
            rep.turnContinues = potted.contains { $0 != 8 }
            if !rep.turnContinues { switchTurn() }
            rep.messages.append(rep.turnContinues ? "Buen saque, mesa abierta" : "Mesa abierta")
            return rep
        }

        // Primer contacto
        if let f = first {
            if tableOpen {
                if f == 8 { addFoul("Con la mesa abierta no se puede tocar la 8 primero") }
            } else if let g = players[me].group {
                if shootingEight {
                    if f != 8 { addFoul("Debía tocar primero la 8") }
                } else if !g.contains(f) {
                    addFoul("Primera bola de \(g == .solids ? "las rayadas" : "las lisas") o la 8")
                }
            }
        } else {
            addFoul("La blanca no tocó ninguna bola")
        }
        if cuePotted { addFoul("Blanca a tronera") }
        if !bar && first != nil && potted.isEmpty && !r.railAfterFirstContact {
            addFoul("Ninguna bola tocó banda tras el contacto")
        }

        // La 8
        if eightPotted {
            let pocket = r.pocket(of: 8)
            let callOK = mode != .eightBall || calledPocket == nil || calledPocket == pocket
            if shootingEight && !foul && callOK {
                rep.frameOver = true
                rep.winner = me
                rep.messages.append("\(players[me].name) mete la 8 y gana")
            } else {
                rep.frameOver = true
                rep.winner = 1 - me
                let why: String
                if !shootingEight { why = "metió la 8 antes de tiempo" }
                else if !callOK { why = "metió la 8 en una tronera no cantada" }
                else { why = "metió la 8 con falta" }
                rep.messages.append("\(players[me].name) \(why). Gana \(players[1 - me].name)")
                rep.foul = foul
                rep.foulReason = reason
            }
            return rep
        }

        if foul { return foulPool(&rep, reason: reason, zone: foulZone) }

        players[me].consecutiveFouls = 0
        ballInHand = .none

        // Asignación de grupos con la mesa abierta: el grupo de la primera bola metida.
        if tableOpen, let firstPotted = potted.first(where: { $0 != 8 }) {
            let g: PoolGroup = PoolGroup.solids.contains(firstPotted) ? .solids : .stripes
            players[me].group = g
            players[1 - me].group = g.opposite
            tableOpen = false
            rep.messages.append("\(players[me].name) juega con \(g.name.lowercased())")
        }

        if let g = players[me].group {
            rep.turnContinues = potted.contains { g.contains($0) }
        } else {
            rep.turnContinues = false
        }
        if !rep.turnContinues { switchTurn() }
        return rep
    }

    private func isShootingEightBefore(_ before: [Ball]) -> Bool {
        guard !tableOpen, let g = players[current].group else { return false }
        return !before.contains { $0.id != 0 && $0.isOnTable && g.contains($0.id) }
    }

    mutating func foulPool(_ rep: inout ShotReport, reason: String?, zone: BallInHandZone) -> ShotReport {
        rep.foul = true
        rep.foulReason = reason
        players[current].consecutiveFouls += 1
        rep.messages.append(zone == .none
            ? "Falta: \(reason ?? ""). Turno de \(players[1 - current].name)"
            : "Falta: \(reason ?? ""). Bola en mano para \(players[1 - current].name)")
        switchTurn()
        ballInHand = zone
        if let i = index(of: 0), !balls[i].isOnTable {
            balls[i].state = .stationary
            balls[i].pocket = nil
            balls[i].pos = zone == .anywhere ? Vec2(markings.headStringX, 0) : Vec2(markings.headStringX - 0.1, 0)
            if !isValidCuePlacement(balls[i].pos) { balls[i].pos = findFreeSpot(near: balls[i].pos) }
        }
        return rep
    }

    /// Busca un punto libre cercano para la blanca (en la zona de bola en mano).
    func findFreeSpot(near p: Vec2) -> Vec2 {
        if isValidCuePlacement(p) { return p }
        for ring in 1...60 {
            let rad = Double(ring) * R
            for k in 0..<24 {
                let q = p + Vec2(angle: Double(k) * .pi / 12) * rad
                if isValidCuePlacement(q) { return q }
            }
        }
        return p
    }

    // MARK: - 9 bolas

    mutating func applyNineBall(_ r: SimulationResult, before: [Ball]) -> ShotReport {
        var rep = ShotReport()
        let first = r.firstContactBallID
        let potted = r.pocketedIDs.filter { $0 != 0 }
        let cuePotted = r.pocketedIDs.contains(0)
        let lowest = objectBallsOnTable(in: before).min() ?? 9
        let me = current

        var foul = false
        var reason: String? = nil
        func addFoul(_ m: String) { if !foul { reason = m }; foul = true }

        if first == nil { addFoul("La blanca no tocó ninguna bola") }
        else if first != lowest { addFoul("Debía tocar primero la \(lowest)") }
        if cuePotted { addFoul("Blanca a tronera") }
        if isBreakShot {
            if potted.isEmpty && r.objectBallsThatHitCushion.count < 4 { addFoul("Saque ilegal: menos de 4 bolas a banda") }
        } else if first != nil && potted.isEmpty && !r.railAfterFirstContact {
            addFoul("Ninguna bola tocó banda tras el contacto")
        }

        if potted.contains(9) {
            if !foul {
                rep.frameOver = true
                rep.winner = me
                rep.messages.append("\(players[me].name) mete la 9 y gana")
                return rep
            }
            respotPoolBall(9)
            rep.messages.append("La 9 entró con falta: se recoloca")
        }

        if foul {
            if players[me].consecutiveFouls + 1 >= 3 {
                rep.foul = true
                rep.foulReason = reason
                rep.frameOver = true
                rep.winner = 1 - me
                rep.messages.append("Tres faltas seguidas: gana \(players[1 - me].name)")
                return rep
            }
            if players[me].consecutiveFouls + 1 == 2 {
                rep.messages.append("Aviso: \(players[me].name) lleva dos faltas seguidas")
            }
            return foulPool(&rep, reason: reason, zone: .anywhere)
        }

        players[me].consecutiveFouls = 0
        ballInHand = .none
        rep.turnContinues = !potted.isEmpty
        if !rep.turnContinues { switchTurn() }
        return rep
    }
}
