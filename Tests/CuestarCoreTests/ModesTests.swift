import XCTest
#if canImport(CuestarCore)
@testable import CuestarCore
#else
@testable import Cuestar
#endif

/// Sinuca, bola 8 a puntos, sinuquinha, bolinho y pirámide rusa (como web/tests/modes.test.mjs).
final class ModesTests: XCTestCase {
    let players = [PlayerState(name: "A", isCPU: false), PlayerState(name: "B", isCPU: true)]
    let red = 101

    func result(_ state: GameState, _ events: [SimEvent]) -> SimulationResult {
        var balls = state.balls
        for e in events {
            if case .pocket(let id, let p, _) = e, let i = balls.firstIndex(where: { $0.id == id }) {
                balls[i].state = .pocketed
                balls[i].pocket = p
            }
        }
        return SimulationResult(events: events, frames: [], finalBalls: balls, paths: [], duration: 1)
    }
    func bb(_ a: Int, _ b: Int) -> SimEvent { .ballBall(a, b, time: 0.1) }
    func cu(_ b: Int) -> SimEvent { .cushion(ball: b, rail: true, time: 0.5) }
    func pk(_ b: Int, _ p: PocketID = .topLeft) -> SimEvent { .pocket(ball: b, pocket: p, time: 0.6) }
    func clear(_ s: inout GameState, keep: Set<Int>) {
        for i in s.balls.indices where !keep.contains(s.balls[i].id) { s.balls[i].state = .pocketed }
    }

    func testSinucaSetup() {
        let s = GameState(mode: .sinuca, players: players, seed: 1)
        XCTAssertEqual(s.balls.map(\.id), [0, 2, 3, 4, 5, 6, 7, red])
        XCTAssertLessThan(GameMode.sinuca.tableSpec.cornerPocketWidth, GameMode.snooker15.tableSpec.cornerPocketWidth)
        XCTAssertEqual(s.sinucaOnBall(), red)
        XCTAssertEqual(s.ballInHand, .inD)
        XCTAssertTrue(s.mode.isScored)
        XCTAssertFalse(s.mode.isSnooker)
    }

    func testSinucaOnBallThenFreeShot() {
        var s = GameState(mode: .sinuca, players: players, seed: 1)
        var rep = s.apply(result(s, [bb(0, red), pk(red)]))
        XCTAssertFalse(rep.foul); XCTAssertTrue(rep.turnContinues)
        XCTAssertEqual(s.players[0].score, 1)
        XCTAssertEqual(s.sinucaState, .free)
        XCTAssertEqual(s.sinucaOnBall(), 2)
        rep = s.apply(result(s, [bb(0, 7), pk(7)]))
        XCTAssertFalse(rep.foul)
        XCTAssertEqual(s.players[0].score, 8)
        XCTAssertTrue(s.ball(7)!.isOnTable)
        XCTAssertEqual(s.sinucaState, .start)
    }

    func testSinucaRiskyMissIsSeven() {
        var s = GameState(mode: .sinuca, players: players, seed: 1)
        let rep = s.apply(result(s, [bb(0, 6), cu(6)]))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(s.players[1].score, 7)
        XCTAssertEqual(s.current, 1)
        XCTAssertEqual(s.ballInHand, .inD)
    }

    func testSinucaRiskyPotForcesOnBall() {
        var s = GameState(mode: .sinuca, players: players, seed: 1)
        _ = s.apply(result(s, [bb(0, 7), pk(7)]))
        XCTAssertEqual(s.players[0].score, 7)
        XCTAssertEqual(s.sinucaState, .mustOn)
        XCTAssertEqual(s.legalTargets, [red])
        let rep = s.apply(result(s, [bb(0, 5), cu(5)]))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(s.players[1].score, 7)
    }

    func testSinucaCuePottedRespots() {
        var s = GameState(mode: .sinuca, players: players, seed: 1)
        let rep = s.apply(result(s, [bb(0, red), pk(red), pk(0, .bottomLeft)]))
        XCTAssertTrue(rep.foul)
        XCTAssertTrue(s.ball(red)!.isOnTable)
        XCTAssertEqual(s.players[0].score, 0)
        XCTAssertTrue(s.cueBall.isOnTable)
    }

    func testSinucaLastBallHigherScoreWins() {
        var s = GameState(mode: .sinuca, players: players, seed: 1)
        clear(&s, keep: [0, 7])
        s.players[0].score = 20; s.players[1].score = 30
        let rep = s.apply(result(s, [bb(0, 7), pk(7)]))
        XCTAssertTrue(rep.frameOver)
        XCTAssertEqual(rep.winner, 1)
    }

    func testPoints8() {
        var s = GameState(mode: .points8, players: players, seed: 3)
        XCTAssertEqual(s.points8Remaining, 120)
        s.isBreakShot = false
        var rep = s.apply(result(s, [bb(0, 12), pk(12), pk(8, .topRight)]))
        XCTAssertFalse(rep.foul); XCTAssertTrue(rep.turnContinues)
        XCTAssertEqual(s.players[0].score, 20)
        rep = s.apply(result(s, [bb(0, 3), pk(3), pk(0, .bottomLeft)]))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(s.players[1].score, 4)
        XCTAssertTrue(s.ball(3)!.isOnTable)
        XCTAssertEqual(s.current, 1)
    }

    func testPoints8EmptyTable() {
        var s = GameState(mode: .points8, players: players, seed: 3)
        s.isBreakShot = false
        clear(&s, keep: [0, 15])
        s.players[0].score = 50; s.players[1].score = 60
        let rep = s.apply(result(s, [bb(0, 15), pk(15)]))
        XCTAssertTrue(rep.frameOver)
        XCTAssertEqual(rep.winner, 0)
    }

    func midGame(_ s: inout GameState) {
        s.isBreakShot = false; s.tableOpen = false
        s.players[0].group = .solids; s.players[1].group = .stripes
    }

    func testSinuquinhaPenalty() {
        var s = GameState(mode: .sinuquinha, players: players, seed: 3)
        XCTAssertEqual(s.R, 0.026)
        XCTAssertLessThan(s.table.spec.length, 2.1)
        midGame(&s)
        let rep = s.apply(result(s, [bb(0, 9), cu(9)]))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(s.current, 1)
        XCTAssertEqual(s.ballInHand, .none)
        XCTAssertEqual(rep.removedID, 9)
        XCTAssertFalse(s.ball(9)!.isOnTable)
    }

    func testSinuquinhaNoRailFoulAndCueBack() {
        var s = GameState(mode: .sinuquinha, players: players, seed: 3)
        midGame(&s)
        var rep = s.apply(result(s, [bb(0, 1)]))
        XCTAssertFalse(rep.foul, "sin banda obligatoria")
        s.current = 0
        rep = s.apply(result(s, [bb(0, 1), pk(0, .bottomLeft)]))
        XCTAssertTrue(rep.foul)
        XCTAssertTrue(s.cueBall.isOnTable)
        XCTAssertEqual(s.ballInHand, .none)
    }

    func testBolinho() {
        var s = GameState(mode: .bolinho, players: players, seed: 3)
        XCTAssertEqual(s.objectBallsOnTable.map(\.id).sorted(), [1, 2, 3])
        s.isBreakShot = false
        var rep = s.apply(result(s, [bb(0, 3), pk(3)]))
        XCTAssertTrue(rep.turnContinues)
        rep = s.apply(result(s, [bb(0, 2), pk(2), pk(0, .bottomLeft)]))
        XCTAssertTrue(rep.foul)
        XCTAssertTrue(s.ball(2)!.isOnTable)
        XCTAssertEqual(s.current, 1)
        clear(&s, keep: [0, 1])
        rep = s.apply(result(s, [bb(0, 1), pk(1)]))
        XCTAssertTrue(rep.frameOver)
        XCTAssertEqual(rep.winner, 1)
    }

    func testPyramid() {
        var s = GameState(mode: .pyramid, players: players, seed: 3)
        XCTAssertEqual(s.objectBallsOnTable.count, 15)
        XCTAssertEqual(s.cueBall.kind, .pyrCue)
        XCTAssertEqual(s.R, 0.034)
        s.isBreakShot = false; s.ballInHand = .none
        let k = s.ball(5)!.kind
        XCTAssertTrue(s.selectStriker(5))
        XCTAssertEqual(s.cueBall.kind, k)
        var rep = s.apply(result(s, [bb(0, 7), pk(7), pk(0, .bottomLeft)]))
        XCTAssertEqual(s.players[0].score, 2)
        XCTAssertTrue(rep.turnContinues)
        XCTAssertEqual(s.ballInHand, .behindHeadString)
        let before = s.objectBallsOnTable.count
        rep = s.apply(result(s, []))
        XCTAssertTrue(rep.foul)
        XCTAssertEqual(s.players[1].score, 1)
        XCTAssertEqual(s.objectBallsOnTable.count, before - 1)
        s.players[1].score = 7
        s.ballInHand = .none
        rep = s.apply(result(s, [bb(0, 3), pk(3)]))
        XCTAssertTrue(rep.frameOver)
        XCTAssertEqual(rep.winner, 1)
    }

    func testTimeFoulsNewModes() {
        var s = GameState(mode: .sinuca, players: players, seed: 1)
        s.applyTimeFoul()
        XCTAssertEqual(s.players[1].score, 7)
        var p = GameState(mode: .pyramid, players: players, seed: 1)
        p.isBreakShot = false
        p.applyTimeFoul()
        XCTAssertEqual(p.players[1].score, 1)
        var q = GameState(mode: .sinuquinha, players: players, seed: 3)
        midGame(&q)
        let rep = q.applyTimeFoul()
        XCTAssertEqual(rep.removedID, 9)
    }

    /// La IA termina una partida de cada modo nuevo sin bloquearse.
    func testAIPlaysNewModes() {
        for mode in [GameMode.sinuca, .points8, .sinuquinha, .bolinho, .pyramid] {
            var s = GameState(mode: mode, players: players, seed: 7)
            let ai = AIPlayer(difficulty: .hard)
            var rng = SeededRNG(seed: 11)
            var shots = 0
            while !s.frameOver && shots < 160 {
                var d = ai.decide(state: s, rng: &rng, timeBudget: 0.08)
                if case .snookerFoul = s.pendingDecision { s.resolveSnookerFoulDecision(playOn: true, takeFreeBall: false) }
                if let id = d.striker { XCTAssertTrue(s.selectStriker(id)) }
                if let p = d.cuePlacement, s.ballInHand != .none { s.balls[s.cueIndex].pos = p; s.balls[s.cueIndex].state = .stationary }
                let sim = Simulator(table: s.table, physics: s.mode.physics, cue: s.mode.cue)
                var cfg = Simulator.Config(); cfg.recordFrames = false
                if d.shot.power < 0.05 { d.shot.power = 0.3 }
                let res = sim.simulate(balls: s.balls, shot: d.shot, cueIndex: s.cueIndex, config: cfg)
                _ = s.apply(res, calledPocket: s.requiresCalledPocket ? d.calledPocket : nil)
                shots += 1
            }
            print("IA \(mode.rawValue): \(shots) tiros, fin \(s.frameOver), \(s.players[0].score)-\(s.players[1].score)")
            XCTAssertGreaterThan(shots, 0)
        }
    }
}
