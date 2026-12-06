import Foundation

/// Parámetros físicos de bola. Valores por defecto tomados de pooltool
/// (https://github.com/ekiefl/pooltool, Apache 2.0), que a su vez se basan en
/// https://billiards.colostate.edu/faq/physics/physical-properties/
struct BallPhysics: Equatable, Codable {
    /// Masa (kg)
    var m: Double
    /// Radio (m)
    var R: Double
    /// Coeficiente de fricción de deslizamiento bola-paño
    var u_s: Double
    /// Coeficiente de fricción de rodadura
    var u_r: Double
    /// Proporcionalidad de la fricción de giro sobre el eje vertical (u_sp = k * R)
    var u_spProportionality: Double
    /// Coeficiente de restitución bola-bola
    var e_b: Double
    /// Coeficiente de restitución bola-banda
    var e_c: Double
    /// Coeficiente de fricción bola-banda
    var f_c: Double
    /// Gravedad
    var g: Double = 9.81

    var u_sp: Double { u_spProportionality * R }

    /// Bola de pool estándar (2 1/4", 57.15 mm).
    static let pool = BallPhysics(
        m: 0.170097, R: 0.028575, u_s: 0.2, u_r: 0.01,
        u_spProportionality: 10 * 2 / 5 / 9, e_b: 0.95, e_c: 0.85, f_c: 0.2
    )

    /// Bola de snooker (52.5 mm). Parámetros "SNOOKER_GENERIC" de pooltool.
    static let snooker = BallPhysics(
        m: 0.140, R: 0.02619375, u_s: 0.5, u_r: 0.01,
        u_spProportionality: 10 * 2 / 5 / 9, e_b: 0.95, e_c: 0.85, f_c: 0.5
    )

    /// Bola de mesa de bar brasileña (52 mm).
    static let bar: BallPhysics = { var b = BallPhysics.pool; b.R = 0.026; b.m = 0.155; return b }()

    /// Bola de pirámide rusa (68 mm, 285 g).
    static let pyramid = BallPhysics(
        m: 0.285, R: 0.034, u_s: 0.2, u_r: 0.01,
        u_spProportionality: 10 * 2 / 5 / 9, e_b: 0.95, e_c: 0.85, f_c: 0.2
    )
}

/// Especificaciones del taco (pooltool `CueSpecs`).
struct CueSpecs: Equatable, Codable {
    /// Masa del taco (kg)
    var M: Double
    /// Radio de la suela
    var tipRadius: Double
    /// Masa efectiva de la punta (determina el squirt)
    var endMass: Double

    static let pool = CueSpecs(M: 0.567, tipRadius: 0.0106045, endMass: 0.170097 / 30)
    static let snooker = CueSpecs(M: 0.478, tipRadius: 0.0106045, endMass: 0.140 / 30)
    static let pyramid = CueSpecs(M: 0.72, tipRadius: 0.0065, endMass: 0.285 / 30)
}

/// Ajustes del motor que el jugador puede cambiar en Ajustes.
struct PhysicsOptions: Equatable, Codable {
    /// Multiplicador del squirt (desvío de la blanca al usar efecto lateral). 0 = desactivado.
    var squirtThrottle: Double = 1.0
    /// Multiplicador del efecto generado por el golpe.
    var englishThrottle: Double = 1.0
    /// Fricción bola-bola variable (curva de Alciatore). Si es false se usa 0.05 fijo.
    var alciatoreFriction: Bool = true
    /// Velocidad máxima del taco al 100% de potencia (m/s)
    var maxCueSpeed: Double = 7.0
}
