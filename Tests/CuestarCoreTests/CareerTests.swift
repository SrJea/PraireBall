import XCTest
#if canImport(CuestarCore)
@testable import CuestarCore
#else
@testable import Cuestar
#endif

final class CareerTests: XCTestCase {
    private func roster() -> [RosterEntry] {
        let levels = ["easy", "medium", "hard", "pro"]
        var r: [RosterEntry] = []
        for (i, d) in ["pool", "snooker", "heyball", "all"].enumerated() {
            for j in 0..<6 {
                r.append(RosterEntry(id: "r\(i)_\(j)", name: "Rival \(i)-\(j)", nickname: "", country: "🇪🇸", discipline: d,
                                     level: levels[j % 4], noise: 0.5, aggression: 0.7, power: 1, speed: 1))
            }
        }
        return r
    }

    /// Juega una temporada entera ganando o perdiendo frames al azar.
    private func playSeason(_ c: inout Career, winRate: Double, rng: inout SystemRandomNumberGenerator) -> Career.SeasonSummary? {
        var guardN = 0
        while guardN < 400 {
            guardN += 1
            switch c.nextAction() {
            case .sponsor: c.chooseSponsor("tiza")
            case .seasonEnd: return c.endSeason()
            case .arcadeDone: return nil
            case .notInvited, .eventDone: c.nextEvent()
            case .simulate: c.simulateRound()
            case .match:
                guard c.startLive() != nil else { XCTFail("startLive nil"); return nil }
                var done = false
                while !done { done = c.recordFrame(won: Double.random(in: 0..<1, using: &rng) < winRate, highestBreak: 12).done }
                c.finishLive()
            }
        }
        XCTFail("bucle sin fin")
        return nil
    }

    func testFullSeasonsPoolAndSnooker() throws {
        var rng = SystemRandomNumberGenerator()
        for tour in [Tour.pool, .snooker] {
            var c = Career(name: "Prueba", country: "🇪🇸", avatar: "gato", tour: tour, length: .short, roster: roster(), seed: 42)
            XCTAssertEqual(c.players.count, 32)
            XCTAssertNotNil(c.rival)
            for _ in 0..<2 {
                let s = try XCTUnwrap(playSeason(&c, winRate: 0.7, rng: &rng))
                XCTAssertGreaterThanOrEqual(s.rank, 1)
            }
            XCTAssertEqual(c.season, 3)
            XCTAssertEqual(c.history.count, 2 * Calendars.of(tour).count)
            XCTAssertGreaterThan(c.stats.played, 0)
            // Se puede guardar y cargar.
            let data = try JSONEncoder().encode(c)
            let back = try JSONDecoder().decode(Career.self, from: data)
            XCTAssertEqual(back.season, c.season)
            XCTAssertEqual(back.me.attrs, c.me.attrs)
            XCTAssertEqual(back.players.count, c.players.count)
        }
    }

    func testAttributesAndMods() {
        var c = Career(name: "A", country: "🇪🇸", avatar: "", tour: .pool, length: .normal, roster: roster(), seed: 1)
        let before = c.mods
        c.gainXP(300)
        XCTAssertEqual(c.me.level, 2)
        XCTAssertEqual(c.me.points, 3)
        XCTAssertTrue(c.spend(.power))
        XCTAssertGreaterThan(c.mods.powerMax, before.powerMax)
        XCTAssertEqual(c.mods.guideCap, "basic")
        c.me.attrs[.vision] = 95
        XCTAssertEqual(c.mods.guideCap, "physics")
    }

    func testWithdrawGivesNoPrize() {
        var c = Career(name: "A", country: "🇪🇸", avatar: "", tour: .pool, length: .short, roster: roster(), seed: 7)
        c.chooseSponsor("topo")
        let m0 = c.money
        c.nextEvent()
        XCTAssertEqual(c.money, m0)
        XCTAssertEqual(c.history.last?.reached, .RET)
    }

    func testShop() {
        var c = Career(name: "A", country: "🇪🇸", avatar: "", tour: .pool, length: .short, roster: roster(), seed: 3)
        XCTAssertFalse(c.buy("cue:cobra", owned: []))
        c.money = 20000
        XCTAssertTrue(c.buy("cue:cobra", owned: []))
        XCTAssertEqual(c.money, 5000)
        XCTAssertEqual(c.pendingUnlocks, ["cue:cobra"])
        c.money = 50000
        XCTAssertFalse(c.buy("cue:cobra", owned: ["cue:cobra"]))
    }

    func testArcade() throws {
        var rng = SystemRandomNumberGenerator()
        for def in [Calendars.pool[0], Calendars.snooker[3], Calendars.custom(.heyball, size: 8)] {
            var c = Career(arcade: def, level: .hard, length: .short, name: "Yo", country: "🇪🇸", avatar: "", roster: roster(), seed: 9)
            XCTAssertEqual(c.players.count, def.size)
            XCTAssertNil(playSeason(&c, winRate: 0.6, rng: &rng))
            XCTAssertEqual(c.history.count, 1)
            XCTAssertEqual(c.money, 0)
            let data = try JSONEncoder().encode(c)
            XCTAssertNoThrow(try JSONDecoder().decode(Career.self, from: data))
        }
    }

    func testCrates() {
        XCTAssertEqual(CrateType.forResult(.W, arcade: false, level: .normal), .gold)
        XCTAssertEqual(CrateType.forResult(.SF, arcade: false, level: .normal), .bronze)
        XCTAssertEqual(CrateType.forResult(.W, arcade: true, level: .legend), .gold)
        XCTAssertNil(CrateType.forResult(.SF, arcade: true, level: .normal))
        var owned: [String] = []
        var seed = 0.3
        let rnd = { () -> Double in seed = (seed * 9301 + 49297).truncatingRemainder(dividingBy: 233280); return seed / 233280 }
        for _ in CrateItem.all {
            let it = CrateItem.roll(.bronze, owned: owned, rnd: rnd)
            XCTAssertNotNil(it)
            XCTAssertFalse(owned.contains(it!.id))
            owned.append(it!.id)
        }
        XCTAssertNil(CrateItem.roll(.gold, owned: owned, rnd: rnd))
        var c = Career(name: "A", country: "🇪🇸", avatar: "", tour: .pool, length: .short, roster: roster(), seed: 3)
        c.award(.silver, "x")
        XCTAssertEqual(c.pendingCrates, ["silver|x"])
        // Una partida guardada sin el campo nuevo se sigue leyendo.
        var json = try! JSONSerialization.jsonObject(with: JSONEncoder().encode(c)) as! [String: Any]
        json.removeValue(forKey: "pendingCrates")
        XCTAssertNoThrow(try JSONDecoder().decode(Career.self, from: JSONSerialization.data(withJSONObject: json)))
    }
}
