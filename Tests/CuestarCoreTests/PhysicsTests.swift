import XCTest
#if canImport(CuestarCore)
@testable import CuestarCore
#else
@testable import Cuestar
#endif

final class PhysicsTests: XCTestCase {
    let table = TableGeometry(spec: .pool9ft)
    var sim: Simulator { Simulator(table: table, physics: .pool, cue: .pool) }

    func testBallComesToRestAndStaysOnTable() {
        let r = sim.simulate(balls: [Ball.cue(at: Vec2(-1.0, 0))], shot: Shot(angle: 0, power: 0.1))
        XCTAssertEqual(r.finalBalls[0].state, .stationary)
        XCTAssertGreaterThan(r.finalBalls[0].pos.x, -1.0)
        XCTAssertTrue(table.isInsidePlayfield(r.finalBalls[0].pos, R: BallPhysics.pool.R, margin: -1e-3))
    }

    /// Blanca a 20 cm de la bola objetivo, tiro recto hacia +x.
    private func straight(vertical: Double, power: Double = 0.12) -> (cue: Double, obj: Double, contact: Double) {
        let R = BallPhysics.pool.R
        let r = sim.simulate(balls: [Ball.cue(at: Vec2(-1.0, 0)), Ball(id: 1, kind: .pool(1), pos: Vec2(-0.8, 0))],
                             shot: Shot(angle: 0, power: power, vertical: vertical), config: .init(recordFrames: false))
        XCTAssertEqual(r.firstContactBallID, 1)
        return (r.finalBalls[0].pos.x, r.finalBalls[1].pos.x, -0.8 - 2 * R)
    }

    func testStunShotStopsCueBall() {
        let s = straight(vertical: -0.45, power: 0.2)
        print("stun: blanca \(s.cue) contacto \(s.contact) objetivo \(s.obj)")
        XCTAssertLessThan(abs(s.cue - s.contact), 0.12, "la blanca debería quedarse cerca del punto de impacto")
        XCTAssertGreaterThan(s.obj, 0)
    }

    func testDrawShotComesBack() {
        let s = straight(vertical: -1, power: 0.4)
        print("draw: blanca \(s.cue) contacto \(s.contact)")
        XCTAssertLessThan(s.cue, s.contact - 0.1, "con efecto abajo la blanca vuelve")
    }

    func testFollowShotGoesForward() {
        let s = straight(vertical: 1)
        print("follow: blanca \(s.cue) contacto \(s.contact) objetivo \(s.obj)")
        XCTAssertGreaterThan(s.cue, s.contact + 0.1, "con efecto arriba la blanca sigue")
    }

    func testSideSpinChangesCushionAngle() {
        func exitY(_ side: Double) -> Double {
            let r = sim.simulate(balls: [Ball.cue(at: Vec2(0.3, 0))], shot: Shot(angle: .pi / 2, power: 0.08, side: side),
                                 config: .init(recordFrames: false))
            return r.finalBalls[0].pos.x
        }
        let left = exitY(-1), none = exitY(0), right = exitY(1)
        print("efecto lateral tras banda: izq \(left) centro \(none) der \(right)")
        XCTAssertNotEqual(left, right, accuracy: 0.02)
    }

    func testCushionRebound() {
        let r = sim.simulate(balls: [Ball.cue(at: Vec2(0.3, 0.3))], shot: Shot(angle: .pi / 2, power: 0.2),
                             config: .init(recordFrames: false))
        XCTAssertTrue(r.events.contains { if case .cushion(0, true, _) = $0 { return true }; return false })
        XCTAssertLessThan(r.finalBalls[0].pos.y, 0.6)
    }

    func testStraightPotIntoCornerPocket() {
        // Bola en línea con la tronera superior derecha.
        let target = table.pockets.first { $0.id == .topRight }!.mouth
        let obj = Vec2(0.8, 0.3)
        let dir = (target - obj).normalized
        let ghost = obj - dir * (2 * BallPhysics.pool.R)
        let cuePos = ghost - dir * 0.5
        let aim = (ghost - cuePos).angle
        let r = sim.simulate(balls: [Ball.cue(at: cuePos), Ball(id: 1, kind: .pool(1), pos: obj)],
                             shot: Shot(angle: aim, power: 0.4), config: .init(recordFrames: false))
        XCTAssertEqual(r.pocket(of: 1), .topRight)
    }

    func testBreakKeepsAllBallsOnOrInPockets() {
        let rack = Racks.eightBall(table: TableMarkings(spec: .pool9ft), R: BallPhysics.pool.R, seed: 1)
        var balls = [Ball.cue(at: Vec2(-0.7, 0.05))] + rack
        balls.sort { $0.id < $1.id }
        let start = Date()
        let r = sim.simulate(balls: balls, shot: Shot(angle: (rack[0].pos - balls[0].pos).angle, power: 1.0))
        let elapsed = Date().timeIntervalSince(start)
        print("break: duración simulada \(r.duration)s, cálculo \(elapsed)s, metidas: \(r.pocketedIDs), frames \(r.frames.count)")
        for b in r.finalBalls where b.isOnTable {
            XCTAssertTrue(table.isInsidePlayfield(b.pos, R: BallPhysics.pool.R, margin: -2e-3), "bola \(b.id) fuera: \(b.pos)")
            XCTAssertEqual(b.state, .stationary)
        }
        // Ninguna bola solapada
        let on = r.finalBalls.filter { $0.isOnTable }
        for i in on.indices { for j in on.indices where j > i {
            XCTAssertGreaterThan(on[i].pos.distance(to: on[j].pos), 2 * BallPhysics.pool.R - 1e-3)
        } }
        XCTAssertGreaterThanOrEqual(r.objectBallsThatHitCushion.count, 4)
    }

    func testSnookerTableGeometry() {
        let g = TableGeometry(spec: .snooker12ft)
        XCTAssertEqual(g.segments.count, 18)
        XCTAssertEqual(g.jaws.count, 12)
        XCTAssertEqual(g.pockets.count, 6)
        let m = TableMarkings(spec: .snooker12ft)
        XCTAssertEqual(m.baulkLineX, -3.569 / 2 + 0.737, accuracy: 1e-9)
        XCTAssertEqual(m.blackSpot.x, 3.569 / 2 - 0.324, accuracy: 1e-9)
    }
}
