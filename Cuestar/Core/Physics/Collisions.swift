import Foundation

/// Modelos de colisión portados de pooltool:
/// - Taco-bola: `stick_ball/instantaneous_point` (TP A-30 de Dr. Dave Alciatore) + squirt (TP A-31).
/// - Bola-bola: `ball_ball/frictional_inelastic` con fricción de Alciatore (TP A-14).
/// - Bola-banda: `ball_cushion/han_2005` (Inhwan Han, 2005).
enum Collisions {

    // MARK: - Golpe del taco

    /// - Parameters:
    ///   - V0: velocidad del taco (m/s)
    ///   - phi: dirección del golpe (rad, marco de la mesa)
    ///   - theta: elevación del taco (grados)
    ///   - side: efecto lateral normalizado −1…1 (positivo = derecha)
    ///   - vertical: efecto vertical normalizado −1…1 (positivo = arriba / follow)
    static func cueStrike(
        ball: Ball, physics p: BallPhysics, cue: CueSpecs, options: PhysicsOptions,
        V0: Double, phi: Double, theta: Double, side: Double, vertical: Double
    ) -> Ball {
        // En pooltool `a` positivo es golpe a la izquierda.
        let a = -side
        let b = vertical
        let thetaR = theta * .pi / 180
        let cueC = max(0, 1 - a * a - b * b).squareRoot()
        let ballA = a
        let ballC = cos(thetaR) * cueC - sin(thetaR) * b
        let ballB = sin(thetaR) * cueC + cos(thetaR) * b
        let Q = Vec3(ballA, ballC, ballB) * p.R

        let Im = 2.0 / 5.0 * p.R * p.R
        let (qa, qc, qb) = (Q.x, Q.y, Q.z)
        let temp = qa * qa + pow(qb * cos(thetaR), 2) + pow(qc * sin(thetaR), 2)
            - 2 * qb * qc * cos(thetaR) * sin(thetaR)
        let v = 2 * V0 / (1 + p.m / cue.M + temp / Im)
        let vB = Vec3(0, -v * cos(thetaR), -v * sin(thetaR))
        let vec = Vec3(-qc * sin(thetaR) + qb * cos(thetaR), qa * sin(thetaR), -qa * cos(thetaR))
        let wB = vec * (v / Im)

        let rot = phi + .pi / 2
        var vT = vB.rotatedZ(rot)
        let wT = wB.rotatedZ(rot) * options.englishThrottle

        let alpha = squirtAngle(ballMass: p.m, endMass: cue.endMass, a: ballA, throttle: options.squirtThrottle)
        vT = vT.rotatedZ(alpha)

        var out = ball
        out.vel = vT.xy   // 2D: se descarta la componente vertical (sin saltos)
        out.spin = wT
        out.state = BallMotion.motionState(vel: out.vel, spin: out.spin, R: p.R)
        return out
    }

    static func squirtAngle(ballMass: Double, endMass: Double, a: Double, throttle: Double) -> Double {
        let mr = ballMass / endMass
        let A = 1 - a * a
        let num = 5.0 / 2.0 * a * max(A, 0).squareRoot()
        let den = 1 + mr + 5.0 / 2.0 * A
        return -throttle * atan2(num, den)
    }

    // MARK: - Bola-bola

    @inline(__always)
    private static func surfaceVelocity(_ v: Vec3, _ w: Vec3, _ d: Vec3, _ R: Double) -> Vec3 {
        v + w.cross(d * R)
    }

    static func alciatoreFriction(_ b1: Ball, _ b2: Ball, R: Double) -> Double {
        let n = Vec3((b2.pos - b1.pos).normalized)
        func tangent(_ v: Vec3, _ w: Vec3, _ d: Vec3) -> Vec3 {
            (v - d * v.dot(d)) + w.cross(d * R)
        }
        let v1c = tangent(Vec3(b1.vel), b1.spin, n)
        let v2c = tangent(Vec3(b2.vel), b2.spin, -n)
        let speed = (v1c - v2c).length
        return 9.951e-3 + 0.108 * exp(-1.088 * speed)
    }

    static func ballBall(_ ball1: Ball, _ ball2: Ball, physics p: BallPhysics, options: PhysicsOptions) -> (Ball, Ball) {
        let R = p.R
        let u_b = options.alciatoreFriction ? alciatoreFriction(ball1, ball2, R: R) : 0.05
        let e_b = p.e_b
        let ang = (ball2.pos - ball1.pos).angle

        var v1 = Vec3(ball1.vel).rotatedZ(-ang)
        var w1 = ball1.spin.rotatedZ(-ang)
        var v2 = Vec3(ball2.vel).rotatedZ(-ang)
        var w2 = ball2.spin.rotatedZ(-ang)

        let ux = Vec3(1, 0, 0)
        let v1nf = 0.5 * ((1 - e_b) * v1.x + (1 + e_b) * v2.x)
        let v2nf = 0.5 * ((1 + e_b) * v1.x + (1 - e_b) * v2.x)
        let dvn = abs(v2nf - v1nf)
        let w1nf = w1.x
        let w2nf = w2.x
        v1.x = 0; v2.x = 0; w1.x = 0; w2.x = 0

        var v1f = v1, w1f = w1, v2f = v2, w2f = w2
        let v12c = surfaceVelocity(v1, w1, ux, R) - surfaceVelocity(v2, w2, -ux, R)
        let hasRel = v12c.length > BallMotion.eps
        var slipOK = false
        if hasRel {
            let hat = v12c.normalized
            let dv1t = hat * (-u_b * dvn)
            let dw1 = ux.cross(dv1t) * (2.5 / R)
            v1f = v1 + dv1t
            w1f = w1 + dw1
            v2f = v2 - dv1t
            w2f = w2 + dw1
            let slip = surfaceVelocity(v1f, w1f, ux, R) - surfaceVelocity(v2f, w2f, -ux, R)
            slipOK = v12c.dot(slip) > 0
        }
        if !hasRel || !slipOK {
            let dv1t = (v1 - v2 + (w1 + w2).cross(ux) * R) * (-1.0 / 7.0)
            let dw1 = (ux.cross(v1 - v2) / R + w1 + w2) * (-5.0 / 14.0)
            v1f = v1 + dv1t
            w1f = w1 + dw1
            v2f = v2 - dv1t
            w2f = w2 + dw1
        }
        v1f.x = v1nf; v2f.x = v2nf; w1f.x = w1nf; w2f.x = w2nf

        var o1 = ball1, o2 = ball2
        o1.vel = v1f.rotatedZ(ang).xy
        o1.spin = w1f.rotatedZ(ang)
        o2.vel = v2f.rotatedZ(ang).xy
        o2.spin = w2f.rotatedZ(ang)
        o1.state = BallMotion.motionState(vel: o1.vel, spin: o1.spin, R: R)
        o2.state = BallMotion.motionState(vel: o2.vel, spin: o2.spin, R: R)
        return (o1, o2)
    }

    // MARK: - Bola-banda (Han 2005)

    /// - Parameter normalInto: vector unitario desde la bola hacia la banda.
    static func ballCushion(_ ball: Ball, normalInto n: Vec2, cushionHeight h: Double, physics p: BallPhysics) -> Ball {
        let R = p.R, m = p.m
        let psi = n.angle
        var v = Vec3(ball.vel).rotatedZ(-psi)
        var w = ball.spin.rotatedZ(-psi)
        guard v.x > 0 else { return ball } // se aleja ya de la banda

        let e = p.e_c
        let mu = p.f_c
        let thetaA = asin((h / R - 1).clamped(-1, 1))
        let st = sin(thetaA), ct = cos(thetaA)

        let sx = v.x * st - v.z * ct + R * w.y
        let sy = -v.y - R * w.z * ct + R * w.x * st
        let c = -v.x * ct

        let II = 2.0 / 5.0 * m * R * R
        let A = 7.0 / 2.0 / m
        let B = 1.0 / m

        let PzE = -(1 + e) * c / B
        let absS0 = (sx * sx + sy * sy).squareRoot()
        let PzS = absS0 / A

        let PxE: Double, PyE: Double
        if PzS <= mu * PzE || absS0 < 1e-12 {
            PxE = sx / A
            PyE = sy / A
        } else {
            PxE = mu * PzE * sx / absS0
            PyE = mu * PzE * sy / absS0
        }

        let PX = -PxE * st - PzE * ct
        let PY = PyE
        let PZ = PxE * ct - PzE * st

        v.x += PX / m
        v.y += PY / m
        w.x += -R / II * PY * st
        w.y += R / II * (PX * st - PZ * ct)
        w.z += R / II * PY * ct

        var out = ball
        out.vel = v.rotatedZ(psi).xy
        out.spin = w.rotatedZ(psi)
        out.state = BallMotion.motionState(vel: out.vel, spin: out.spin, R: R)
        return out
    }
}
