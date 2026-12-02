import Foundation

/// Guías de apuntado.
/// - Geométrica (estilo juegos móviles): línea hasta la bola fantasma, dirección de la bola
///   objetivo y desvío de la blanca (regla de los 90º), con rebotes en banda opcionales.
/// - Física: simula el golpe real (potencia y efecto incluidos) y devuelve las trayectorias.
enum AimGuide {

    enum RayEnd: Equatable {
        case ball(id: Int, ghost: Vec2)
        case pocket(PocketID)
        case open
    }

    struct Ray {
        var points: [Vec2]
        var end: RayEnd
    }

    struct Guide {
        var cueRay: Ray
        var targetID: Int?
        var ghost: Vec2?
        /// Trayectoria prevista de la bola objetivo (con rebotes si se piden).
        var objectRay: Ray?
        /// Dirección de la blanca tras el contacto (desvío), longitud proporcional.
        var cueDeflection: [Vec2]
        var cutAngle: Double
    }

    /// Lanza un rayo de una bola de radio R con reflexión en las bandas.
    static func cast(from start: Vec2, direction: Vec2, balls: [Ball], ignoring: Set<Int>,
                     table: TableGeometry, R: Double, maxBounces: Int, maxLength: Double = 12) -> Ray {
        var p = start
        var d = direction.normalized
        var points = [p]
        var travelled = 0.0
        let hl = table.halfLength - R, hw = table.halfWidth - R
        for bounce in 0...maxBounces {
            // Bola más cercana
            var tBall = Double.infinity
            var hitID: Int? = nil
            for b in balls where b.isOnTable && !ignoring.contains(b.id) {
                let s = b.pos - p
                let proj = s.dot(d)
                guard proj > 0 else { continue }
                let perp2 = s.lengthSquared - proj * proj
                let r2 = 4 * R * R
                guard perp2 < r2 else { continue }
                let t = proj - (r2 - perp2).squareRoot()
                if t >= -1e-9 && t < tBall { tBall = max(0, t); hitID = b.id }
            }
            // Banda (rectángulo interior)
            var tWall = Double.infinity
            var normal = Vec2.zero
            if d.x > 1e-12 { let t = (hl - p.x) / d.x; if t < tWall { tWall = t; normal = Vec2(-1, 0) } }
            if d.x < -1e-12 { let t = (-hl - p.x) / d.x; if t < tWall { tWall = t; normal = Vec2(1, 0) } }
            if d.y > 1e-12 { let t = (hw - p.y) / d.y; if t < tWall { tWall = t; normal = Vec2(0, -1) } }
            if d.y < -1e-12 { let t = (-hw - p.y) / d.y; if t < tWall { tWall = t; normal = Vec2(0, 1) } }
            tWall = max(0, tWall)

            // Tronera antes que la banda
            var tPocket = Double.infinity
            var pocketID: PocketID? = nil
            for pk in table.pockets {
                let s = pk.center - p
                let proj = s.dot(d)
                guard proj > 0 else { continue }
                let perp2 = s.lengthSquared - proj * proj
                let r = pk.radius * 0.95
                guard perp2 < r * r else { continue }
                let t = proj - (r * r - perp2).squareRoot()
                if t < tPocket { tPocket = max(0, t); pocketID = pk.id }
            }

            let tMin = min(tBall, tWall, tPocket, maxLength - travelled)
            let hit = p + d * tMin
            points.append(hit)
            travelled += tMin
            if tMin == tBall, let id = hitID { return Ray(points: points, end: .ball(id: id, ghost: hit)) }
            if tMin == tPocket, let pid = pocketID { return Ray(points: points, end: .pocket(pid)) }
            if travelled >= maxLength - 1e-9 || bounce == maxBounces { break }
            // Si el punto de rebote está en la boca de una tronera, la bola entra.
            if let pk = table.pockets.first(where: { $0.mouth.distance(to: hit) < (($0.id.isMiddle ? table.spec.sidePocketWidth : table.spec.cornerPocketWidth) * 0.55) }) {
                return Ray(points: points, end: .pocket(pk.id))
            }
            d = d - normal * (2 * d.dot(normal))
            p = hit + d * 1e-6
        }
        return Ray(points: points, end: .open)
    }

    static func geometric(state: GameState, angle: Double, cueBounces: Int, objectBounces: Int, deflectBounces: Int = 0) -> Guide {
        let cue = state.cueBall
        let R = state.R
        let table = state.table
        let dir = Vec2(angle: angle)
        let ray = cast(from: cue.pos, direction: dir, balls: state.balls, ignoring: [0],
                       table: table, R: R, maxBounces: cueBounces)
        guard case .ball(let id, let ghost) = ray.end, let target = state.ball(id) else {
            return Guide(cueRay: ray, targetID: nil, ghost: nil, objectRay: nil, cueDeflection: [], cutAngle: 0)
        }
        let incoming = (ray.points.last! - ray.points[ray.points.count - 2]).normalized
        let n = (target.pos - ghost).normalized
        let cosCut = incoming.dot(n).clamped(-1, 1)
        let objRay = cast(from: target.pos, direction: n, balls: state.balls, ignoring: [0, id],
                          table: table, R: R, maxBounces: objectBounces,
                          maxLength: objectBounces > 0 ? 1.2 + 3.5 * cosCut : max(0.25, 2.5 * cosCut))
        let tangent = incoming - n * incoming.dot(n)
        let tl = tangent.length
        var deflection: [Vec2] = []
        if tl > 1e-6 {
            if deflectBounces > 0 {
                // Trayectoria de la blanca tras el choque (regla de los 90º) con rebotes en banda.
                deflection = cast(from: ghost, direction: tangent, balls: state.balls, ignoring: [0, id],
                                  table: table, R: R, maxBounces: deflectBounces, maxLength: 0.6 + 2.2 * tl).points
            } else {
                let len = 0.6 * tl + 0.05
                deflection = [ghost, ghost + tangent / tl * len]
            }
        }
        return Guide(cueRay: ray, targetID: id, ghost: ghost, objectRay: objRay,
                     cueDeflection: deflection, cutAngle: acos(cosCut))
    }

    /// Predicción física: trayectorias reales de la blanca y de la primera bola tocada.
    static func physical(state: GameState, shot: Shot, options: PhysicsOptions, seconds: Double = 4) -> (cue: [Vec2], object: [Vec2], objectID: Int?) {
        let sim = Simulator(table: state.table, physics: state.mode.physics, cue: state.mode.cue, options: options)
        var cfg = Simulator.Config()
        cfg.recordFrames = false
        cfg.recordPaths = true
        cfg.stopAfterTime = seconds
        let res = sim.simulate(balls: state.balls, shot: shot, cueIndex: state.cueIndex, config: cfg)
        let first = res.firstContactBallID
        let objIdx = first.flatMap { id in state.balls.firstIndex { $0.id == id } }
        return (res.paths[state.cueIndex], objIdx.map { res.paths[$0] } ?? [], first)
    }

    /// Trayectoria real de la blanca tras el primer contacto (con efecto: retroceso, seguimiento,
    /// lateral en banda y massé). Empieza en el punto simulado más cercano a la bola fantasma y se
    /// corta tras `bounces` cambios bruscos de dirección o a `maxLength` metros.
    static func postContactPath(cuePath: [Vec2], ghost: Vec2?, bounces: Int, maxLength: Double) -> [Vec2] {
        guard cuePath.count >= 2 else { return [] }
        var start = 0
        if let g = ghost {
            var bd = Double.infinity
            for (i, p) in cuePath.enumerated() {
                let d = p.distance(to: g)
                if d < bd { bd = d; start = i }
            }
        }
        var out: [Vec2] = [ghost ?? cuePath[0]]
        var len = 0.0, turns = 0
        var prevDir: Vec2? = nil
        let cosTurn = cos(35 * Double.pi / 180)
        var i = start + 1
        while i < cuePath.count {
            let a = out[out.count - 1], b = cuePath[i]
            let d = a.distance(to: b)
            if d < 0.012 && i < cuePath.count - 1 { i += 1; continue }
            if d < 1e-9 { i += 1; continue }
            let dir = (b - a) / d
            if let pd = prevDir, dir.dot(pd) < cosTurn {
                turns += 1
                if turns > bounces { break }
            }
            if len + d > maxLength {
                out.append(a + (b - a) * ((maxLength - len) / d))
                break
            }
            out.append(b)
            len += d
            prevDir = dir
            i += 1
        }
        return out
    }
}
