import Foundation

extension GameState {
    /// Falta por agotar el reloj de tiro (como en el Shoot Out y en el pool profesional).
    /// Snooker: 4 puntos (o el valor del color en juego en la fase final) y decide el rival.
    /// Pool: bola en mano para el rival; en 9 bolas cuenta para las tres faltas seguidas.
    @discardableResult
    mutating func applyTimeFoul() -> ShotReport {
        var rep = ShotReport()
        rep.foul = true
        rep.foulReason = "Tiempo agotado"
        let me = current, opp = 1 - current
        if mode == .sinuca {
            rep = ShotReport()
            _ = sinucaFoulPublic(&rep, "tiempo agotado")
        } else if mode == .points8 {
            players[opp].score += Self.points8Foul
            rep.foulPoints = Self.points8Foul
            endBreak()
            _ = foulPool(&rep, reason: "Tiempo agotado (+\(Self.points8Foul) para el rival)", zone: .anywhere)
        } else if mode == .pyramid {
            _ = pyramidPenalty(&rep, "tiempo agotado", potted: [], cuePotted: false)
        } else if mode == .bolinho {
            rep.messages.append("Tiempo agotado. Turno de \(players[opp].name)")
            switchTurn()
        } else if mode == .sinuquinha {
            _ = foulPool(&rep, reason: "Tiempo agotado", zone: .none)
            sinuquinhaPenalty(&rep)
        } else if mode.isSnooker {
            var pts = 4
            if case .clearance(let c) = snookerPhase { pts = max(4, c.value) }
            rep.foulPoints = pts
            players[opp].score += pts
            players[me].consecutiveFouls += 1
            rep.messages.append("Falta: tiempo agotado. \(pts) puntos para \(players[opp].name)")
            endBreak()
            if case .clearance = snookerPhase {
            } else if redsOnTable > 0 {
                snookerPhase = .red
            } else {
                snookerPhase = .clearance(lowestColourOnTable() ?? .black)
            }
            freeBall = false
            switchTurn()
            if ballInHand != .inD { ballInHand = .none }
            pendingDecision = .snookerFoul(freeBallAvailable: false)
        } else {
            _ = foulPool(&rep, reason: "Tiempo agotado", zone: .anywhere)
            if mode == .nineBall && players[me].consecutiveFouls >= 3 {
                rep.frameOver = true
                rep.winner = opp
                rep.messages.append("\(players[me].name) hace tres faltas seguidas y pierde")
            }
        }
        isBreakShot = false
        if rep.frameOver {
            frameOver = true
            winner = rep.winner
            if let w = rep.winner { players[w].framesWon += 1 }
        }
        lastReport = rep
        return rep
    }
}
