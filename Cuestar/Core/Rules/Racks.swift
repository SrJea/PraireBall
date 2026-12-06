import Foundation

/// Generador pseudoaleatorio determinista (para racks reproducibles y tests).
struct SeededRNG: RandomNumberGenerator {
    private var state: UInt64
    init(seed: UInt64) { state = seed &+ 0x9E37_79B9_7F4A_7C15 }
    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
}

enum Racks {
    /// Posiciones de un triángulo con el vértice en `apex` apuntando hacia la cabecera (−x).
    static func triangle(apex: Vec2, rows: Int, R: Double) -> [[Vec2]] {
        let d = 2 * R + 0.0002
        return (0..<rows).map { k in
            (0...k).map { j in
                Vec2(apex.x + Double(k) * d * 3.0.squareRoot() / 2, (Double(j) - Double(k) / 2) * d)
            }
        }
    }

    /// 8 bolas / Heyball: la 8 en el centro, una lisa y una rayada en las esquinas traseras.
    static func eightBall(table m: TableMarkings, R: Double, seed: UInt64) -> [Ball] {
        var rng = SeededRNG(seed: seed)
        let pos = triangle(apex: m.footSpot, rows: 5, R: R).flatMap { $0 }
        var solids = Array(1...7).shuffled(using: &rng)
        var stripes = Array(9...15).shuffled(using: &rng)
        var order = [Int](repeating: 0, count: 15)
        order[4] = 8
        let solidLeft = Bool.random(using: &rng)
        order[10] = solidLeft ? solids.removeLast() : stripes.removeLast()
        order[14] = solidLeft ? stripes.removeLast() : solids.removeLast()
        var rest = (solids + stripes).shuffled(using: &rng)
        for i in 0..<15 where order[i] == 0 { order[i] = rest.removeLast() }
        return zip(order, pos).map { Ball(id: $0, kind: .pool($0), pos: $1) }
    }

    /// 9 bolas: rombo con la 1 en el vértice y la 9 en el centro.
    static func nineBall(table m: TableMarkings, R: Double, seed: UInt64) -> [Ball] {
        var rng = SeededRNG(seed: seed)
        // Filas del rombo: 1, 2, 3, 2, 1 → tomamos las posiciones del triángulo y las de la segunda mitad espejo.
        let d = 2 * R + 0.0002
        let h = d * 3.0.squareRoot() / 2
        var positions: [Vec2] = []
        for (k, count) in [1, 2, 3, 2, 1].enumerated() {
            for j in 0..<count {
                positions.append(Vec2(m.footSpot.x + Double(k) * h, (Double(j) - Double(count - 1) / 2) * d))
            }
        }
        var others = Array(2...8).shuffled(using: &rng)
        var balls: [Ball] = []
        for (i, p) in positions.enumerated() {
            let n: Int
            if i == 0 { n = 1 } else if i == 4 { n = 9 } else { n = others.removeLast() }
            balls.append(Ball(id: n, kind: .pool(n), pos: p))
        }
        return balls
    }

    static func snooker(table m: TableMarkings, R: Double, reds: Int) -> [Ball] {
        var balls: [Ball] = []
        let rows = reds == 6 ? 3 : 5
        let apex = Vec2(m.pinkSpot.x + 2 * R + 0.001, 0)
        let pos = triangle(apex: apex, rows: rows, R: R).flatMap { $0 }
        for (i, p) in pos.prefix(reds).enumerated() {
            balls.append(Ball(id: 101 + i, kind: .red(i), pos: p))
        }
        for c in SnookerColour.allCases {
            balls.append(Ball(id: c.rawValue, kind: .colour(c), pos: spot(for: c, m)))
        }
        return balls
    }

    /// Sinuca: los seis colores en sus marcas y la roja en el lateral del punto rosa.
    static func sinuca(table m: TableMarkings, R: Double, width: Double) -> [Ball] {
        var balls = [Ball(id: 101, kind: .red(0), pos: Vec2(m.pinkSpot.x, width / 4))]
        for c in SnookerColour.allCases {
            balls.append(Ball(id: c.rawValue, kind: .colour(c), pos: spot(for: c, m)))
        }
        return balls
    }

    /// Bolinho: la 1 delante y la 2 y la 3 detrás, en el punto de pie.
    static func bolinho(table m: TableMarkings, R: Double) -> [Ball] {
        let pos = triangle(apex: m.footSpot, rows: 2, R: R).flatMap { $0 }
        return (1...3).map { Ball(id: $0, kind: .pool($0), pos: pos[$0 - 1]) }
    }

    /// Pirámide rusa: 15 bolas blancas numeradas en triángulo (la roja es la bola de tiro).
    static func pyramid(table m: TableMarkings, R: Double) -> [Ball] {
        triangle(apex: m.footSpot, rows: 5, R: R).flatMap { $0 }.enumerated().map {
            Ball(id: $0.offset + 1, kind: .pyr($0.offset + 1), pos: $0.element)
        }
    }

    static func spot(for c: SnookerColour, _ m: TableMarkings) -> Vec2 {
        switch c {
        case .yellow: return m.yellowSpot
        case .green: return m.greenSpot
        case .brown: return m.brownSpot
        case .blue: return m.blueSpot
        case .pink: return m.pinkSpot
        case .black: return m.blackSpot
        }
    }
}
