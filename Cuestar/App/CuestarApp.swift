import SwiftUI

@main
struct CuestarApp: App {
    @StateObject private var settings = AppSettings()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(settings)
                .preferredColorScheme(.dark)
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
        }
    }
}

struct RootView: View {
    @EnvironmentObject var settings: AppSettings
    @State private var controller: GameController?

    var body: some View {
        ZStack {
            if let controller {
                GameView(controller: controller) {
                    self.controller = nil
                }
                .transition(.opacity)
            } else {
                MenuView { mode, opponent, p2 in
                    controller = GameController(mode: mode, settings: settings, opponent: opponent, secondPlayerName: p2)
                }
                .transition(.opacity)
            }
        }
        .animation(.easeInOut(duration: 0.25), value: controller == nil)
    }
}
