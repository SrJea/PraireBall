import SwiftUI
import UIKit

/// Datos compartidos con la versión web (carpeta `web/assets`, copiada al bundle como `assets`).
enum SharedAssets {
    static var root: URL? { Bundle.main.resourceURL?.appendingPathComponent("assets") }

    static func load<T: Decodable>(_ file: String, as type: T.Type) -> T? {
        guard let url = root?.appendingPathComponent(file),
              let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(T.self, from: data)
    }
}

struct RosterPlayer: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var nickname: String
    var country: String
    var discipline: String
    var level: String
    var noise: Double
    var aggression: Double
    var power: Double
    var speed: Double

    var difficulty: AIDifficulty { AIDifficulty(rawValue: level) ?? .medium }

    var profile: AIProfile {
        AIProfile(noise: noise, level: difficulty, aggression: aggression, power: power, speed: speed)
    }

    func plays(_ mode: GameMode) -> Bool {
        switch discipline {
        case "all": return true
        case "snooker": return mode.isSnooker
        case "pool": return mode == .eightBall || mode == .nineBall || mode == .heyball
        case "heyball": return mode == .heyball
        default: return true
        }
    }
}

struct Roster: Codable {
    var disclaimer: String
    var players: [RosterPlayer]

    static let shared: Roster = SharedAssets.load("roster.json", as: Roster.self)
        ?? Roster(disclaimer: "", players: [])
}

struct SkinCredit: Codable, Hashable {
    var author: String
    var license: String
    var source: String
}

struct TableSkin: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var cloth: String?
    var image: String?
    var overlay: Double?
    var rail: String
    var category: String?
    var credit: SkinCredit?
    /// Se desbloquea en la tienda de la carrera.
    var unlock: String?

    var clothColor: UIColor { UIColor(hex: cloth ?? "#1f7a3a") }
    var railColor: UIColor { UIColor(hex: rail) }

    /// Imagen de la skin (ruta relativa a `web/`, p. ej. "assets/skins/x.jpg").
    var uiImage: UIImage? {
        guard let image, let base = Bundle.main.resourceURL else { return nil }
        return UIImage(contentsOfFile: base.appendingPathComponent(image).path)
    }
}

struct SkinCatalog: Codable {
    var skins: [TableSkin]

    static let shared: SkinCatalog = SharedAssets.load("skins.json", as: SkinCatalog.self)
        ?? SkinCatalog(skins: [TableSkin(id: "classic-green", name: "Clásico verde", cloth: "#1f7a3a", rail: "#5a3418")])

    func skin(_ id: String) -> TableSkin { skins.first { $0.id == id } ?? skins[0] }
}

extension UIColor {
    convenience init(hex: String) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        var v: UInt64 = 0
        Scanner(string: s).scanHexInt64(&v)
        self.init(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255,
                  blue: CGFloat(v & 0xFF) / 255, alpha: 1)
    }
}
