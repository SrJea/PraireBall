import Foundation

/// Parámetros de un golpe tal como los introduce el jugador.
struct Shot: Equatable, Codable {
    /// Dirección (rad)
    var angle: Double
    /// Potencia 0…1
    var power: Double
    /// Efecto lateral −1…1 (derecha positiva). Se escala a `maxTipOffset`.
    var side: Double = 0
    /// Efecto vertical −1…1 (arriba positiva).
    var vertical: Double = 0
    /// Elevación del taco en grados (0…35). Valores altos generan "massé" (curva).
    var elevation: Double = 0

    /// Desplazamiento máximo de la suela respecto al centro (fracción de R) antes de pifia.
    static let maxTipOffset = 0.5
}

enum SimEvent: Equatable {
    case ballBall(Int, Int, time: Double)
    case cushion(ball: Int, rail: Bool, time: Double)
    case pocket(ball: Int, pocket: PocketID, time: Double)

    var time: Double {
        switch self {
        case .ballBall(_, _, let t), .cushion(_, _, let t), .pocket(_, _, let t): return t
        }
    }
}

struct SimFrame {
    var time: Double
    var positions: [Vec2]
    var orientations: [Quat]
    var onTable: [Bool]
}

struct SimulationResult {
    var events: [SimEvent]
    var frames: [SimFrame]
    var finalBalls: [Ball]
    /// Trayectorias muestreadas por bola (índice en el array de bolas).
    var paths: [[Vec2]]
    var duration: Double

    /// Primera bola tocada por la blanca (id).
    var firstContactBallID: Int? {
        for e in events {
            if case .ballBall(let a, let b, _) = e {
                if a == 0 { return b }
                if b == 0 { return a }
            }
        }
        return nil
    }

    var pocketedIDs: [Int] {
        events.compactMap { if case .pocket(let b, _, _) = $0 { return b } else { return nil } }
    }

    func pocket(of id: Int) -> PocketID? {
        for e in events { if case .pocket(let b, let p, _) = e, b == id { return p } }
        return nil
    }

    /// ¿Alguna bola tocó banda después del primer contacto de la blanca?
    var railAfterFirstContact: Bool {
        guard let first = events.firstIndex(where: {
            if case .ballBall(let a, let b, _) = $0 { return a == 0 || b == 0 }
            return false
        }) else { return false }
        for e in events[first...] {
            if case .cushion = e { return true }
        }
        return false
    }

    /// Número de bolas de color distintas (no blanca) que tocaron banda.
    var objectBallsThatHitCushion: Set<Int> {
        var s = Set<Int>()
        for e in events { if case .cushion(let b, _, _) = e, b != 0 { s.insert(b) } }
        return s
    }
}

/// Motor de simulación por subpasos con detección continua de colisiones.
/// Usa las ecuaciones analíticas de `BallMotion` dentro de cada subpaso y resuelve
/// la primera colisión encontrada (aproximación lineal de la trayectoria en el subpaso).
struct Simulator {
    let table: TableGeometry
    let physics: BallPhysics
    let cue: CueSpecs
    var options: PhysicsOptions

    init(table: TableGeometry, physics: BallPhysics, cue: CueSpecs, options: PhysicsOptions = PhysicsOptions()) {
        self.table = table
        self.physics = physics
        self.cue = cue
        self.options = options
    }

    func cueSpeed(for power: Double) -> Double {
        // Curva suave: más resolución en golpes flojos.
        let p = power.clamped(0, 1)
        return 0.15 + (options.maxCueSpeed - 0.15) * pow(p, 1.35)
    }

    /// Aplica el golpe del taco a la blanca (índice `cueIndex`).
    func strike(_ balls: [Ball], cueIndex: Int, shot: Shot) -> [Ball] {
        var out = balls
        let off = Shot.maxTipOffset
        out[cueIndex] = Collisions.cueStrike(
            ball: balls[cueIndex], physics: physics, cue: cue, options: options,
            V0: cueSpeed(for: shot.power), phi: shot.angle, theta: shot.elevation,
            side: shot.side.clamped(-1, 1) * off, vertical: shot.vertical.clamped(-1, 1) * off
        )
        return out
    }

    struct Config {
        var maxTime: Double = 60
        var recordFrames: Bool = true
        var frameInterval: Double = 1.0 / 60.0
        var recordPaths: Bool = false
        /// Índices de bolas para los que registrar trayectoria (nil = todas).
        var pathBalls: Set<Int>? = nil
        /// Detener cuando se hayan registrado N choques bola-bola (para predicción).
        var stopAfterBallBallCollisions: Int? = nil
        /// Detener tras este tiempo de simulación (predicción).
        var stopAfterTime: Double? = nil
    }

    func simulate(balls initial: [Ball], shot: Shot, cueIndex: Int = 0, config: Config = Config()) -> SimulationResult {
        let struck = strike(initial, cueIndex: cueIndex, shot: shot)
        return run(balls: struck, config: config)
    }

    // MARK: - Bucle principal

    func run(balls initial: [Ball], config: Config) -> SimulationResult {
        var balls = initial
        var events: [SimEvent] = []
        var frames: [SimFrame] = []
        var paths: [[Vec2]] = Array(repeating: [], count: balls.count)
        var t = 0.0
        var nextFrame = 0.0
        var ballBallCount = 0
        let R = physics.R

        func recordFrame() {
            frames.append(SimFrame(
                time: t,
                positions: balls.map { $0.pos },
                orientations: balls.map { $0.orientation },
                onTable: balls.map { $0.isOnTable }
            ))
        }
        func recordPathPoint(_ i: Int) {
            guard config.recordPaths, config.pathBalls?.contains(i) ?? true else { return }
            if let last = paths[i].last, last.distance(to: balls[i].pos) < 1e-4 { return }
            paths[i].append(balls[i].pos)
        }

        if config.recordFrames { recordFrame() }
        for i in balls.indices where balls[i].isOnTable { recordPathPoint(i) }

        var safety = 0
        mainLoop: while t < config.maxTime {
            let moving = balls.indices.filter { balls[$0].isMoving }
            if moving.isEmpty { break }
            safety += 1
            if safety > 2_000_000 { break }

            // Subpaso adaptativo
            var vmax = 0.0
            for i in moving { vmax = max(vmax, balls[i].vel.length) }
            var dt = min(config.frameInterval, vmax > 1e-6 ? 0.3 * R / vmax : config.frameInterval)
            dt = max(dt, 2e-5)
            if config.recordFrames { dt = min(dt, max(nextFrame - t, 2e-5)) }

            // Estado al final del subpaso sin colisiones
            var next = balls
            for i in moving { next[i] = BallMotion.evolve(balls[i], physics, dt) }

            // Buscar la primera colisión en (0, 1]
            var best = 2.0
            var hit: Hit? = nil
            for i in moving {
                let p0 = balls[i].pos, p1 = next[i].pos
                let d = p1 - p0
                // Bola-bola
                for j in balls.indices where j != i && balls[j].isOnTable {
                    if balls[j].isMoving && j < i { continue } // par ya evaluado
                    let q0 = balls[j].pos, q1 = next[j].pos
                    if let f = Self.ballBallTOI(p0, d, q0, q1 - q0, 2 * R), f < best {
                        best = f; hit = .ball(i, j)
                    }
                }
                // Bandas rectas
                for (k, s) in table.segments.enumerated() {
                    if let f = Self.segmentTOI(p0, d, s, R), f < best { best = f; hit = .segment(i, k) }
                }
                // Narices de tronera
                for (k, jaw) in table.jaws.enumerated() {
                    if let f = Self.circleTOI(p0, d, jaw.center, R + jaw.radius, outside: true), f < best {
                        best = f; hit = .jaw(i, k)
                    }
                }
                // Troneras
                for pk in table.pockets {
                    if let f = Self.circleTOI(p0, d, pk.center, pk.radius, outside: false), f < best {
                        best = f; hit = .pocket(i, pk.id)
                    }
                }
            }

            var stepT = dt
            if let h = hit, best <= 1 {
                stepT = max(0, best * dt)
                for i in moving { advance(&balls[i], stepT) }
                t += stepT
                switch h {
                case .ball(let i, let j):
                    let (a, b) = Collisions.ballBall(balls[i], balls[j], physics: physics, options: options)
                    var ba = a, bb = b
                    Self.separate(&ba, &bb, 2 * R)
                    balls[i] = ba; balls[j] = bb
                    let ia = balls[i].id, ib = balls[j].id
                    events.append(ib == 0 ? .ballBall(0, ia, time: t) : .ballBall(ia, ib, time: t))
                    ballBallCount += 1
                    recordPathPoint(i); recordPathPoint(j)
                case .segment(let i, let k):
                    let s = table.segments[k]
                    let n = Self.segmentNormalInto(balls[i].pos, s)
                    balls[i] = Collisions.ballCushion(balls[i], normalInto: n, cushionHeight: table.spec.cushionHeight, physics: physics)
                    events.append(.cushion(ball: balls[i].id, rail: s.isRail, time: t))
                    recordPathPoint(i)
                case .jaw(let i, let k):
                    let n = (table.jaws[k].center - balls[i].pos).normalized
                    balls[i] = Collisions.ballCushion(balls[i], normalInto: n, cushionHeight: table.spec.cushionHeight, physics: physics)
                    events.append(.cushion(ball: balls[i].id, rail: false, time: t))
                    recordPathPoint(i)
                case .pocket(let i, let pid):
                    balls[i].state = .pocketed
                    balls[i].vel = .zero
                    balls[i].spin = .zero
                    balls[i].pocket = pid
                    events.append(.pocket(ball: balls[i].id, pocket: pid, time: t))
                    recordPathPoint(i)
                }
            } else {
                for i in moving { advance(&balls[i], dt) }
                t += dt
            }

            // Seguridad: bola fuera de la mesa por un fallo numérico → a la tronera más cercana.
            for i in balls.indices where balls[i].isOnTable {
                let p = balls[i].pos
                if abs(p.x) > table.halfLength + 0.25 || abs(p.y) > table.halfWidth + 0.25 {
                    let pk = table.pockets.min { $0.center.distance(to: p) < $1.center.distance(to: p) }!
                    balls[i].state = .pocketed
                    balls[i].pocket = pk.id
                    events.append(.pocket(ball: balls[i].id, pocket: pk.id, time: t))
                }
            }

            if config.recordFrames && t >= nextFrame - 1e-9 {
                recordFrame()
                nextFrame += config.frameInterval
            }
            if config.recordPaths, Int(t * 240) != Int((t - stepT) * 240) {
                for i in balls.indices where balls[i].isMoving { recordPathPoint(i) }
            }
            if let n = config.stopAfterBallBallCollisions, ballBallCount >= n { break mainLoop }
            if let st = config.stopAfterTime, t >= st { break mainLoop }
        }

        for i in balls.indices where balls[i].isOnTable { recordPathPoint(i) }
        if config.recordFrames { recordFrame() }
        return SimulationResult(events: events, frames: frames, finalBalls: balls, paths: paths, duration: t)
    }

    private enum Hit {
        case ball(Int, Int)
        case segment(Int, Int)
        case jaw(Int, Int)
        case pocket(Int, PocketID)
    }

    private func advance(_ b: inout Ball, _ dt: Double) {
        guard dt > 0, b.isMoving else { return }
        let w0 = b.spin
        b = BallMotion.evolve(b, physics, dt)
        b.orientation = b.orientation.integrated(omega: (w0 + b.spin) * 0.5, dt: dt)
    }

    // MARK: - Tiempos de impacto (fracción del subpaso, movimiento lineal)

    static func ballBallTOI(_ p0: Vec2, _ dp: Vec2, _ q0: Vec2, _ dq: Vec2, _ dist: Double) -> Double? {
        let s = q0 - p0
        let d = dq - dp
        let c = s.lengthSquared - dist * dist
        let b = 2 * s.dot(d)
        if c <= 0 {
            // Solapadas: colisión inmediata solo si se acercan.
            return b < 0 ? 0 : nil
        }
        let a = d.lengthSquared
        guard a > 1e-18, b < 0 else { return nil }
        let disc = b * b - 4 * a * c
        guard disc >= 0 else { return nil }
        let f = (-b - disc.squareRoot()) / (2 * a)
        return (f >= 0 && f <= 1) ? f : nil
    }

    static func segmentTOI(_ p0: Vec2, _ d: Vec2, _ s: LineSegment, _ R: Double) -> Double? {
        let ab = s.b - s.a
        let len = ab.length
        guard len > 1e-9 else { return nil }
        let u = ab / len
        let n = u.perp
        let d0 = (p0 - s.a).dot(n)
        let side: Double = d0 >= 0 ? 1 : -1
        let dist0 = side * d0
        let vel = side * d.dot(n)
        guard vel < 0 else { return nil } // no se acerca
        var f: Double
        if dist0 <= R {
            f = 0
        } else {
            f = (R - dist0) / vel
            guard f <= 1 else { return nil }
        }
        let pc = p0 + d * f
        let proj = (pc - s.a).dot(u)
        guard proj >= 0, proj <= len else { return nil }
        if dist0 < R * 0.5 && f == 0 { return nil } // ya atravesada (lado opuesto), ignorar
        return f
    }

    static func segmentNormalInto(_ p: Vec2, _ s: LineSegment) -> Vec2 {
        let u = (s.b - s.a).normalized
        let n = u.perp
        let side: Double = (p - s.a).dot(n) >= 0 ? 1 : -1
        return n * (-side)
    }

    /// Tiempo en el que la distancia al centro alcanza `radius`.
    /// `outside = true`: la bola está fuera y entra en contacto (mandíbula).
    /// `outside = false`: el centro de la bola entra en el círculo (tronera).
    static func circleTOI(_ p0: Vec2, _ d: Vec2, _ c: Vec2, _ radius: Double, outside: Bool) -> Double? {
        let s = p0 - c
        let cc = s.lengthSquared - radius * radius
        let b = 2 * s.dot(d)
        if cc <= 0 {
            if outside { return b < 0 ? 0 : nil }
            return 0 // ya dentro de la tronera
        }
        let a = d.lengthSquared
        guard a > 1e-18, b < 0 else { return nil }
        let disc = b * b - 4 * a * cc
        guard disc >= 0 else { return nil }
        let f = (-b - disc.squareRoot()) / (2 * a)
        return (f >= 0 && f <= 1) ? f : nil
    }

    static func separate(_ a: inout Ball, _ b: inout Ball, _ dist: Double) {
        let d = b.pos - a.pos
        let l = d.length
        guard l < dist, l > 1e-12 else { return }
        let push = (dist - l) / 2 + 1e-7
        let n = d / l
        a.pos -= n * push
        b.pos += n * push
    }
}
