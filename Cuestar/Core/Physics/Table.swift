import Foundation

enum TableStyle: String, Codable {
    case pool
    case snooker
}

/// Medidas de la mesa (metros). `length`/`width` son la superficie de juego entre
/// las narices de las bandas. Los parámetros de troneras siguen el modelo de pooltool.
struct TableSpec: Equatable, Codable {
    var style: TableStyle
    var length: Double
    var width: Double
    var cushionWidth: Double
    var cushionHeight: Double
    var cornerPocketWidth: Double
    var cornerPocketAngle: Double // grados
    var cornerPocketDepth: Double
    var cornerPocketRadius: Double
    var cornerJawRadius: Double
    var sidePocketWidth: Double
    var sidePocketAngle: Double // grados
    var sidePocketDepth: Double
    var sidePocketRadius: Double
    var sideJawRadius: Double

    /// Mesa de pool de 9 pies (100" x 50"). Troneras: valores de pooltool (WPA).
    static let pool9ft = TableSpec(
        style: .pool, length: 2.54, width: 1.27,
        cushionWidth: 2 * 2.54 / 100, cushionHeight: 0.64 * 2 * 0.028575,
        cornerPocketWidth: 0.116, cornerPocketAngle: 5.3, cornerPocketDepth: 0.0417,
        cornerPocketRadius: 0.062, cornerJawRadius: 0.02095,
        sidePocketWidth: 0.129, sidePocketAngle: 7.14, sidePocketDepth: 0.0685,
        sidePocketRadius: 0.0645, sideJawRadius: 0.00795
    )

    /// Mesa de snooker de 12 pies (3569 x 1778 mm, reglamento WPBSA).
    /// Troneras: valores "SnookerTableSpecs" de pooltool.
    static let snooker12ft = TableSpec(
        style: .snooker, length: 3.569, width: 1.778,
        cushionWidth: 1.55 * 25.4 / 1000, cushionHeight: 0.028,
        cornerPocketWidth: 0.0889, cornerPocketAngle: 0, cornerPocketDepth: 0.036,
        cornerPocketRadius: 4 * 25.4 / 1000, cornerJawRadius: 4 * 25.4 / 1000,
        sidePocketWidth: 0.1016, sidePocketAngle: 0, sidePocketDepth: 0.95 * 25.4 / 1000,
        sidePocketRadius: 1.68 * 25.4 / 1000, sideJawRadius: 2.5 * 25.4 / 1000
    )

    /// Mesa de Heyball (8 bolas chino): 2540 x 1270 aprox. con troneras estrechas y
    /// redondeadas tipo snooker. La boca exacta de tronera es una aproximación.
    static let heyball = TableSpec(
        style: .pool, length: 2.54, width: 1.27,
        cushionWidth: 1.75 * 25.4 / 1000, cushionHeight: 0.64 * 2 * 0.028575,
        cornerPocketWidth: 0.085, cornerPocketAngle: 0, cornerPocketDepth: 0.036,
        cornerPocketRadius: 0.1, cornerJawRadius: 0.1,
        sidePocketWidth: 0.088, sidePocketAngle: 0, sidePocketDepth: 0.025,
        sidePocketRadius: 0.045, sideJawRadius: 0.065
    )

    /// Sinuca brasileña: mesa de 2,84 x 1,42 con troneras mucho más estrechas que el snooker.
    /// Medidas aproximadas (no hay un reglamento único de troneras).
    static let sinuca = TableSpec(
        style: .snooker, length: 2.84, width: 1.42,
        cushionWidth: 1.4 * 25.4 / 1000, cushionHeight: 0.028,
        cornerPocketWidth: 0.07, cornerPocketAngle: 0, cornerPocketDepth: 0.034,
        cornerPocketRadius: 0.05, cornerJawRadius: 0.03,
        sidePocketWidth: 0.066, sidePocketAngle: 0, sidePocketDepth: 0.022,
        sidePocketRadius: 0.035, sideJawRadius: 0.02
    )

    /// Sinuquinha y bolinho: mesa de bar pequeña con troneras muy ajustadas (bolas de 52 mm).
    static let bar = TableSpec(
        style: .pool, length: 1.96, width: 0.98,
        cushionWidth: 1.6 * 25.4 / 1000, cushionHeight: 0.036,
        cornerPocketWidth: 0.068, cornerPocketAngle: 0, cornerPocketDepth: 0.03,
        cornerPocketRadius: 0.04, cornerJawRadius: 0.025,
        sidePocketWidth: 0.064, sidePocketAngle: 0, sidePocketDepth: 0.02,
        sidePocketRadius: 0.032, sideJawRadius: 0.02
    )

    /// Pirámide rusa: mesa de 12 pies; las troneras apenas son más anchas que la bola (68 mm).
    static let pyramid = TableSpec(
        style: .pool, length: 3.55, width: 1.775,
        cushionWidth: 1.9 * 25.4 / 1000, cushionHeight: 0.046,
        cornerPocketWidth: 0.076, cornerPocketAngle: 0, cornerPocketDepth: 0.04,
        cornerPocketRadius: 0.045, cornerJawRadius: 0.03,
        sidePocketWidth: 0.076, sidePocketAngle: 0, sidePocketDepth: 0.03,
        sidePocketRadius: 0.04, sideJawRadius: 0.02
    )
}

struct LineSegment: Equatable {
    var a: Vec2
    var b: Vec2
    /// true para las bandas largas/cortas principales (cuentan como "banda" en las reglas).
    var isRail: Bool
}

struct JawArc: Equatable {
    var center: Vec2
    var radius: Double
}

enum PocketID: Int, CaseIterable, Codable, Hashable {
    case bottomLeft, bottomMiddle, bottomRight, topRight, topMiddle, topLeft

    var isMiddle: Bool { self == .bottomMiddle || self == .topMiddle }

    var displayName: String {
        switch self {
        case .bottomLeft: return "Esquina inf. izq."
        case .bottomMiddle: return "Central inferior"
        case .bottomRight: return "Esquina inf. der."
        case .topRight: return "Esquina sup. der."
        case .topMiddle: return "Central superior"
        case .topLeft: return "Esquina sup. izq."
        }
    }
}

struct Pocket: Equatable {
    var id: PocketID
    var center: Vec2
    var radius: Double
    /// Punto en el centro de la boca, sobre la línea de las narices (para apuntar).
    var mouth: Vec2
}

/// Geometría de colisión construida a partir de `TableSpec`.
/// Marco: origen en el centro, x a lo largo (−L/2…L/2), y a lo ancho (−W/2…W/2).
struct TableGeometry {
    let spec: TableSpec
    let segments: [LineSegment]
    let jaws: [JawArc]
    let pockets: [Pocket]

    var halfLength: Double { spec.length / 2 }
    var halfWidth: Double { spec.width / 2 }

    init(spec: TableSpec) {
        self.spec = spec
        let l = spec.length
        let w = spec.width
        // pooltool usa x = ancho (0…w), y = largo (0…l). Convertimos a nuestro marco.
        func P(_ px: Double, _ py: Double) -> Vec2 { Vec2(py - l / 2, px - w / 2) }

        let cw = spec.cushionWidth
        let ca = (spec.cornerPocketAngle + 45) * .pi / 180
        let sa = spec.sidePocketAngle * .pi / 180
        let pw = spec.cornerPocketWidth
        let sw = spec.sidePocketWidth
        let rc = spec.cornerJawRadius
        let rs = spec.sideJawRadius
        let dc = rc / tan((.pi / 2 + ca) / 2)
        let ds = rs / tan((.pi / 2 + sa) / 2)
        let c45 = cos(Double.pi / 4)

        var segs: [LineSegment] = []
        func add(_ a: Vec2, _ b: Vec2, rail: Bool) { segs.append(LineSegment(a: a, b: b, isRail: rail)) }

        // Bandas principales
        add(P(0, pw * c45 + dc), P(0, (l - sw) / 2 - ds), rail: true)            // 3
        add(P(0, (l + sw) / 2 + ds), P(0, -pw * c45 + l - dc), rail: true)       // 6
        add(P(w, pw * c45 + dc), P(w, (l - sw) / 2 - ds), rail: true)            // 15
        add(P(w, (l + sw) / 2 + ds), P(w, -pw * c45 + l - dc), rail: true)       // 12
        add(P(pw * c45 + dc, 0), P(-pw * c45 + w - dc, 0), rail: true)           // 18
        add(P(pw * c45 + dc, l), P(-pw * c45 + w - dc, l), rail: true)           // 9
        // Mandíbulas de las troneras centrales
        add(P(-cw, (l + sw) / 2 - cw * sin(sa)), P(-ds * cos(sa), (l + sw) / 2 - ds * sin(sa)), rail: false) // 5
        add(P(-cw, (l - sw) / 2 + cw * sin(sa)), P(-ds * cos(sa), (l - sw) / 2 + ds * sin(sa)), rail: false) // 4
        add(P(w + cw, (l + sw) / 2 - cw * sin(sa)), P(w + ds * cos(sa), (l + sw) / 2 - ds * sin(sa)), rail: false) // 13
        add(P(w + cw, (l - sw) / 2 + cw * sin(sa)), P(w + ds * cos(sa), (l - sw) / 2 + ds * sin(sa)), rail: false) // 14
        // Mandíbulas de las troneras de esquina
        add(P(pw * c45 - cw * tan(ca), -cw), P(pw * c45 - dc * sin(ca), -dc * cos(ca)), rail: false) // 1
        add(P(-cw, pw * c45 - cw * tan(ca)), P(-dc * cos(ca), pw * c45 - dc * sin(ca)), rail: false) // 2
        add(P(pw * c45 - cw * tan(ca), cw + l), P(pw * c45 - dc * sin(ca), l + dc * cos(ca)), rail: false) // 8
        add(P(-cw, -pw * c45 + cw * tan(ca) + l), P(-dc * cos(ca), -pw * c45 + l + dc * sin(ca)), rail: false) // 7
        add(P(cw + w, -pw * c45 + cw * tan(ca) + l), P(w + dc * cos(ca), -pw * c45 + l + dc * sin(ca)), rail: false) // 11
        add(P(-pw * c45 + cw * tan(ca) + w, cw + l), P(-pw * c45 + w + dc * sin(ca), l + dc * cos(ca)), rail: false) // 10
        add(P(cw + w, pw * c45 - cw * tan(ca)), P(w + dc * cos(ca), pw * c45 - dc * sin(ca)), rail: false) // 16
        add(P(-pw * c45 + cw * tan(ca) + w, -cw), P(-pw * c45 + w + dc * sin(ca), -dc * cos(ca)), rail: false) // 17
        self.segments = segs

        // Narices redondeadas de las mandíbulas
        self.jaws = [
            JawArc(center: P(pw * c45 + dc, -rc), radius: rc),
            JawArc(center: P(-rc, pw * c45 + dc), radius: rc),
            JawArc(center: P(-rs, l / 2 - sw / 2 - ds), radius: rs),
            JawArc(center: P(-rs, l / 2 + sw / 2 + ds), radius: rs),
            JawArc(center: P(-rc, l - (pw * c45 + dc)), radius: rc),
            JawArc(center: P(pw * c45 + dc, l + rc), radius: rc),
            JawArc(center: P(w - pw * c45 - dc, l + rc), radius: rc),
            JawArc(center: P(w + rc, l - (pw * c45 + dc)), radius: rc),
            JawArc(center: P(w + rs, l / 2 + sw / 2 + ds), radius: rs),
            JawArc(center: P(w + rs, l / 2 - sw / 2 - ds), radius: rs),
            JawArc(center: P(w + rc, pw * c45 + dc), radius: rc),
            JawArc(center: P(w - pw * c45 - dc, -rc), radius: rc),
        ]

        let cD = spec.cornerPocketDepth / 2.0.squareRoot()
        let sD = spec.sidePocketDepth
        let hl = l / 2, hw = w / 2
        let cm = pw / (2 * 2.0.squareRoot()) // desplazamiento de la boca de esquina
        self.pockets = [
            Pocket(id: .bottomLeft, center: Vec2(-hl - cD, -hw - cD), radius: spec.cornerPocketRadius,
                   mouth: Vec2(-hl + cm, -hw + cm)),
            Pocket(id: .bottomMiddle, center: Vec2(0, -hw - sD), radius: spec.sidePocketRadius,
                   mouth: Vec2(0, -hw)),
            Pocket(id: .bottomRight, center: Vec2(hl + cD, -hw - cD), radius: spec.cornerPocketRadius,
                   mouth: Vec2(hl - cm, -hw + cm)),
            Pocket(id: .topRight, center: Vec2(hl + cD, hw + cD), radius: spec.cornerPocketRadius,
                   mouth: Vec2(hl - cm, hw - cm)),
            Pocket(id: .topMiddle, center: Vec2(0, hw + sD), radius: spec.sidePocketRadius,
                   mouth: Vec2(0, hw)),
            Pocket(id: .topLeft, center: Vec2(-hl - cD, hw + cD), radius: spec.cornerPocketRadius,
                   mouth: Vec2(-hl + cm, hw - cm)),
        ]
    }

    /// ¿Está el centro de una bola de radio R dentro de la superficie de juego?
    func isInsidePlayfield(_ p: Vec2, R: Double, margin: Double = 0) -> Bool {
        abs(p.x) <= halfLength - R - margin && abs(p.y) <= halfWidth - R - margin
    }
}

/// Marcas de la mesa (líneas y puntos), en el marco de la mesa.
/// La "cabecera" (zona de saque / baulk) está en x negativa.
struct TableMarkings {
    let spec: TableSpec

    // MARK: Snooker (WPBSA: línea de baulk a 737 mm, D de 292 mm, negra a 324 mm)
    private var scale: Double { spec.length / 3.569 }
    var baulkLineX: Double { -spec.length / 2 + 0.737 * scale }
    var dRadius: Double { 0.292 * scale }
    /// Vista desde la cabecera, la amarilla está a la derecha de la D (y negativa en nuestra vista).
    var yellowSpot: Vec2 { Vec2(baulkLineX, -dRadius) }
    var greenSpot: Vec2 { Vec2(baulkLineX, dRadius) }
    var brownSpot: Vec2 { Vec2(baulkLineX, 0) }
    var blueSpot: Vec2 { .zero }
    var pinkSpot: Vec2 { Vec2(spec.length / 4, 0) }
    var blackSpot: Vec2 { Vec2(spec.length / 2 - 0.324 * scale, 0) }

    // MARK: Pool
    /// Línea de cabecera (head string): a un cuarto de la longitud.
    var headStringX: Double { -spec.length / 4 }
    var headSpot: Vec2 { Vec2(-spec.length / 4, 0) }
    var footSpot: Vec2 { Vec2(spec.length / 4, 0) }

    func isInD(_ p: Vec2) -> Bool {
        p.x <= baulkLineX && (p - brownSpot).length <= dRadius
    }

    func isBehindHeadString(_ p: Vec2) -> Bool { p.x <= headStringX }
}
