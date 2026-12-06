import SwiftUI
import SpriteKit

struct GameView: View {
    @ObservedObject var controller: GameController
    var onExit: () -> Void
    @State private var showSpin = false
    @State private var showSettings = false
    @State private var showPauseMenu = false

    var body: some View {
        ZStack {
            SpriteView(scene: controller.scene, options: [.ignoresSiblingOrder])
                .ignoresSafeArea()

            VStack(spacing: 0) {
                ScoreBoardView(controller: controller, onMenu: { showPauseMenu = true })
                Spacer()
            }

            HStack {
                PowerBarView(controller: controller)
                    .frame(width: 70)
                    .padding(.leading, 12)
                    .padding(.vertical, 56)
                Spacer()
                VStack(spacing: 14) {
                    SpinButton(side: controller.spinSide, vertical: controller.spinVertical) { showSpin = true }
                    FineAimWheel(controller: controller)
                        .frame(width: 46)
                }
                .padding(.trailing, 10)
                .padding(.vertical, 56)
            }

            ToastStack(toasts: controller.toasts)

            if controller.phase == .cpuThinking {
                VStack {
                    Spacer()
                    Label("\(controller.state.players[controller.state.current].name) está pensando…", systemImage: "brain")
                        .font(.footnote.bold())
                        .padding(.horizontal, 14).padding(.vertical, 8)
                        .background(Capsule().fill(.black.opacity(0.6)))
                        .padding(.bottom, 12)
                }
            }

            if controller.state.requiresCalledPocket && controller.isHumanTurn && controller.phase == .aiming {
                VStack {
                    Spacer()
                    Text(controller.calledPocket == nil ? "Toca una tronera para cantar la 8 (no se puede cambiar)" : "Tronera cantada: \(controller.calledPocket!.displayName)")
                        .font(.footnote.bold())
                        .padding(.horizontal, 14).padding(.vertical, 8)
                        .background(Capsule().fill(.black.opacity(0.6)))
                        .padding(.bottom, 12)
                }
            }

            if controller.phase == .decision, case .snookerFoul(let fb) = controller.state.pendingDecision {
                DecisionOverlay(freeBall: fb, foulText: controller.lastReport?.foulReason) { playOn, free in
                    controller.resolveDecision(playOn: playOn, freeBall: free)
                }
            }

            if controller.phase == .frameOver {
                FrameOverOverlay(controller: controller, onExit: onExit)
            }

            if showSpin {
                SpinPicker(side: $controller.spinSide, vertical: $controller.spinVertical, elevation: $controller.elevation) {
                    showSpin = false
                }
            }
        }
        .sheet(isPresented: $showSettings) { SettingsView(controller: controller).environmentObject(controller.settings) }
        .confirmationDialog("Pausa", isPresented: $showPauseMenu) {
            Button("Ajustes") { showSettings = true }
            if controller.match == nil {
                Button("Reiniciar frame") { controller.nextFrame() }
                Button("Salir al menú", role: .destructive) { onExit() }
            } else {
                Button("Pausa (volver al panel)") { onExit() }
            }
            Button("Seguir", role: .cancel) {}
        }
        .onChange(of: showSettings || showPauseMenu) { _, paused in controller.clockPaused = paused }
    }
}

// MARK: - Marcador

struct ScoreBoardView: View {
    @ObservedObject var controller: GameController
    var onMenu: () -> Void

    var body: some View {
        let s = controller.state
        HStack(spacing: 10) {
            Button(action: onMenu) {
                Image(systemName: "line.3.horizontal").font(.title3).padding(8)
            }
            playerCard(0, s)
            centerInfo(s)
            playerCard(1, s)
        }
        .padding(.horizontal, 8)
        .padding(.top, 4)
        .frame(height: 46)
    }

    private func playerCard(_ i: Int, _ s: GameState) -> some View {
        let p = s.players[i]
        let active = s.current == i && !s.frameOver
        return HStack(spacing: 6) {
            if i == 1 { Spacer(minLength: 0) }
            VStack(alignment: i == 0 ? .leading : .trailing, spacing: 1) {
                Text(p.name).font(.caption.bold()).lineLimit(1)
                HStack(spacing: 4) {
                    if s.mode.isScored {
                        Text("\(p.score)").font(.title3.monospacedDigit().bold())
                    } else {
                        groupIcons(p, s)
                    }
                    Text("(\(p.framesWon))").font(.caption2).foregroundStyle(.secondary)
                }
            }
            if i == 0 { Spacer(minLength: 0) }
        }
        .padding(.horizontal, 10).padding(.vertical, 4)
        .frame(maxWidth: .infinity)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(.ultraThinMaterial))
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color.white.opacity(active ? 0.2 : 0)))
        .overlay(GlassEdge(shape: RoundedRectangle(cornerRadius: 14, style: .continuous)))
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color.white, lineWidth: active ? 2 : 0))
        .shadow(color: active ? .white.opacity(0.25) : .clear, radius: 10)
        .environment(\.colorScheme, .dark)
    }

    @ViewBuilder
    private func groupIcons(_ p: PlayerState, _ s: GameState) -> some View {
        if let g = p.group {
            let remaining = s.objectBallsOnTable.map(\.id).filter { g.contains($0) }.sorted()
            HStack(spacing: 2) {
                ForEach(remaining, id: \.self) { n in MiniBall(number: n) }
                if remaining.isEmpty { MiniBall(number: 8) }
            }
        } else if s.mode == .nineBall {
            Text(p.consecutiveFouls > 0 ? "Faltas: \(p.consecutiveFouls)" : " ").font(.caption2)
        } else {
            Text("Mesa abierta").font(.caption2).foregroundStyle(.secondary)
        }
    }

    private func centerInfo(_ s: GameState) -> some View {
        VStack(spacing: 1) {
            if let m = controller.match {
                Text("\(m.round) · al mejor de \(m.race * 2 - 1)").font(.caption2.bold()).foregroundStyle(Theme.accent).lineLimit(1)
            } else {
                Text(s.mode.title).font(.caption2).foregroundStyle(.secondary)
            }
            if s.mode.isSnooker {
                Text("Tacada \(s.currentBreak) · Quedan \(s.snookerPointsRemaining)").font(.caption.bold())
                Text(onText(s)).font(.caption2).foregroundStyle(.yellow)
            } else if s.mode == .sinuca {
                Text("Tacada \(s.currentBreak)").font(.caption.bold())
                Text(sinucaText(s)).font(.caption2).foregroundStyle(.yellow)
            } else if s.mode == .points8 {
                Text("Quedan \(s.points8Remaining) puntos").font(.caption.bold())
            } else if s.mode == .pyramid {
                Text("A \(GameState.pyramidTarget) puntos").font(.caption.bold())
                Text("Doble toque en una bola para tirar con ella").font(.caption2).foregroundStyle(.secondary).lineLimit(1)
            } else if s.mode == .bolinho {
                Text("Gana quien mete la última").font(.caption.bold())
            } else if s.mode == .nineBall, let low = s.legalTargets.first {
                HStack(spacing: 4) { Text("Bola en juego").font(.caption2); MiniBall(number: low) }
            } else {
                Text("Frame \(s.frameNumber)").font(.caption.bold())
            }
        }
        .frame(width: 170)
    }

    private func sinucaText(_ s: GameState) -> String {
        guard let id = s.sinucaOnBall(), let b = s.ball(id) else { return "" }
        let name = b.isRed ? "roja" : (b.snookerColour?.name.lowercased() ?? "")
        switch s.sinucaState {
        case .mustOn: return "Obligada: \(name)"
        case .free: return "Tiro libre · bola de la vez: \(name)"
        case .start: return "Bola de la vez: \(name) · otras con castigo de 7"
        }
    }

    private func onText(_ s: GameState) -> String {
        let prefix = s.freeBall ? "Bola libre · " : ""
        switch s.snookerPhase {
        case .red: return prefix + "En juego: roja"
        case .colour: return prefix + "En juego: color"
        case .clearance(let c): return prefix + "En juego: \(c.name.lowercased())"
        }
    }
}

struct MiniBall: View {
    var number: Int
    var body: some View {
        let c = Color(BallRendering.colour(for: .pool(number)))
        ZStack {
            Circle().fill(number > 8 ? Color.white : c)
            if number > 8 { Rectangle().fill(c).frame(height: 7).clipShape(Circle()) }
            Circle().fill(.white).frame(width: 7, height: 7)
            Text("\(number)").font(.system(size: 5, weight: .bold)).foregroundStyle(.black)
        }
        .frame(width: 14, height: 14)
        .clipShape(Circle())
    }
}

// MARK: - Potencia (arrastrar hacia abajo y soltar)

struct PowerBarView: View {
    @ObservedObject var controller: GameController
    @State private var dragging = false

    var body: some View {
        GeometryReader { geo in
            let h = geo.size.height
            ZStack(alignment: .top) {
                RoundedRectangle(cornerRadius: 14).fill(.black.opacity(0.45))
                RoundedRectangle(cornerRadius: 14)
                    .fill(LinearGradient(colors: [.green, .yellow, .orange, .red], startPoint: .top, endPoint: .bottom))
                    .frame(height: max(0, h * controller.power))
                    .opacity(0.85)
                // Taco dibujado que baja con la potencia
                Capsule()
                    .fill(LinearGradient(colors: [Color(red: 0.95, green: 0.85, blue: 0.6), Color(red: 0.3, green: 0.15, blue: 0.05)],
                                         startPoint: .top, endPoint: .bottom))
                    .frame(width: 12, height: h * 0.85)
                    .offset(y: h * controller.power * 0.6 + 8)
                Text("\(Int(controller.power * 100))%")
                    .font(.caption2.monospacedDigit().bold())
                    .padding(.top, h - 22)
            }
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { v in
                        guard controller.phase == .aiming, controller.isHumanTurn else { return }
                        dragging = true
                        let p = max(0, min(1, (v.location.y - v.startLocation.y) / (h * 0.9)))
                        if abs(p - controller.power) > 0.004 {
                            controller.power = p
                            controller.powerChanged()
                        }
                    }
                    .onEnded { _ in
                        dragging = false
                        controller.releasePower()
                    }
            )
            .opacity(controller.phase == .aiming && controller.isHumanTurn ? 1 : 0.4)
        }
    }
}

// MARK: - Ajuste fino

struct FineAimWheel: View {
    @ObservedObject var controller: GameController
    @State private var last: CGFloat = 0

    var body: some View {
        GeometryReader { geo in
            ZStack {
                RoundedRectangle(cornerRadius: 12).fill(.black.opacity(0.45))
                VStack(spacing: 6) {
                    ForEach(0..<14, id: \.self) { i in
                        Capsule().fill(.white.opacity(0.35)).frame(width: 26, height: 2)
                    }
                }
                .offset(y: CGFloat((controller.aimAngle * 900).truncatingRemainder(dividingBy: 8)))
                .clipped()
            }
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { v in
                        let dy = v.translation.height - last
                        last = v.translation.height
                        controller.fineAim(by: Double(-dy) * 0.0006)
                    }
                    .onEnded { _ in last = 0 }
            )
            .frame(height: geo.size.height)
        }
    }
}

// MARK: - Efecto

struct SpinButton: View {
    var side: Double
    var vertical: Double
    var action: () -> Void
    var body: some View {
        Button(action: action) {
            ZStack {
                Circle().fill(.white)
                Circle().fill(.red).frame(width: 9, height: 9)
                    .offset(x: side * 16, y: -vertical * 16)
            }
            .frame(width: 46, height: 46)
            .shadow(radius: 3)
        }
    }
}

struct SpinPicker: View {
    @Binding var side: Double
    @Binding var vertical: Double
    @Binding var elevation: Double
    var onClose: () -> Void

    var body: some View {
        // Panel acoplado abajo a la derecha: la mesa queda visible y la guía se actualiza en directo.
        VStack {
            Spacer()
            HStack {
                Spacer()
            HStack(spacing: 16) {
                GeometryReader { geo in
                    let r = min(geo.size.width, geo.size.height) / 2
                    ZStack {
                        Circle().fill(RadialGradient(colors: [.white, Color(white: 0.8)], center: .init(x: 0.35, y: 0.3), startRadius: 2, endRadius: r * 1.3))
                        Circle().stroke(.gray.opacity(0.4), lineWidth: 1).frame(width: r, height: r)
                        Path { p in
                            p.move(to: CGPoint(x: r, y: 0)); p.addLine(to: CGPoint(x: r, y: 2 * r))
                            p.move(to: CGPoint(x: 0, y: r)); p.addLine(to: CGPoint(x: 2 * r, y: r))
                        }
                        .stroke(.gray.opacity(0.3), lineWidth: 1)
                        Circle().fill(.red).frame(width: 18, height: 18)
                            .position(x: r + side * r * 0.9, y: r - vertical * r * 0.9)
                    }
                    .frame(width: 2 * r, height: 2 * r)
                    .contentShape(Circle())
                    .gesture(DragGesture(minimumDistance: 0).onChanged { v in
                        var x = (v.location.x - r) / (r * 0.9)
                        var y = -(v.location.y - r) / (r * 0.9)
                        let l = (x * x + y * y).squareRoot()
                        if l > 1 { x /= l; y /= l }
                        side = Double(x)
                        vertical = Double(y)
                    })
                }
                .frame(width: 150, height: 150)

                VStack(alignment: .leading, spacing: 8) {
                    Text("Efecto").font(.headline)
                    Text(describe()).font(.caption).foregroundStyle(.secondary).frame(width: 170, alignment: .leading)
                    Text("Elevación del taco: \(Int(elevation))º").font(.caption)
                    Slider(value: $elevation, in: 0...35, step: 1).frame(width: 170)
                    HStack {
                        Button("Centrar") { side = 0; vertical = 0; elevation = 0 }
                        Spacer()
                        Button("Listo", action: onClose).buttonStyle(.borderedProminent)
                    }
                    .frame(width: 170)
                }
            }
            .padding(14)
            .background(RoundedRectangle(cornerRadius: 18).fill(Color(white: 0.08).opacity(0.9)))
            .padding(.trailing, 64)
            .padding(.bottom, 10)
            }
        }
    }

    private func describe() -> String {
        var parts: [String] = []
        if vertical > 0.15 { parts.append("arriba (la blanca sigue)") }
        if vertical < -0.15 { parts.append("abajo (la blanca vuelve)") }
        if side > 0.15 { parts.append("derecha") }
        if side < -0.15 { parts.append("izquierda") }
        if elevation > 12 { parts.append("massé: la blanca curva") }
        return parts.isEmpty ? "Golpe al centro" : parts.joined(separator: ", ").capitalized
    }
}

// MARK: - Mensajes y diálogos

struct ToastStack: View {
    var toasts: [String]
    var body: some View {
        VStack(spacing: 6) {
            ForEach(Array(toasts.suffix(3).enumerated()), id: \.offset) { _, t in
                Text(t)
                    .font(.footnote.bold())
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 14).padding(.vertical, 8)
                    .background(Capsule().fill(.black.opacity(0.7)))
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
            Spacer()
        }
        .padding(.top, 56)
        .animation(.easeOut(duration: 0.2), value: toasts)
        .allowsHitTesting(false)
    }
}

struct DecisionOverlay: View {
    var freeBall: Bool
    var foulText: String?
    var onChoose: (Bool, Bool) -> Void

    var body: some View {
        ZStack {
            Color.black.opacity(0.45).ignoresSafeArea()
            VStack(spacing: 14) {
                Text("Falta del rival").font(.title3.bold())
                if let foulText { Text(foulText).font(.footnote).foregroundStyle(.secondary) }
                if freeBall {
                    Text("Estás tapado: puedes jugar bola libre.").font(.footnote)
                }
                HStack(spacing: 12) {
                    if freeBall {
                        Button("Bola libre") { onChoose(true, true) }.buttonStyle(.borderedProminent).tint(.orange)
                    }
                    Button("Jugar") { onChoose(true, false) }.buttonStyle(.borderedProminent)
                    Button("Que repita") { onChoose(false, false) }.buttonStyle(.bordered)
                }
            }
            .padding(22)
            .background(RoundedRectangle(cornerRadius: 18).fill(Color(white: 0.12)))
        }
    }
}

struct FrameOverOverlay: View {
    @ObservedObject var controller: GameController
    var onExit: () -> Void

    var body: some View {
        let s = controller.state
        ZStack {
            Color.black.opacity(0.55).ignoresSafeArea()
            VStack(spacing: 12) {
                Text(s.winner.map { "\(s.players[$0].name) gana" } ?? "Fin del frame")
                    .font(.largeTitle.bold())
                if s.mode.isScored {
                    Text("\(s.players[0].score) – \(s.players[1].score)").font(.title2.monospacedDigit())
                    Text("Mejor tacada: \(s.players[0].name) \(s.players[0].highestBreak) · \(s.players[1].name) \(s.players[1].highestBreak)")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                if let m = controller.matchScore {
                    Text(m.done ? "Resultado final: \(m.me) – \(m.them)" : "Marcador: \(m.me) – \(m.them) · al mejor de \(m.race * 2 - 1)")
                        .font(.headline)
                    if m.done {
                        Text(m.won ? "¡Partido ganado!" : "Partido perdido").font(.title3.bold())
                            .foregroundStyle(m.won ? Theme.accent : Theme.muted)
                        Button("Continuar", action: onExit).buttonStyle(PrimaryButton(big: true))
                    } else {
                        HStack(spacing: 14) {
                            Button("Siguiente partida") { controller.nextFrame() }.buttonStyle(PrimaryButton())
                            Button("Pausa", action: onExit).buttonStyle(SecondaryButton())
                        }
                    }
                } else {
                    Text("Frames: \(s.players[0].framesWon) – \(s.players[1].framesWon)").font(.headline)
                    HStack(spacing: 14) {
                        Button("Otra partida") { controller.nextFrame() }.buttonStyle(PrimaryButton())
                        Button("Menú", action: onExit).buttonStyle(SecondaryButton())
                    }
                }
            }
            .padding(26)
            .glass()
        }
    }
}
