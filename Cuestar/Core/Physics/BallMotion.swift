import Foundation

/// Ecuaciones de movimiento analíticas (deslizamiento, rodadura y giro), portadas de
/// `pooltool/physics/evolve/__init__.py`. Ver
/// https://ekiefl.github.io/2020/04/24/pooltool-theory/#3-ball-with-arbitrary-spin
enum BallMotion {
    static let eps = 1e-9

    /// Velocidad del punto de contacto con el paño: v + w × (0,0,-R).
    @inline(__always)
    static func relativeVelocity(vel v: Vec2, spin w: Vec3, R: Double) -> Vec2 {
        Vec2(v.x - R * w.y, v.y + R * w.x)
    }

    static func slideTime(_ b: Ball, _ p: BallPhysics) -> Double {
        guard p.u_s > 0 else { return .infinity }
        return 2 * relativeVelocity(vel: b.vel, spin: b.spin, R: p.R).length / (7 * p.u_s * p.g)
    }

    static func rollTime(_ b: Ball, _ p: BallPhysics) -> Double {
        guard p.u_r > 0 else { return .infinity }
        return b.vel.length / (p.u_r * p.g)
    }

    static func spinTime(_ b: Ball, _ p: BallPhysics) -> Double {
        guard p.u_sp > 0 else { return .infinity }
        return abs(b.spin.z) * 2 / 5 * p.R / p.u_sp / p.g
    }

    /// Estado de movimiento que corresponde a unas velocidades (pooltool `final_ball_motion_state`).
    static func motionState(vel: Vec2, spin: Vec3, R: Double) -> MotionState {
        if relativeVelocity(vel: vel, spin: spin, R: R).length > eps { return .sliding }
        if vel.length > eps { return .rolling }
        if abs(spin.z) > eps { return .spinning }
        return .stationary
    }

    static func decaySpinZ(_ wz: Double, _ p: BallPhysics, _ t: Double) -> Double {
        guard t > 0, abs(wz) > eps else { return wz }
        let alpha = 5 * p.u_sp * p.g / (2 * p.R)
        let tt = min(t, abs(wz) / alpha)
        return wz - (wz > 0 ? 1 : -1) * alpha * tt
    }

    /// Avanza la bola un tiempo `t` con transiciones de estado. No gestiona colisiones.
    static func evolve(_ ball: Ball, _ p: BallPhysics, _ t: Double) -> Ball {
        var b = ball
        var t = t
        if b.state == .stationary || b.state == .pocketed || t <= 0 { return b }

        if b.state == .sliding {
            let ts = slideTime(b, p)
            if t >= ts {
                b = evolveSlide(b, p, ts)
                b.state = .rolling
                t -= ts
            } else {
                return evolveSlide(b, p, t)
            }
        }

        if b.state == .rolling {
            let tr = rollTime(b, p)
            if t >= tr {
                b = evolveRoll(b, p, tr)
                b.vel = .zero
                b.spin = Vec3(0, 0, b.spin.z)
                b.state = abs(b.spin.z) > eps ? .spinning : .stationary
                t -= tr
            } else {
                return evolveRoll(b, p, t)
            }
        }

        if b.state == .spinning {
            let tsp = spinTime(b, p)
            if t >= tsp {
                b.spin = .zero
                b.vel = .zero
                b.state = .stationary
            } else {
                b.spin.z = decaySpinZ(b.spin.z, p, t)
            }
        }
        return b
    }

    static func evolveSlide(_ ball: Ball, _ p: BallPhysics, _ t: Double) -> Ball {
        guard t > 0 else { return ball }
        var b = ball
        let phi = b.vel.angle
        let v0 = Vec3(b.vel).rotatedZ(-phi)
        let w0 = b.spin.rotatedZ(-phi)
        let u0 = Vec3(relativeVelocity(vel: b.vel, spin: b.spin, R: p.R).normalized).rotatedZ(-phi)
        let usg = p.u_s * p.g

        let rB = Vec3(v0.x * t - 0.5 * usg * t * t * u0.x, -0.5 * usg * t * t * u0.y, 0)
        let vB = Vec3(v0.x - usg * t * u0.x, v0.y - usg * t * u0.y, 0)
        let k = 5.0 / 2.0 / p.R * usg * t
        // w_B = w_B0 - k * (u0 × ẑ),  u0 × ẑ = (u0.y, -u0.x, 0)
        let wB = Vec3(w0.x - k * u0.y, w0.y + k * u0.x, decaySpinZ(w0.z, p, t))

        b.pos = b.pos + rB.rotatedZ(phi).xy
        b.vel = vB.rotatedZ(phi).xy
        b.spin = wB.rotatedZ(phi)
        return b
    }

    static func evolveRoll(_ ball: Ball, _ p: BallPhysics, _ t: Double) -> Ball {
        guard t > 0 else { return ball }
        var b = ball
        let v0 = b.vel
        let vhat = v0.normalized
        let urg = p.u_r * p.g
        b.pos = b.pos + v0 * t - vhat * (0.5 * urg * t * t)
        b.vel = v0 - vhat * (urg * t)
        let w = (b.vel / p.R).rotated(by: .pi / 2)
        b.spin = Vec3(w.x, w.y, decaySpinZ(ball.spin.z, p, t))
        return b
    }
}
