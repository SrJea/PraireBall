import SwiftUI
import SpriteKit

enum GamePhase: Equatable {
    case aiming
    case animating
    case cpuThinking
    case decision
    case frameOver
}

struct Opponent: Equatable {
    var name: String
    var profile: AIProfile
    var nickname: String?
    var country: String?
}

/// Partido de carrera o torneo: marcador al mejor de N y atributos del jugador.
struct MatchContext {
    var event: String
    var round: String
    var race: Int
    var me: Int
    var them: Int
    var mods: PlayerMods?
}

/// Coordina reglas, física, IA, escena y la interfaz SwiftUI.
final class GameController: ObservableObject {
    @Published private(set) var state: GameState
    @Published var aimAngle: Double = 0 { didSet { aimChanged() } }
    @Published var power: Double = 0 { didSet { scene.setPull(power) } }
    @Published var spinSide: Double = 0 { didSet { aimChanged() } }
    @Published var spinVertical: Double = 0 { didSet { aimChanged() } }
    @Published var elevation: Double = 0 { didSet { aimChanged() } }
    @Published var phase: GamePhase = .aiming
    @Published var calledPocket: PocketID? = nil { didSet { scene.setCalledPocket(calledPocket) } }
    @Published var toasts: [String] = []
    @Published var lastReport: ShotReport? = nil
    /// Fracción de tiempo restante del reloj de tiro (nil = sin reloj).
    @Published private(set) var clockFraction: Double? = nil
    @Published private(set) var clockSeconds: Int = 0
    /// La interfaz lo activa mientras hay hojas abiertas (efecto, ajustes).
    var clockPaused = false

    let settings: AppSettings
    let opponent: Opponent?
    let scene: TableScene
    /// Partido de carrera o torneo (nil en partida rápida).
    let match: MatchContext?
    /// Anota el frame en la carrera; devuelve el marcador del partido.
    var onFrameEnd: ((_ won: Bool, _ highestBreak: Int) -> MatchScore?)?
    @Published private(set) var matchScore: MatchScore?
    private var frameRecorded = false

    /// Cálculo de guía en curso y el último pedido mientras tanto (se descartan los intermedios).
    private var guideBusy = false
    /// La guía en pantalla ya viene de la simulación: no la sustituimos por la geométrica mientras llega la nueva.
    private var showingSimulatedGuide = false
    private var guidePending: (() -> Void)?
    private var lastPower: Double = 0.5
    private var clockTimer: Timer?
    private var clockLimit: Double = 0
    private var clockUsed: Double = 0
    private var lastTickSecond = -1
    private var potStreak = 0
    private var snookerPhaseKey = ""
    private var rng = SeededRNG(seed: UInt64(Date().timeIntervalSince1970))

    var isHumanTurn: Bool { !state.players[state.current].isCPU }
    var canPlaceCue: Bool { phase == .aiming && isHumanTurn && state.ballInHand != .none }

    init(mode: GameMode, settings: AppSettings, opponent: Opponent?, secondPlayerName: String = "Jugador 2",
         match: MatchContext? = nil, playerName: String? = nil) {
        self.settings = settings
        self.opponent = opponent
        self.match = match
        var p0 = PlayerState(name: playerName ?? settings.playerName, isCPU: false)
        var p1 = PlayerState(name: opponent?.name ?? secondPlayerName, isCPU: opponent != nil)
        if let match { p0.framesWon = match.me; p1.framesWon = match.them }
        self.state = GameState(mode: mode, players: [p0, p1])
        self.scene = TableScene(size: CGSize(width: 844, height: 390))
        scene.scaleMode = .resizeFill
        scene.controller = self
        SoundEngine.shared.enabled = settings.sound
        Haptics.enabled = settings.haptics
        scene.configure(state: state, skin: SkinCatalog.shared.skin(settings.skinID))
        beginTurn()
    }

    // MARK: - Turnos

    func beginTurn() {
        stopClock()
        showingSimulatedGuide = false
        scene.setHighlights([])
        announceSnookerPhase()
        calledPocket = nil
        power = 0
        if state.frameOver {
            if !frameRecorded {
                frameRecorded = true
                let score = onFrameEnd?(state.winner == 0, state.players[0].highestBreak)
                if match != nil { matchScore = score }
            }
            phase = .frameOver
            scene.showCue(false)
            return
        }
        if state.ballInHand != .none {
            let i = state.cueIndex
            if !state.isValidCuePlacement(state.balls[i].pos) {
                var s = state
                s.balls[i].pos = s.findFreeSpot(near: defaultCueSpot())
                state = s
            }
        }
        scene.sync(state: state)
        scene.setBallInHandZone(isHumanTurn ? state.ballInHand : .none)
        scene.setPocketCalling(state.requiresCalledPocket && isHumanTurn)
        aimAtBestTarget()

        if !isHumanTurn {
            cpuTurn()
            return
        }
        if state.pendingDecision != .none {
            phase = .decision
            scene.showCue(false)
            return
        }
        phase = .aiming
        scene.showCue(true)
        aimChanged()
        startClock()
        scene.setHighlights(snookerHighlights())
    }

    // MARK: - Snooker: qué bola toca

    private func announceSnookerPhase() {
        guard state.mode.isSnooker else { snookerPhaseKey = ""; return }
        let key: String
        switch state.snookerPhase {
        case .red: key = "red"
        case .colour: key = "colour"
        case .clearance(let c): key = "c\(c.value)"
        }
        guard key != snookerPhaseKey else { return }
        let prev = snookerPhaseKey
        snookerPhaseKey = key
        if case .clearance(let c) = state.snookerPhase {
            if prev.hasPrefix("c") { toast("Ahora la \(c.name) (\(c.value))") }
            else { toast("Fase de colores: en orden de amarilla a negra. Ahora la \(c.name) (\(c.value))") }
        }
    }

    private func snookerHighlights() -> Set<Int> {
        guard state.mode.isSnooker, isHumanTurn else { return [] }
        if case .red = state.snookerPhase, !state.freeBall { return [] }
        return Set(state.legalTargets)
    }

    // MARK: - Reloj de tiro

    private func startClock() {
        stopClock()
        guard settings.shotClock > 0 else { return }
        let base = max(8, settings.shotClock + (match?.mods?.clockBonus ?? 0))
        clockLimit = Double(base) + (state.ballInHand != .none ? 10 : 0)
        clockUsed = 0
        lastTickSecond = -1
        clockFraction = 1
        clockSeconds = Int(clockLimit)
        scene.setClock(1)
        let t = Timer(timeInterval: 0.1, repeats: true) { [weak self] _ in self?.tickClock(0.1) }
        RunLoop.main.add(t, forMode: .common)
        clockTimer = t
    }

    private func stopClock() {
        clockTimer?.invalidate()
        clockTimer = nil
        clockFraction = nil
        scene.setClock(nil)
    }

    private func tickClock(_ dt: Double) {
        guard phase == .aiming, isHumanTurn, !clockPaused else { return }
        clockUsed += dt
        let left = max(0, clockLimit - clockUsed)
        let sec = Int(left.rounded(.up))
        clockFraction = left / clockLimit
        clockSeconds = sec
        scene.setClock(left / clockLimit)
        if left <= 5 && sec != lastTickSecond && sec > 0 {
            SoundEngine.shared.play(.tick, volume: sec <= 1 ? 0.9 : 0.6)
            Haptics.selection()
        }
        lastTickSecond = sec
        if left <= 0 { timeOut() }
    }

    private func timeOut() {
        stopClock()
        power = 0
        SoundEngine.shared.play(.buzzer, volume: 0.8)
        Haptics.impact(.heavy)
        var s = state
        let rep = s.applyTimeFoul()
        state = s
        lastReport = rep
        for m in rep.messages { toast(m) }
        potStreak = 0
        beginTurn()
    }

    private func defaultCueSpot() -> Vec2 {
        let m = state.markings
        switch state.ballInHand {
        case .inD: return m.brownSpot - Vec2(m.dRadius * 0.5, 0)
        case .behindHeadString: return Vec2(m.headStringX - 0.15, 0)
        default: return state.cueBall.pos
        }
    }

    private func aimAtBestTarget() {
        if let c = AIPlayer.potCandidates(state: state).first {
            aimAngle = c.angle
        } else if let id = state.legalTargets.first, let b = state.ball(id) {
            aimAngle = (b.pos - state.cueBall.pos).angle
        }
    }

    func resolveDecision(playOn: Bool, freeBall: Bool) {
        var s = state
        s.resolveSnookerFoulDecision(playOn: playOn, takeFreeBall: freeBall)
        state = s
        if s.freeBall { toast("Bola libre: el primer color que toques cuenta como bola en juego") }
        beginTurn()
    }

    // MARK: - Interacción desde la escena

    func aim(toward p: Vec2) {
        guard phase == .aiming, isHumanTurn else { return }
        let d = p - state.cueBall.pos
        guard d.length > state.R * 0.5 else { return }
        aimAngle = d.angle
    }

    func fineAim(by delta: Double) {
        guard phase == .aiming, isHumanTurn else { return }
        aimAngle += delta
    }

    func moveCue(to p: Vec2) {
        guard canPlaceCue else { return }
        if state.isValidCuePlacement(p) {
            var s = state
            s.balls[s.cueIndex].pos = p
            state = s
            scene.sync(state: state)
            scene.setPlacementValid(true)
            aimChanged()
        } else {
            scene.setPlacementValid(false)
        }
    }

    /// Pirámide rusa: doble toque en una bola para tirar con ella.
    func selectStriker(_ id: Int) {
        guard phase == .aiming, isHumanTurn, state.ballInHand == .none, state.selectStriker(id) else { return }
        scene.sync(state: state)
        let cue = state.cueBall.pos
        if let t = state.objectBallsOnTable.min(by: { $0.pos.distance(to: cue) < $1.pos.distance(to: cue) }) {
            aimAngle = (t.pos - cue).angle
        }
    }

    func callPocket(_ id: PocketID) {
        guard state.requiresCalledPocket else { return }
        // Una vez cantada, la tronera no se puede cambiar.
        if let c = calledPocket {
            if c != id { toast("Ya has cantado \(c.displayName)") }
            return
        }
        calledPocket = id
        toast("Cantada: \(id.displayName). Ya no se puede cambiar")
        Haptics.selection()
    }

    // MARK: - Tiro

    func releasePower() {
        let p = power
        guard phase == .aiming, isHumanTurn else { return }
        guard p > 0.02 else { power = 0; return }
        if state.requiresCalledPocket && calledPocket == nil {
            toast("Toca una tronera para cantar la 8")
            power = 0
            return
        }
        var shot = Shot(angle: aimAngle, power: p, side: spinSide, vertical: spinVertical, elevation: elevation)
        if let m = match?.mods {
            // Atributos de la carrera: potencia máxima, margen de efecto y temblor al apuntar.
            shot.power *= m.powerMax
            let r = (shot.side * shot.side + shot.vertical * shot.vertical).squareRoot()
            if r > m.spinMax { shot.side *= m.spinMax / r; shot.vertical *= m.spinMax / r }
            let u1 = max(1e-9, Double.random(in: 0..<1)), u2 = Double.random(in: 0..<1)
            let g = (-2 * log(u1)).squareRoot() * cos(2 * .pi * u2)
            shot.angle += g * m.aimSigma * (0.6 + 0.8 * p)
        }
        perform(shot, called: calledPocket)
    }

    private func perform(_ shot: Shot, called: PocketID?) {
        stopClock()
        scene.setHighlights([])
        phase = .animating
        lastPower = shot.power
        scene.clearGuide()
        scene.setBallInHandZone(.none)
        scene.setPocketCalling(false)
        let st = state
        let options = settings.physicsOptions
        scene.animateStrike(power: shot.power) { [weak self] in
            guard let self else { return }
            SoundEngine.shared.play(.cue, volume: 0.3 + shot.power * 0.7)
            Haptics.impact(.medium, intensity: 0.4 + shot.power * 0.6)
            self.scene.showCue(false)
            DispatchQueue.global(qos: .userInitiated).async {
                let sim = Simulator(table: st.table, physics: st.mode.physics, cue: st.mode.cue, options: options)
                let result = sim.simulate(balls: st.balls, shot: shot, cueIndex: st.cueIndex)
                DispatchQueue.main.async {
                    self.scene.play(result) { [weak self] in
                        self?.finish(result, called: called)
                    }
                }
            }
        }
    }

    private func finish(_ result: SimulationResult, called: PocketID?) {
        var s = state
        let shooter = s.current
        let prevBreak = s.currentBreak
        let rep = s.apply(result, calledPocket: called)
        state = s
        lastReport = rep
        for m in rep.messages { toast(m) }
        commentary(rep, result: result, shooter: shooter, prevBreak: prevBreak)
        if rep.foul { Haptics.impact(.heavy) }
        spinSide = 0
        spinVertical = 0
        elevation = 0
        beginTurn()
    }

    deinit { clockTimer?.invalidate() }

    func nextFrame() {
        var s = state
        s.nextFrame()
        state = s
        frameRecorded = false
        scene.configure(state: state, skin: SkinCatalog.shared.skin(settings.skinID))
        beginTurn()
    }

    func applySkin() {
        scene.configure(state: state, skin: SkinCatalog.shared.skin(settings.skinID))
        scene.sync(state: state)
        aimChanged()
    }

    // MARK: - CPU

    private func cpuTurn() {
        phase = .cpuThinking
        scene.showCue(true)
        let st = state
        let profile = opponent?.profile ?? AIProfile(difficulty: .medium)
        let ai = AIPlayer(profile: profile, options: settings.physicsOptions)
        let seed = rng.next()
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            var localRng = SeededRNG(seed: seed)
            let decision = ai.decide(state: st, rng: &localRng)
            DispatchQueue.main.async {
                self?.executeCPU(decision, speed: profile.speed)
            }
        }
    }

    private func executeCPU(_ d: AIDecision, speed: Double) {
        var s = state
        if case .snookerFoul = s.pendingDecision {
            s.resolveSnookerFoulDecision(playOn: d.playOnAfterFoul, takeFreeBall: d.takeFreeBall)
            if s.freeBall { toast("\(s.players[s.current].name) juega bola libre") }
        }
        if let id = d.striker { s.selectStriker(id) }
        if let p = d.cuePlacement, s.ballInHand != .none, s.isValidCuePlacement(p) {
            s.balls[s.cueIndex].pos = p
        }
        state = s
        scene.sync(state: state)
        let pace = 1 / max(0.4, speed)
        // Animación de apuntado
        let start = aimAngle
        var delta = d.shot.angle - start
        while delta > .pi { delta -= 2 * .pi }
        while delta < -.pi { delta += 2 * .pi }
        let steps = 30
        for k in 1...steps {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.02 * Double(k) * pace) { [weak self] in
                guard let self, self.phase == .cpuThinking else { return }
                let t = Double(k) / Double(steps)
                let e = t * t * (3 - 2 * t)
                self.aimAngle = start + delta * e
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + (0.02 * Double(steps) + 0.5) * pace) { [weak self] in
            guard let self, self.phase == .cpuThinking else { return }
            self.spinSide = d.shot.side
            self.spinVertical = d.shot.vertical
            self.aimAngle = d.shot.angle
            self.perform(d.shot, called: d.calledPocket)
        }
    }

    // MARK: - Guías

    private func aimChanged() {
        scene.setAim(aimAngle)
        guard phase == .aiming || phase == .cpuThinking else { return }
        let showGuide = phase == .aiming
        guard showGuide else { scene.clearGuide(); return }

        switch guideMode {
        case .off:
            scene.clearGuide()
            scene.drawPhysicsPaths(cue: [], object: [])
            guidePending = nil
        case .basic, .extended:
            let basic = guideMode == .basic
            let g = basic
                ? AimGuide.geometric(state: state, angle: aimAngle, cueBounces: 0, objectBounces: 0)
                : AimGuide.geometric(state: state, angle: aimAngle, cueBounces: cueBounces,
                                     objectBounces: objectBounces, deflectBounces: cueBounces)
            let wantsSim = g.ghost != nil && (abs(spinSide) > 0.02 || abs(spinVertical) > 0.02 || elevation > 0.5 || power > 0.02)
            if !(wantsSim && showingSimulatedGuide) {
                scene.drawGuide(g, basic: basic, showGhost: settings.showGhostBall, legal: isLegal(g.targetID), short: basic)
                showingSimulatedGuide = false
            }
            scene.drawPhysicsPaths(cue: [], object: [])
            // La básica no simula: solo la primera trayectoria de la blanca y trazos cortos.
            if basic { guidePending = nil } else { scheduleSpinDeflection(g, basic: basic) }
        case .physics:
            let g = AimGuide.geometric(state: state, angle: aimAngle, cueBounces: 0, objectBounces: 0)
            scene.drawGuide(g, basic: true, showGhost: settings.showGhostBall, legal: isLegal(g.targetID))
            schedulePhysicsGuide()
        }
    }

    private func isLegal(_ id: Int?) -> Bool {
        guard let id else { return true }
        return state.legalTargets.contains(id)
    }


    /// Ejecuta `job` en segundo plano. Si ya hay uno en marcha, guarda solo el más reciente y lo lanza
    /// al terminar: la guía se actualiza de forma continua mientras se arrastra, sin esperas.
    private func runGuideJob(_ job: @escaping () -> Void) {
        if guideBusy { guidePending = job; return }
        guideBusy = true
        DispatchQueue.global(qos: .userInteractive).async { [weak self] in
            job()
            DispatchQueue.main.async {
                guard let self else { return }
                self.guideBusy = false
                if let next = self.guidePending {
                    self.guidePending = nil
                    self.runGuideJob(next)
                }
            }
        }
    }

    /// Con efecto o potencia elegida, la blanca no sigue la regla de los 90º: se simula el golpe
    /// y se sustituye la línea de desvío por la trayectoria real tras el choque.
    private func scheduleSpinDeflection(_ g: AimGuide.Guide, basic: Bool) {
        let spun = abs(spinSide) > 0.02 || abs(spinVertical) > 0.02 || elevation > 0.5
        guard g.ghost != nil, spun || power > 0.02 else { guidePending = nil; return }
        let st = state
        let shot = Shot(angle: aimAngle, power: power > 0.02 ? power : 0.5,
                        side: spinSide, vertical: spinVertical, elevation: elevation)
        let options = settings.physicsOptions
        let bounces = basic ? 0 : cueBounces
        let showGhost = settings.showGhostBall
        let legal = isLegal(g.targetID)
        let curved = !basic && (abs(spinSide) > 0.02 || elevation > 0.5)
        let objBounces = objectBounces
        runGuideJob { [weak self] in
            let paths = AimGuide.physical(state: st, shot: shot, options: options)
            var g2 = g
            var full = false
            if curved, let oid = paths.objectID, let obj = st.ball(oid),
               let idx = paths.cue.firstIndex(where: { $0.distance(to: obj.pos) <= 2 * st.R * 1.03 }), idx > 0 {
                // Efecto lateral o massé: la blanca curva antes del choque; toda la guía sale de la simulación.
                let contact = paths.cue[idx]
                let pre = AimGuide.postContactPath(cuePath: Array(paths.cue[0...idx]), ghost: nil, bounces: 99, maxLength: 99)
                g2.cueRay = AimGuide.Ray(points: pre, end: .ball(id: oid, ghost: contact))
                g2.ghost = contact
                g2.targetID = oid
                g2.objectRay = AimGuide.Ray(points: AimGuide.postContactPath(cuePath: paths.object, ghost: nil, bounces: objBounces, maxLength: 3.5), end: .open)
                g2.cueDeflection = AimGuide.postContactPath(cuePath: Array(paths.cue[idx...]), ghost: nil, bounces: bounces, maxLength: 2.6)
                full = true
            } else {
                g2.cueDeflection = AimGuide.postContactPath(cuePath: paths.cue, ghost: g.ghost, bounces: bounces,
                                                            maxLength: basic ? 0.35 : 2.6)
            }
            DispatchQueue.main.async {
                guard let self, self.phase == .aiming, g2.cueDeflection.count > 1 else { return }
                self.scene.drawGuide(g2, basic: basic, showGhost: showGhost, legal: full ? self.isLegal(g2.targetID) : legal,
                                     simulatedDeflection: true, fullySimulated: full)
                self.showingSimulatedGuide = true
            }
        }
    }

    private func schedulePhysicsGuide() {
        let st = state
        let shot = Shot(angle: aimAngle, power: power > 0.02 ? power : lastPower,
                        side: spinSide, vertical: spinVertical, elevation: elevation)
        let options = settings.physicsOptions
        runGuideJob { [weak self] in
            let paths = AimGuide.physical(state: st, shot: shot, options: options)
            DispatchQueue.main.async {
                guard let self, self.phase == .aiming else { return }
                self.scene.drawPhysicsPaths(cue: paths.cue, object: paths.object)
            }
        }
    }

    func powerChanged() {
        if guideMode == .physics { schedulePhysicsGuide() } else { aimChanged() }
    }

    /// Guía efectiva: en la carrera, la Visión del jugador limita la ayuda.
    private var guideMode: GuideMode {
        guard let cap = match?.mods.flatMap({ GuideMode(rawValue: $0.guideCap) }) else { return settings.guideMode }
        let rank: [GuideMode: Int] = [.off: -1, .basic: 0, .extended: 1, .physics: 2]
        return rank[settings.guideMode]! <= rank[cap]! ? settings.guideMode : cap
    }
    private var cueBounces: Int { min(settings.cueBounces, match?.mods?.bounceCap ?? 99) }
    private var objectBounces: Int { min(settings.objectBounces, match?.mods?.bounceCap ?? 99) }

    // MARK: - Ambiente

    private func commentary(_ rep: ShotReport, result: SimulationResult, shooter: Int, prevBreak: Int) {
        if state.frameOver { SoundEngine.shared.play(.applauseBig, volume: 0.8); return }
        if rep.foul { potStreak = 0; return }
        let pots = result.pocketedIDs.filter { $0 != 0 }
        if pots.count == 2 { toast("¡Doblete!") } else if pots.count > 2 { toast("¡\(pots.count) bolas de una!") }
        if pots.isEmpty { potStreak = 0 } else {
            potStreak += pots.count
            if potStreak >= 3 && Double.random(in: 0..<1) < 0.35 {
                toast(["¡Bien metida!", "¡Limpia!", "¡Qué precisión!", "¡Al fondo!", "¡Perfecta!"].randomElement()!)
            }
        }
        guard state.mode.isSnooker else { return }
        let br = state.currentBreak
        func crossed(_ n: Int) -> Bool { prevBreak < n && br >= n }
        if crossed(100) {
            toast("¡Tacada centenaria de \(state.players[shooter].name)!")
            SoundEngine.shared.play(.applauseBig, volume: 0.9)
        } else if crossed(50) {
            toast("¡Tacada de \(br)!")
            SoundEngine.shared.play(.applause, volume: 0.8)
        } else if crossed(30) {
            SoundEngine.shared.play(.applause, volume: 0.5)
        }
        if pots.isEmpty && state.current != shooter && state.isSnookered() {
            toast("¡Snooker!")
            SoundEngine.shared.play(.applause, volume: 0.6)
        }
    }

    // MARK: - Mensajes

    func toast(_ text: String) {
        toasts.append(text)
        DispatchQueue.main.asyncAfter(deadline: .now() + 3.2) { [weak self] in
            guard let self, !self.toasts.isEmpty else { return }
            self.toasts.removeFirst()
        }
    }
}
