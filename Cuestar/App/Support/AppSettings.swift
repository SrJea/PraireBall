import SwiftUI

enum GuideMode: String, CaseIterable, Identifiable {
    case off, basic, extended, physics
    var id: String { rawValue }
    var title: String {
        switch self {
        case .off: return "Ninguna"
        case .basic: return "Básica"
        case .extended: return "Extendida (rebotes)"
        case .physics: return "Física real"
        }
    }
}

/// Ajustes persistentes del jugador.
final class AppSettings: ObservableObject {
    private let d = UserDefaults.standard

    @Published var guideMode: GuideMode { didSet { d.set(guideMode.rawValue, forKey: "guideMode") } }
    @Published var cueBounces: Int { didSet { d.set(cueBounces, forKey: "cueBounces") } }
    @Published var objectBounces: Int { didSet { d.set(objectBounces, forKey: "objectBounces") } }
    @Published var showGhostBall: Bool { didSet { d.set(showGhostBall, forKey: "showGhostBall") } }
    @Published var squirt: Bool { didSet { d.set(squirt, forKey: "squirt") } }
    @Published var sound: Bool { didSet { d.set(sound, forKey: "sound") } }
    @Published var music: Bool { didSet { d.set(music, forKey: "music"); LobbyMusic.shared.setEnabled(music) } }
    @Published var haptics: Bool { didSet { d.set(haptics, forKey: "haptics") } }
    @Published var skinID: String { didSet { d.set(skinID, forKey: "skinID") } }
    @Published var playerName: String { didSet { d.set(playerName, forKey: "playerName") } }
    /// Reloj de tiro en segundos (0 = sin reloj).
    @Published var shotClock: Int { didSet { d.set(shotClock, forKey: "shotClock") } }

    init() {
        // La guía por defecto pasa a ser la básica (solo la primera trayectoria de la blanca).
        if !d.bool(forKey: "guideV3") { d.set(GuideMode.basic.rawValue, forKey: "guideMode"); d.set(true, forKey: "guideV3") }
        guideMode = GuideMode(rawValue: d.string(forKey: "guideMode") ?? "") ?? .basic
        cueBounces = d.object(forKey: "cueBounces") as? Int ?? 2
        objectBounces = d.object(forKey: "objectBounces") as? Int ?? 2
        showGhostBall = d.object(forKey: "showGhostBall") as? Bool ?? true
        squirt = d.object(forKey: "squirt") as? Bool ?? true
        sound = d.object(forKey: "sound") as? Bool ?? true
        music = d.object(forKey: "music") as? Bool ?? true
        haptics = d.object(forKey: "haptics") as? Bool ?? true
        skinID = d.string(forKey: "skinID") ?? "classic-green"
        playerName = d.string(forKey: "playerName") ?? "Jugador"
        shotClock = d.object(forKey: "shotClock") as? Int ?? 30
    }

    var physicsOptions: PhysicsOptions {
        var o = PhysicsOptions()
        o.squirtThrottle = squirt ? 1 : 0
        return o
    }
}
