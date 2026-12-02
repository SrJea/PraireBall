import XCTest
#if canImport(CuestarCore)
@testable import CuestarCore
#else
@testable import Cuestar
#endif

final class RulesTests: XCTestCase {
    let players = [PlayerState(name: "A", isCPU: false), PlayerState(name: "B", isCPU: true)]

    /// Construye un resultado sintético a partir de eventos.
    func result(_ state: GameState, events: [SimEvent], moved: [Int: Vec2] = [:]) -> SimulationResult {
        var balls = state.balls
        for e in events {
            if case .pocket(let id, let p, _) = e, let i = balls.firstIndex(where: { $0.id == id }) {
                balls[i].state = .pocketed
                balls[i].pocket = p
            }
        }
        for (id, p) in moved { if let i = balls.firstIndex(where: { $0.id == id }) { balls[i].pos = p } }
        return SimulationResult(events: events, frames: [], finalBalls: balls, paths: [], duration: 1)
    }

    // MARK: Snooker

    func snookerAfterBreak() -> GameState {
        var s = GameState(mode: .snooker15, players: players, seed: 1)
        s.isBreakShot = false
        s.ballInHand = .none
        return s
    }

    func testSnookerMissIsFourPoints() {
        var s = snookerAfterBreak()
        let rep = s.apply(result(s, events: []))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(rep.foulPoints, 4)
        XCTAssertEqual(s.players[1].score, 4)
        XCTAssertEqual(s.current, 1)
    }

    func testSnookerPottingBlackWhenOnRedIsSeven() {
        var s = snookerAfterBreak()
        let rep = s.apply(result(s, events: [.ballBall(0, 101, time: 0.1), .pocket(ball: 7, pocket: .topRight, time: 1)]))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(rep.foulPoints, 7)
        XCTAssertTrue(s.ball(7)!.isOnTable, "la negra se recoloca")
        XCTAssertEqual(s.ball(7)!.pos, s.markings.blackSpot)
    }

    func testSnookerRedThenColourSequence() {
        var s = snookerAfterBreak()
        var rep = s.apply(result(s, events: [.ballBall(0, 101, time: 0.1), .pocket(ball: 101, pocket: .topLeft, time: 1)]))
        XCTAssertFalse(rep.foul)
        XCTAssertTrue(rep.turnContinues)
        XCTAssertEqual(s.snookerPhase, .colour)
        XCTAssertEqual(s.players[0].score, 1)
        rep = s.apply(result(s, events: [.ballBall(0, 6, time: 0.1), .pocket(ball: 6, pocket: .topLeft, time: 1)]))
        XCTAssertFalse(rep.foul)
        XCTAssertEqual(s.players[0].score, 7)
        XCTAssertEqual(s.currentBreak, 7)
        XCTAssertEqual(s.snookerPhase, .red)
        XCTAssertTrue(s.ball(6)!.isOnTable, "el color se recoloca mientras quedan rojas")
    }

    func testSnookerHittingColourWhenOnRedIsFoulWithColourValue() {
        var s = snookerAfterBreak()
        let rep = s.apply(result(s, events: [.ballBall(0, 5, time: 0.1)]))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(rep.foulPoints, 5)
    }

    func testSnookerClearanceAndFrameEnd() {
        var s = GameState(mode: .snooker6, players: players, seed: 1)
        s.isBreakShot = false
        s.ballInHand = .none
        for i in s.balls.indices where s.balls[i].isRed || (s.balls[i].snookerColour.map { $0 < .black } ?? false) {
            s.balls[i].state = .pocketed
        }
        s.snookerPhase = .clearance(.black)
        s.players[0].score = 40
        s.players[1].score = 35
        let rep = s.apply(result(s, events: [.ballBall(0, 7, time: 0.1), .pocket(ball: 7, pocket: .topRight, time: 1)]))
        XCTAssertTrue(rep.frameOver)
        XCTAssertEqual(rep.winner, 0)
        XCTAssertEqual(s.players[0].framesWon, 1)
    }

    func testSnookerTieRespotsBlack() {
        var s = GameState(mode: .snooker6, players: players, seed: 1)
        s.isBreakShot = false
        s.ballInHand = .none
        for i in s.balls.indices where s.balls[i].id != 0 && s.balls[i].snookerColour != .black { s.balls[i].state = .pocketed }
        s.snookerPhase = .clearance(.black)
        s.players[0].score = 33
        s.players[1].score = 40
        let rep = s.apply(result(s, events: [.ballBall(0, 7, time: 0.1), .pocket(ball: 7, pocket: .topRight, time: 1)]))
        XCTAssertFalse(rep.frameOver)
        XCTAssertTrue(s.respottedBlack)
        XCTAssertTrue(s.ball(7)!.isOnTable)
        XCTAssertEqual(s.ballInHand, .inD)
    }

    func testFreeBallWhenSnookered() {
        var s = snookerAfterBreak()
        // Dejar una sola roja y taparla con la azul.
        for i in s.balls.indices where s.balls[i].isRed && s.balls[i].id != 101 { s.balls[i].state = .pocketed }
        let R = s.R
        s.balls[s.index(of: 101)!].pos = Vec2(0.8, 0)
        s.balls[s.index(of: 5)!].pos = Vec2(0.4, 0)
        s.balls[s.cueIndex].pos = Vec2(0.0, 0)
        XCTAssertTrue(s.isSnookered())
        s.balls[s.index(of: 5)!].pos = Vec2(0.4, 10 * R)
        XCTAssertFalse(s.isSnookered())
    }

    // MARK: 8 bolas

    func eightBallOpen() -> GameState {
        var s = GameState(mode: .eightBall, players: players, seed: 3)
        s.isBreakShot = false
        s.ballInHand = .none
        return s
    }

    func testEightBallEarlyEightLoses() {
        var s = eightBallOpen()
        let rep = s.apply(result(s, events: [.ballBall(0, 1, time: 0.1), .pocket(ball: 8, pocket: .topLeft, time: 1)]))
        XCTAssertTrue(rep.frameOver)
        XCTAssertEqual(rep.winner, 1)
    }

    func testEightBallGroupAssignment() {
        var s = eightBallOpen()
        let rep = s.apply(result(s, events: [.ballBall(0, 3, time: 0.1), .pocket(ball: 3, pocket: .topLeft, time: 1)]))
        XCTAssertFalse(rep.foul)
        XCTAssertTrue(rep.turnContinues)
        XCTAssertEqual(s.players[0].group, .solids)
        XCTAssertEqual(s.players[1].group, .stripes)
        XCTAssertFalse(s.tableOpen)
    }

    func testEightBallWrongGroupFirstIsFoul() {
        var s = eightBallOpen()
        s.tableOpen = false
        s.players[0].group = .solids
        s.players[1].group = .stripes
        let rep = s.apply(result(s, events: [.ballBall(0, 12, time: 0.1), .cushion(ball: 12, rail: true, time: 0.5)]))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(s.ballInHand, .anywhere)
        XCTAssertEqual(s.current, 1)
    }

    func testEightBallLegalWinWithCalledPocket() {
        var s = eightBallOpen()
        s.tableOpen = false
        s.players[0].group = .solids
        s.players[1].group = .stripes
        for i in s.balls.indices where (1...7).contains(s.balls[i].id) { s.balls[i].state = .pocketed }
        XCTAssertTrue(s.requiresCalledPocket)
        var t = s
        let win = t.apply(result(t, events: [.ballBall(0, 8, time: 0.1), .pocket(ball: 8, pocket: .topLeft, time: 1)]), calledPocket: .topLeft)
        XCTAssertEqual(win.winner, 0)
        let lose = s.apply(result(s, events: [.ballBall(0, 8, time: 0.1), .pocket(ball: 8, pocket: .topLeft, time: 1)]), calledPocket: .bottomLeft)
        XCTAssertEqual(lose.winner, 1)
    }

    func testEightBallNoRailFoul() {
        var s = eightBallOpen()
        let rep = s.apply(result(s, events: [.ballBall(0, 2, time: 0.1)]))
        XCTAssertTrue(rep.foul)
    }

    // MARK: Heyball

    func testHeyballIllegalBreakIsFoul() {
        var s = GameState(mode: .heyball, players: players, seed: 2)
        let rep = s.apply(result(s, events: [.ballBall(0, 1, time: 0.1), .cushion(ball: 1, rail: true, time: 0.4)]))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(s.current, 1)
    }

    func testHeyballScratchOnBreakBehindHeadString() {
        var s = GameState(mode: .heyball, players: players, seed: 2)
        let ev: [SimEvent] = [.ballBall(0, 1, time: 0.1)] + (1...5).map { .cushion(ball: $0, rail: true, time: 0.5) } + [.pocket(ball: 0, pocket: .topLeft, time: 1)]
        _ = s.apply(result(s, events: ev))
        XCTAssertEqual(s.ballInHand, .behindHeadString)
        XCTAssertTrue(s.cueBall.isOnTable)
    }

    // MARK: 9 bolas

    func testNineBallLegalNineWins() {
        var s = GameState(mode: .nineBall, players: players, seed: 5)
        s.isBreakShot = false
        s.ballInHand = .none
        let rep = s.apply(result(s, events: [.ballBall(0, 1, time: 0.1), .ballBall(1, 9, time: 0.2), .pocket(ball: 9, pocket: .topRight, time: 1)]))
        XCTAssertTrue(rep.frameOver)
        XCTAssertEqual(rep.winner, 0)
    }

    func testNineBallWrongFirstContactFoulRespotsNine() {
        var s = GameState(mode: .nineBall, players: players, seed: 5)
        s.isBreakShot = false
        s.ballInHand = .none
        let rep = s.apply(result(s, events: [.ballBall(0, 9, time: 0.1), .pocket(ball: 9, pocket: .topRight, time: 1)]))
        XCTAssertTrue(rep.foul)
        XCTAssertFalse(rep.frameOver)
        XCTAssertTrue(s.ball(9)!.isOnTable)
    }

    func testNineBallThreeFoulsLoses() {
        var s = GameState(mode: .nineBall, players: players, seed: 5)
        s.isBreakShot = false
        s.players[0].consecutiveFouls = 2
        let rep = s.apply(result(s, events: []))
        XCTAssertTrue(rep.frameOver)
        XCTAssertEqual(rep.winner, 1)
    }

    // MARK: Guía y IA

    func testAimGuideFindsTargetAndBounces() {
        let s = GameState(mode: .eightBall, players: players, seed: 1)
        let apex = s.objectBallsOnTable.min { $0.pos.x < $1.pos.x }!
        let g = AimGuide.geometric(state: s, angle: (apex.pos - s.cueBall.pos).angle, cueBounces: 0, objectBounces: 0)
        XCTAssertEqual(g.targetID, apex.id)
        let away = AimGuide.geometric(state: s, angle: .pi * 0.62, cueBounces: 2, objectBounces: 0)
        XCTAssertGreaterThanOrEqual(away.cueRay.points.count, 3)
    }

    func testAIProducesNonFoulShotOnSimpleLayout() {
        var s = GameState(mode: .nineBall, players: players, seed: 5)
        s.isBreakShot = false
        s.ballInHand = .none
        for i in s.balls.indices where s.balls[i].id > 1 && s.balls[i].id != 9 { s.balls[i].state = .pocketed }
        s.balls[s.index(of: 1)!].pos = Vec2(0.6, 0.3)
        s.balls[s.index(of: 9)!].pos = Vec2(-0.6, -0.3)
        s.balls[s.cueIndex].pos = Vec2(0.2, 0.1)
        var rng = SeededRNG(seed: 9)
        let ai = AIPlayer(difficulty: .pro)
        let d = ai.decide(state: s, rng: &rng)
        let sim = Simulator(table: s.table, physics: s.mode.physics, cue: s.mode.cue)
        let res = sim.simulate(balls: s.balls, shot: d.shot, config: .init(recordFrames: false))
        var after = s
        let rep = after.apply(res)
        XCTAssertFalse(rep.foul, "la IA cometió falta: \(rep.foulReason ?? "")")
        XCTAssertEqual(res.firstContactBallID, 1)
    }

    func testAISnookerBreakOffIsLegal() {
        let s = GameState(mode: .snooker6, players: players, seed: 3)
        var rng = SeededRNG(seed: 4)
        // Sin error de puntería para comprobar que el plan en sí es legal.
        let ai = AIPlayer(profile: AIProfile(noise: 0, level: .easy))
        let d = ai.decide(state: s, rng: &rng)
        var work = s
        if let p = d.cuePlacement { work.balls[work.cueIndex].pos = p }
        XCTAssertTrue(work.markings.isInD(work.cueBall.pos))
        let sim = Simulator(table: work.table, physics: work.mode.physics, cue: work.mode.cue)
        let res = sim.simulate(balls: work.balls, shot: d.shot, config: .init(recordFrames: false))
        let rep = work.apply(res)
        // Un fallo claro aleatorio puede ocurrir; sin él, el saque debe tocar una roja.
        if !rep.foul { XCTAssertTrue(work.ball(res.firstContactBallID ?? -1)?.isRed ?? false) }
    }

    func testTimeFoulSnookerAndPool() {
        var s = GameState(mode: .snooker6, players: players, seed: 1)
        let rep = s.applyTimeFoul()
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(s.players[1].score, 4)
        XCTAssertEqual(s.current, 1)
        XCTAssertEqual(s.pendingDecision, .snookerFoul(freeBallAvailable: false))

        var p = GameState(mode: .nineBall, players: players, seed: 1)
        p.isBreakShot = false
        p.applyTimeFoul()
        XCTAssertEqual(p.current, 1)
        XCTAssertEqual(p.ballInHand, .anywhere)
    }
}
