import Foundation

enum MotionState: Int, Codable {
    case stationary, spinning, sliding, rolling, pocketed
}

/// Tipo de bola. Identificador numérico: 0 = blanca.
/// Pool: 1…15. Snooker: rojas 101…115, colores 2…7 (amarilla…negra).
enum BallKind: Equatable, Hashable, Codable {
    case cue
    case pool(Int)          // 1…15
    case red(Int)           // índice de roja (snooker)
    case colour(SnookerColour)
    case pyr(Int)           // pirámide rusa: bola blanca numerada 1…15
    case pyrCue             // pirámide rusa: bola de tiro roja

    var isCue: Bool { self == .cue || self == .pyrCue }
}

enum SnookerColour: Int, Codable, CaseIterable, Comparable {
    case yellow = 2, green, brown, blue, pink, black

    var value: Int { rawValue }
    var name: String {
        switch self {
        case .yellow: return "Amarilla"
        case .green: return "Verde"
        case .brown: return "Marrón"
        case .blue: return "Azul"
        case .pink: return "Rosa"
        case .black: return "Negra"
        }
    }
    static func < (a: SnookerColour, b: SnookerColour) -> Bool { a.rawValue < b.rawValue }
}

struct Ball: Equatable, Codable, Identifiable {
    var id: Int
    var kind: BallKind
    var pos: Vec2
    var vel: Vec2 = .zero
    /// Velocidad angular (rad/s). z = efecto lateral.
    var spin: Vec3 = .zero
    var state: MotionState = .stationary
    /// Orientación visual (solo render).
    var orientation: Quat = .identity
    var pocket: PocketID? = nil

    var isOnTable: Bool { state != .pocketed }
    var isMoving: Bool { state != .stationary && state != .pocketed }

    var poolNumber: Int? {
        if case .pool(let n) = kind { return n }
        return nil
    }
    var snookerColour: SnookerColour? {
        if case .colour(let c) = kind { return c }
        return nil
    }
    var isRed: Bool {
        if case .red = kind { return true }
        return false
    }
    /// Valor en snooker (roja = 1).
    var snookerValue: Int {
        switch kind {
        case .red: return 1
        case .colour(let c): return c.value
        default: return 0
        }
    }

    static func cue(at p: Vec2) -> Ball { Ball(id: 0, kind: .cue, pos: p) }
}
