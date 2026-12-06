import Foundation

/// Cajas de premio (mismas reglas que la web, `web/src/crates.js`). En iOS solo hay tapetes
/// personalizables, así que las cajas dan los tapetes exclusivos; con la colección completa dan dinero.
enum CrateType: String, Codable, CaseIterable, Identifiable {
    case bronze, silver, gold
    var id: String { rawValue }
    var name: String { ["bronze": "Caja de bronce", "silver": "Caja de plata", "gold": "Caja de oro"][rawValue]! }
    /// Probabilidad de común, rara, épica y legendaria.
    var odds: [Rarity: Double] {
        switch self {
        case .bronze: return [.common: 0.72, .rare: 0.23, .epic: 0.05, .legendary: 0]
        case .silver: return [.common: 0.40, .rare: 0.42, .epic: 0.15, .legendary: 0.03]
        case .gold: return [.common: 0.10, .rare: 0.40, .epic: 0.35, .legendary: 0.15]
        }
    }
    var refund: Int { self == .bronze ? 800 : self == .silver ? 2000 : 5000 }

    /// Caja por la ronda alcanzada en un torneo.
    static func forResult(_ r: Reached?, arcade: Bool, level: ArcadeLevel) -> CrateType? {
        guard let r else { return nil }
        if arcade {
            if r == .W { return level == .hard || level == .legend ? .gold : .silver }
            return r == .F ? .bronze : nil
        }
        return [Reached.W: CrateType.gold, .F: .silver, .SF: .bronze][r]
    }
}

enum Rarity: String, Codable, CaseIterable {
    case common, rare, epic, legendary
    var name: String { ["common": "Común", "rare": "Rara", "epic": "Épica", "legendary": "Legendaria"][rawValue]! }
}

struct CrateItem: Hashable, Identifiable {
    var id: String, skin: String, name: String, rarity: Rarity

    static let all: [CrateItem] = [
        CrateItem(id: "table:crate-coral", skin: "crate-coral", name: "Tapete Coral", rarity: .common),
        CrateItem(id: "table:crate-ambar", skin: "crate-ambar", name: "Tapete Ámbar", rarity: .common),
        CrateItem(id: "table:crate-glaciar", skin: "crate-glaciar", name: "Tapete Glaciar", rarity: .rare),
        CrateItem(id: "table:crate-carmesi", skin: "crate-carmesi", name: "Tapete Carmesí", rarity: .rare),
        CrateItem(id: "table:crate-esmeralda", skin: "crate-esmeralda", name: "Tapete Esmeralda real", rarity: .epic),
        CrateItem(id: "table:crate-onix", skin: "crate-onix", name: "Tapete Ónix", rarity: .legendary),
    ]
    static func isCrate(_ unlock: String?) -> Bool { unlock.map { u in all.contains { $0.id == u } } ?? false }

    /// Sortea un objeto que aún no se tiene (nil si ya están todos).
    static func roll(_ type: CrateType, owned: [String], rnd: () -> Double) -> CrateItem? {
        let free = all.filter { !owned.contains($0.id) }
        guard !free.isEmpty else { return nil }
        let order = Rarity.allCases
        var x = rnd(), want = Rarity.common
        for r in order { let p = type.odds[r] ?? 0; if x < p { want = r; break }; x -= p }
        let wi = order.firstIndex(of: want)!
        let tryOrder: [Rarity] = [want] + Array(order[..<wi].reversed()) + Array(order[(wi + 1)...])
        for r in tryOrder {
            let pool = free.filter { $0.rarity == r }
            if !pool.isEmpty { return pool[min(pool.count - 1, Int(rnd() * Double(pool.count)))] }
        }
        return free.first
    }
}
