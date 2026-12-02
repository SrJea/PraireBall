import Foundation

/// Vector 2D en el plano de la mesa (metros). x = largo de la mesa, y = ancho.
struct Vec2: Equatable, Hashable, Codable {
    var x: Double
    var y: Double

    static let zero = Vec2(x: 0, y: 0)

    init(_ x: Double, _ y: Double) { self.x = x; self.y = y }
    init(x: Double, y: Double) { self.x = x; self.y = y }
    init(angle: Double) { self.x = cos(angle); self.y = sin(angle) }

    var length: Double { (x * x + y * y).squareRoot() }
    var lengthSquared: Double { x * x + y * y }
    var angle: Double { atan2(y, x) }
    var normalized: Vec2 {
        let l = length
        return l > 1e-12 ? Vec2(x / l, y / l) : .zero
    }
    /// Perpendicular girada +90º.
    var perp: Vec2 { Vec2(-y, x) }

    func dot(_ o: Vec2) -> Double { x * o.x + y * o.y }
    func cross(_ o: Vec2) -> Double { x * o.y - y * o.x }
    func rotated(by a: Double) -> Vec2 {
        let c = cos(a), s = sin(a)
        return Vec2(c * x - s * y, s * x + c * y)
    }
    func distance(to o: Vec2) -> Double { (self - o).length }

    static func + (a: Vec2, b: Vec2) -> Vec2 { Vec2(a.x + b.x, a.y + b.y) }
    static func - (a: Vec2, b: Vec2) -> Vec2 { Vec2(a.x - b.x, a.y - b.y) }
    static func * (a: Vec2, s: Double) -> Vec2 { Vec2(a.x * s, a.y * s) }
    static func * (s: Double, a: Vec2) -> Vec2 { Vec2(a.x * s, a.y * s) }
    static func / (a: Vec2, s: Double) -> Vec2 { Vec2(a.x / s, a.y / s) }
    static prefix func - (a: Vec2) -> Vec2 { Vec2(-a.x, -a.y) }
    static func += (a: inout Vec2, b: Vec2) { a = a + b }
    static func -= (a: inout Vec2, b: Vec2) { a = a - b }
}

struct Vec3: Equatable, Hashable, Codable {
    var x: Double
    var y: Double
    var z: Double

    static let zero = Vec3(0, 0, 0)
    static let unitZ = Vec3(0, 0, 1)

    init(_ x: Double, _ y: Double, _ z: Double) { self.x = x; self.y = y; self.z = z }
    init(_ v: Vec2, z: Double = 0) { self.x = v.x; self.y = v.y; self.z = z }

    var xy: Vec2 { Vec2(x, y) }
    var length: Double { (x * x + y * y + z * z).squareRoot() }
    var normalized: Vec3 {
        let l = length
        return l > 1e-12 ? self / l : .zero
    }

    func dot(_ o: Vec3) -> Double { x * o.x + y * o.y + z * o.z }
    func cross(_ o: Vec3) -> Vec3 {
        Vec3(y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x)
    }
    /// Rotación alrededor del eje Z (equivale a `coordinate_rotation` de pooltool).
    func rotatedZ(_ a: Double) -> Vec3 {
        let c = cos(a), s = sin(a)
        return Vec3(c * x - s * y, s * x + c * y, z)
    }

    static func + (a: Vec3, b: Vec3) -> Vec3 { Vec3(a.x + b.x, a.y + b.y, a.z + b.z) }
    static func - (a: Vec3, b: Vec3) -> Vec3 { Vec3(a.x - b.x, a.y - b.y, a.z - b.z) }
    static func * (a: Vec3, s: Double) -> Vec3 { Vec3(a.x * s, a.y * s, a.z * s) }
    static func * (s: Double, a: Vec3) -> Vec3 { Vec3(a.x * s, a.y * s, a.z * s) }
    static func / (a: Vec3, s: Double) -> Vec3 { Vec3(a.x / s, a.y / s, a.z / s) }
    static prefix func - (a: Vec3) -> Vec3 { Vec3(-a.x, -a.y, -a.z) }
    static func += (a: inout Vec3, b: Vec3) { a = a + b }
}

/// Cuaternión unitario para la orientación visual de las bolas (rodadura realista).
struct Quat: Equatable, Codable {
    var w: Double
    var x: Double
    var y: Double
    var z: Double

    static let identity = Quat(w: 1, x: 0, y: 0, z: 0)

    init(w: Double, x: Double, y: Double, z: Double) {
        self.w = w; self.x = x; self.y = y; self.z = z
    }

    init(axis: Vec3, angle: Double) {
        let n = axis.normalized
        let s = sin(angle / 2)
        self.init(w: cos(angle / 2), x: n.x * s, y: n.y * s, z: n.z * s)
    }

    static func * (a: Quat, b: Quat) -> Quat {
        Quat(
            w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
            x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
            y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
            z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w
        )
    }

    var normalized: Quat {
        let l = (w * w + x * x + y * y + z * z).squareRoot()
        return l > 1e-12 ? Quat(w: w / l, x: x / l, y: y / l, z: z / l) : .identity
    }

    /// Integra una velocidad angular (rad/s, marco de la mesa) durante dt.
    func integrated(omega: Vec3, dt: Double) -> Quat {
        let mag = omega.length
        guard mag * dt > 1e-9 else { return self }
        return (Quat(axis: omega, angle: mag * dt) * self).normalized
    }
}

extension Double {
    func clamped(_ lo: Double, _ hi: Double) -> Double { Swift.min(Swift.max(self, lo), hi) }
}
