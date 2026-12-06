import SwiftUI

@main
struct CuestarApp: App {
    @StateObject private var settings = AppSettings()
    @StateObject private var store = CareerStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(settings)
                .environmentObject(store)
                .preferredColorScheme(.dark)
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
        }
    }
}

struct RootView: View {
    enum Screen { case home, quick, career, arcade }

    @EnvironmentObject var settings: AppSettings
    @EnvironmentObject var store: CareerStore
    @State private var controller: GameController?
    @State private var screen: Screen = .home

    var body: some View {
        ZStack {
            if let controller {
                GameView(controller: controller) {
                    self.controller = nil
                }
                .transition(.opacity)
            } else {
                switch screen {
                case .home:
                    HomeView(onQuick: { screen = .quick }, onCareer: { screen = .career }, onArcade: { screen = .arcade })
                        .transition(.opacity)
                case .quick:
                    MenuView(onBack: { screen = .home }) { mode, opponent, p2 in
                        let gc = GameController(mode: mode, settings: settings, opponent: opponent, secondPlayerName: p2)
                        if opponent != nil { gc.onFrameEnd = { [store] won, _ in if won { store.quickWin() }; return nil } }
                        controller = gc
                    }
                    .transition(.opacity)
                case .career:
                    CareerView(slot: .career, onExit: { screen = .home }, onPlay: { play(.career) })
                        .transition(.opacity)
                case .arcade:
                    ArcadeView(onExit: { screen = .home }, onPlay: { play(.arcade) })
                        .transition(.opacity)
                }
            }
        }
        .overlay(alignment: .top) { CrateToast() }
        .animation(.easeInOut(duration: 0.25), value: controller == nil)
        .onAppear { LobbyMusic.shared.setEnabled(settings.music) }
        .onChange(of: controller == nil) { _, lobby in LobbyMusic.shared.setLobby(lobby) }
        .animation(.easeInOut(duration: 0.2), value: screen)
    }

    /// Lanza (o reanuda) el partido del jugador en la carrera o el torneo.
    private func play(_ slot: CareerStore.Slot) {
        guard let info = store.update(slot, { $0.startLive() }) ?? nil, let c = store.get(slot) else { return }
        let opp = Opponent(name: info.opp.name, profile: c.profile(of: info.opp),
                           nickname: info.opp.nickname.isEmpty ? nil : info.opp.nickname, country: info.opp.country)
        let ctx = MatchContext(event: info.def.name, round: info.round, race: info.live.race,
                               me: info.live.me, them: info.live.them, mods: slot == .career ? c.mods : nil)
        let gc = GameController(mode: info.def.mode, settings: settings, opponent: opp, match: ctx, playerName: c.me.name)
        gc.onFrameEnd = { [store] won, hb in store.recordFrame(slot, won: won, highestBreak: hb) }
        controller = gc
    }
}
