import AVFoundation
import UIKit

/// Sonidos procedurales (sin archivos de audio): choque de bolas, banda, tronera y taco.
final class SoundEngine {
    static let shared = SoundEngine()

    enum Kind { case click, cushion, pocket, cue }

    private let engine = AVAudioEngine()
    private var players: [AVAudioPlayerNode] = []
    private var buffers: [Kind: AVAudioPCMBuffer] = [:]
    private var nextPlayer = 0
    private let format: AVAudioFormat
    var enabled = true

    private init() {
        format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)!
        try? AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
        for _ in 0..<8 {
            let p = AVAudioPlayerNode()
            engine.attach(p)
            engine.connect(p, to: engine.mainMixerNode, format: format)
            players.append(p)
        }
        buffers[.click] = synth(duration: 0.05) { t in
            sin(2 * .pi * 2600 * t) * exp(-t * 140) * 0.8 + Double.random(in: -1...1) * exp(-t * 400) * 0.3
        }
        buffers[.cushion] = synth(duration: 0.12) { t in
            sin(2 * .pi * 140 * t) * exp(-t * 35) * 0.9 + Double.random(in: -1...1) * exp(-t * 120) * 0.15
        }
        buffers[.pocket] = synth(duration: 0.35) { t in
            (sin(2 * .pi * 90 * t) * 0.7 + sin(2 * .pi * 210 * t) * 0.3) * exp(-t * 9) * 0.9
                + Double.random(in: -1...1) * exp(-t * 30) * 0.1
        }
        buffers[.cue] = synth(duration: 0.06) { t in
            sin(2 * .pi * 900 * t) * exp(-t * 90) * 0.6 + Double.random(in: -1...1) * exp(-t * 250) * 0.4
        }
        try? engine.start()
    }

    private func synth(duration: Double, _ f: (Double) -> Double) -> AVAudioPCMBuffer {
        let frames = AVAudioFrameCount(duration * format.sampleRate)
        let buf = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames)!
        buf.frameLength = frames
        let ch = buf.floatChannelData![0]
        for i in 0..<Int(frames) {
            ch[i] = Float(f(Double(i) / format.sampleRate))
        }
        return buf
    }

    func play(_ kind: Kind, volume: Double = 1) {
        guard enabled, let buf = buffers[kind] else { return }
        if !engine.isRunning { try? engine.start() }
        let p = players[nextPlayer]
        nextPlayer = (nextPlayer + 1) % players.count
        p.volume = Float(volume.clamped(0.05, 1))
        p.scheduleBuffer(buf, at: nil, options: [.interrupts], completionHandler: nil)
        if !p.isPlaying { p.play() }
    }
}

enum Haptics {
    static var enabled = true
    static func impact(_ style: UIImpactFeedbackGenerator.FeedbackStyle = .light, intensity: CGFloat = 1) {
        guard enabled else { return }
        UIImpactFeedbackGenerator(style: style).impactOccurred(intensity: intensity)
    }
    static func selection() {
        guard enabled else { return }
        UISelectionFeedbackGenerator().selectionChanged()
    }
}
