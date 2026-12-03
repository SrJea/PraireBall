import AVFoundation

/// Música de ascensor en los menús (los mismos temas de Pixabay que la web, en `assets/music`).
final class LobbyMusic: NSObject, AVAudioPlayerDelegate {
    static let shared = LobbyMusic()
    private let files = ["hitslab-lounge-jazz-elevator", "mondamusic-lounge-jazz-elevator",
                         "the-mountain-elevator", "alex-morgan-elevator-on-hold"]
    private var index = Int.random(in: 0..<4)
    private var player: AVAudioPlayer?
    private var enabled = true
    private var inLobby = true

    func setEnabled(_ on: Bool) { enabled = on; update() }
    func setLobby(_ on: Bool) { inLobby = on; update() }

    private func update() {
        if enabled && inLobby {
            if player == nil { load() }
            guard let p = player, !p.isPlaying else { return }
            p.volume = 0
            p.play()
            p.setVolume(0.32, fadeDuration: 0.9)
        } else if let p = player, p.isPlaying {
            p.setVolume(0, fadeDuration: 0.4)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { [weak self] in
                guard let self, !(self.enabled && self.inLobby) else { return }
                p.pause()
            }
        }
    }

    private func load() {
        guard let url = SharedAssets.root?.appendingPathComponent("music/\(files[index]).mp3"),
              let p = try? AVAudioPlayer(contentsOf: url) else { player = nil; return }
        p.delegate = self
        p.prepareToPlay()
        player = p
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        index = (index + 1) % files.count
        self.player = nil
        update()
    }
}
