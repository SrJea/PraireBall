import SwiftUI
import UIKit

/// Guarda en disco la carrera y el torneo arcade en curso (JSON en Application Support).
/// Se guarda tras cada cambio, así que cerrar la app nunca pierde progreso.
final class CareerStore: ObservableObject {
    enum Slot { case career, arcade }

    @Published private(set) var career: Career? = nil
    @Published private(set) var arcade: Career? = nil
    /// Desbloqueos de la tienda y los trofeos (compartidos con los ajustes).
    @Published private(set) var unlocks: [String]

    private let d = UserDefaults.standard

    init() {
        unlocks = d.stringArray(forKey: "unlocks") ?? []
        if let c = Self.read("career.json") { set(.career, c) }
        if let a = Self.read("arcade.json") { set(.arcade, a) }
    }

    func get(_ s: Slot) -> Career? { s == .career ? career : arcade }

    /// Cambia la carrera o el torneo y lo guarda.
    @discardableResult
    func update<T>(_ s: Slot, _ f: (inout Career) -> T) -> T? {
        guard var c = get(s) else { return nil }
        let r = f(&c)
        set(s, c)
        return r
    }

    func set(_ s: Slot, _ c: Career?) {
        var c = c
        if var cc = c, !cc.pendingUnlocks.isEmpty {
            for u in cc.pendingUnlocks where !unlocks.contains(u) { unlocks.append(u) }
            cc.pendingUnlocks = []
            d.set(unlocks, forKey: "unlocks")
            c = cc
        }
        // Deja preparado el torneo actual: así las vistas pueden consultar `nextAction()` sobre una copia sin cambiar nada.
        if var cc = c { _ = cc.nextAction(); c = cc }
        if s == .career { career = c } else { arcade = c }
        Self.write(c, s == .career ? "career.json" : "arcade.json")
    }

    func isUnlocked(_ id: String?) -> Bool { id == nil || unlocks.contains(id!) }

    /// Anota un frame del partido en curso. Si el partido acaba, lo cierra y avanza el torneo.
    func recordFrame(_ s: Slot, won: Bool, highestBreak: Int) -> MatchScore? {
        update(s) { (c: inout Career) -> MatchScore in
            let r = c.recordFrame(won: won, highestBreak: highestBreak)
            let race = c.live?.race ?? 1
            var matchWon = false
            if r.done { matchWon = c.finishLive()?.won ?? false }
            return MatchScore(me: r.me, them: r.them, race: race, done: r.done, won: matchWon)
        }
    }

    static var roster: [RosterEntry] {
        Roster.shared.players.map {
            RosterEntry(id: $0.id, name: $0.name, nickname: $0.nickname, country: $0.country, discipline: $0.discipline,
                        level: $0.level, noise: $0.noise, aggression: $0.aggression, power: $0.power, speed: $0.speed)
        }
    }

    // MARK: - Disco
    private static var dir: URL {
        let u = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }
    private static func read(_ name: String) -> Career? {
        guard let data = try? Data(contentsOf: dir.appendingPathComponent(name)) else { return nil }
        return try? JSONDecoder().decode(Career.self, from: data)
    }
    private static func write(_ c: Career?, _ name: String) {
        let url = dir.appendingPathComponent(name)
        guard let c else { try? FileManager.default.removeItem(at: url); return }
        if let data = try? JSONEncoder().encode(c) { try? data.write(to: url, options: .atomic) }
    }
}

struct MatchScore: Equatable {
    var me: Int, them: Int, race: Int, done: Bool, won: Bool
}

/// Mascotas para el jugador (fotos de las skins de mesa).
enum Avatars {
    static let all: [(id: String, name: String, img: String)] = [
        ("perrito", "Perrito", "assets/skins/perrito-vigia.jpg"),
        ("gato", "Gata", "assets/skins/gata-calico.jpg"),
        ("pinguino", "Pingüino", "assets/skins/pinguinos-rey.jpg"),
        ("panda", "Panda rojo", "assets/skins/panda-rojo.jpg"),
        ("corgi", "Corgi", "assets/skins/corgi-playa.jpg"),
    ]
    static let flags = ["🇪🇸", "🇲🇽", "🇦🇷", "🇨🇴", "🇨🇱", "🇵🇪", "🇺🇸", "🇬🇧", "🇮🇪", "🇫🇷", "🇩🇪", "🇮🇹", "🇵🇹", "🇧🇷", "🇨🇳", "🇯🇵", "🇵🇭", "🇦🇺"]
    private static var cache: [String: UIImage] = [:]

    static func image(_ id: String) -> UIImage? {
        if let i = cache[id] { return i }
        let a = all.first { $0.id == id } ?? all[0]
        guard let base = Bundle.main.resourceURL,
              let full = UIImage(contentsOfFile: base.appendingPathComponent(a.img).path) else { return nil }
        // Miniatura cuadrada para no cargar fotos de 1600 px en cada vista.
        let side: CGFloat = 240
        let scale = side / min(full.size.width, full.size.height)
        let size = CGSize(width: full.size.width * scale, height: full.size.height * scale)
        let thumb = UIGraphicsImageRenderer(size: CGSize(width: side, height: side)).image { _ in
            full.draw(in: CGRect(x: (side - size.width) / 2, y: (side - size.height) / 2, width: size.width, height: size.height))
        }
        cache[id] = thumb
        return thumb
    }
}
