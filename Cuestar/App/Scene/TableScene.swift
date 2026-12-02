import SpriteKit
import UIKit

/// Vista cenital de la mesa. Todo el contenido vive en `world`, cuyas unidades son metros
/// (marco de la mesa), así las coordenadas de la física se usan directamente.
final class TableScene: SKScene {
    weak var controller: GameController?

    private let world = SKNode()
    private let tableLayer = SKNode()
    private let guideLayer = SKNode()
    private let ballLayer = SKNode()
    private let overlayLayer = SKNode()
    private let cueNode = SKNode()
    private let cueStick = SKNode()

    private var spec: TableSpec = .pool9ft
    private var geometry = TableGeometry(spec: .pool9ft)
    private var R: Double = BallPhysics.pool.R
    private var ballNodes: [Int: (ball: SKSpriteNode, shadow: SKShapeNode)] = [:]
    private var currentBalls: [Ball] = []
    private var cuePos: Vec2 = .zero
    private var aimAngle: Double = 0
    private var pull: Double = 0

    // Guías
    private let cueLine = SKShapeNode()
    private let ghostCircle = SKShapeNode()
    private let objLine = SKShapeNode()
    private let deflLine = SKShapeNode()
    private let physCue = SKShapeNode()
    private let physObj = SKShapeNode()
    private let bounceDots = SKShapeNode()

    // Superposiciones
    private let zoneNode = SKShapeNode()
    private let placementRing = SKShapeNode()
    private var pocketMarkers: [PocketID: SKShapeNode] = [:]
    private var pocketCalling = false

    // Reproducción
    private var playback: SimulationResult?
    private var playTime: Double = 0
    private var playSpeed: Double = 1
    private var nextEvent = 0
    private var lastUpdate: TimeInterval = 0
    private var playCompletion: (() -> Void)?
    private var fadedPocketed: Set<Int> = []

    private enum Drag { case none, aim, cue }
    private var drag: Drag = .none

    override init(size: CGSize) {
        super.init(size: size)
        backgroundColor = UIColor(red: 0.07, green: 0.08, blue: 0.1, alpha: 1)
        anchorPoint = CGPoint(x: 0.5, y: 0.5)
        addChild(world)
        for (i, layer) in [tableLayer, guideLayer, ballLayer, overlayLayer].enumerated() {
            layer.zPosition = CGFloat(i * 10)
            world.addChild(layer)
        }
        cueNode.zPosition = 35
        world.addChild(cueNode)
        cueNode.addChild(cueStick)
        for n in [cueLine, ghostCircle, objLine, deflLine, physCue, physObj, bounceDots] {
            n.lineCap = .round
            n.isAntialiased = true
            guideLayer.addChild(n)
        }
        zoneNode.zPosition = 1
        guideLayer.addChild(zoneNode)
        placementRing.zPosition = 2
        overlayLayer.addChild(placementRing)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) no soportado") }

    override func didChangeSize(_ oldSize: CGSize) {
        layoutWorld()
    }

    // MARK: - Construcción

    private var woodWidth: Double { spec.style == .snooker && spec.length > 3 ? 0.11 : 0.085 }

    private func layoutWorld() {
        guard size.width > 0, size.height > 0 else { return }
        let outerL = spec.length + 2 * (spec.cushionWidth + woodWidth)
        let outerW = spec.width + 2 * (spec.cushionWidth + woodWidth)
        let left: CGFloat = 92, right: CGFloat = 70, top: CGFloat = 50, bottom: CGFloat = 8
        let availW = size.width - left - right
        let availH = size.height - top - bottom
        let s = min(availW / CGFloat(outerL), availH / CGFloat(outerW))
        world.setScale(s)
        world.position = CGPoint(x: -size.width / 2 + left + availW / 2, y: -size.height / 2 + bottom + availH / 2)
    }

    func configure(state: GameState, skin: TableSkin) {
        spec = state.mode.tableSpec
        geometry = state.table
        R = state.R
        tableLayer.removeAllChildren()
        ballLayer.removeAllChildren()
        ballNodes.removeAll()
        pocketMarkers.values.forEach { $0.removeFromParent() }
        pocketMarkers.removeAll()
        buildTable(skin: skin, markings: state.markings)
        buildCue(snooker: state.mode.isSnooker)
        for b in state.balls { addBall(b) }
        sync(state: state)
        layoutWorld()
    }

    private func rect(_ cx: Double, _ cy: Double, _ w: Double, _ h: Double) -> CGRect {
        CGRect(x: cx - w / 2, y: cy - h / 2, width: w, height: h)
    }

    private func buildTable(skin: TableSkin, markings m: TableMarkings) {
        let L = spec.length, W = spec.width, cw = spec.cushionWidth, ww = woodWidth
        let rail = skin.railColor

        // Madera
        let wood = SKShapeNode(rect: rect(0, 0, L + 2 * (cw + ww), W + 2 * (cw + ww)), cornerRadius: CGFloat(ww * 0.6))
        wood.fillColor = rail
        wood.strokeColor = rail.withAlphaComponent(0.6)
        wood.lineWidth = 0.004
        wood.zPosition = 0
        tableLayer.addChild(wood)
        let bevel = SKShapeNode(rect: rect(0, 0, L + 2 * cw + 0.02, W + 2 * cw + 0.02), cornerRadius: 0.01)
        bevel.fillColor = .clear
        bevel.strokeColor = UIColor.black.withAlphaComponent(0.35)
        bevel.lineWidth = 0.012
        bevel.zPosition = 0.5
        tableLayer.addChild(bevel)

        // Paño (color o foto) bajo bandas y superficie
        let clothRect = rect(0, 0, L + 2 * cw, W + 2 * cw)
        if let img = skin.uiImage {
            let crop = SKCropNode()
            let mask = SKShapeNode(rect: clothRect)
            mask.fillColor = .white
            mask.strokeColor = .clear
            crop.maskNode = mask
            let tex = SKTexture(image: img)
            let sprite = SKSpriteNode(texture: tex)
            let aspect = img.size.width / img.size.height
            let targetAspect = clothRect.width / clothRect.height
            if aspect > targetAspect {
                sprite.size = CGSize(width: clothRect.height * aspect, height: clothRect.height)
            } else {
                sprite.size = CGSize(width: clothRect.width, height: clothRect.width / aspect)
            }
            crop.addChild(sprite)
            let overlay = SKShapeNode(rect: clothRect)
            overlay.fillColor = UIColor(red: 0.02, green: 0.12, blue: 0.06, alpha: CGFloat(skin.overlay ?? 0.2))
            overlay.strokeColor = .clear
            crop.addChild(overlay)
            crop.zPosition = 1
            tableLayer.addChild(crop)
        } else {
            let cloth = SKShapeNode(rect: clothRect)
            cloth.fillColor = skin.clothColor
            cloth.strokeColor = .clear
            cloth.zPosition = 1
            tableLayer.addChild(cloth)
        }

        // Bandas: franja más oscura alrededor de la superficie de juego
        let cushionColor = (skin.image == nil ? skin.clothColor : rail).darker(0.72)
        let ring = SKShapeNode()
        let path = CGMutablePath()
        path.addRect(clothRect)
        path.addRect(rect(0, 0, L, W))
        ring.path = path
        ring.fillColor = cushionColor.withAlphaComponent(skin.image == nil ? 1 : 0.92)
        ring.strokeColor = .clear
        ring.zPosition = 2
        tableLayer.addChild(ring)
        // Sombra interior de las bandas
        let lip = SKShapeNode(rect: rect(0, 0, L, W))
        lip.fillColor = .clear
        lip.strokeColor = UIColor.black.withAlphaComponent(0.25)
        lip.lineWidth = 0.006
        lip.zPosition = 2.5
        tableLayer.addChild(lip)

        // Troneras: agujero + garganta entre las mandíbulas
        let jawSegments = geometry.segments.filter { !$0.isRail }
        for pk in geometry.pockets {
            let mine = jawSegments.sorted { mid($0).distance(to: pk.center) < mid($1).distance(to: pk.center) }.prefix(2)
            if mine.count == 2 {
                let s1 = mine[mine.startIndex], s2 = mine[mine.startIndex + 1]
                let (n1, f1) = noseFar(s1), (n2, f2) = noseFar(s2)
                let throat = CGMutablePath()
                throat.move(to: n1.cg); throat.addLine(to: f1.cg); throat.addLine(to: f2.cg); throat.addLine(to: n2.cg)
                throat.closeSubpath()
                let tn = SKShapeNode(path: throat)
                tn.fillColor = UIColor(white: 0.03, alpha: 1)
                tn.strokeColor = .clear
                tn.zPosition = 3
                tableLayer.addChild(tn)
            }
            let hole = SKShapeNode(circleOfRadius: CGFloat(pk.radius))
            hole.position = pk.center.cg
            hole.fillColor = UIColor(white: 0.02, alpha: 1)
            hole.strokeColor = UIColor(white: 0.25, alpha: 0.6)
            hole.lineWidth = 0.004
            hole.zPosition = 3
            tableLayer.addChild(hole)

            let marker = SKShapeNode(circleOfRadius: CGFloat(max(0.045, R * 1.6)))
            marker.position = pk.mouth.cg
            marker.strokeColor = UIColor.white.withAlphaComponent(0.9)
            marker.lineWidth = 0.005
            marker.fillColor = .clear
            marker.isHidden = true
            marker.zPosition = 5
            overlayLayer.addChild(marker)
            pocketMarkers[pk.id] = marker
        }

        // Diamantes
        let diamondColor = UIColor(white: 0.95, alpha: 0.9)
        let off = cw + ww * 0.45
        func diamond(_ p: Vec2) {
            let d = SKShapeNode(circleOfRadius: 0.007)
            d.position = p.cg
            d.fillColor = diamondColor
            d.strokeColor = .clear
            d.zPosition = 1
            tableLayer.addChild(d)
        }
        for k in 1...7 where k != 4 {
            let x = -L / 2 + L / 8 * Double(k)
            diamond(Vec2(x, W / 2 + off)); diamond(Vec2(x, -W / 2 - off))
        }
        for k in 1...3 {
            let y = -W / 2 + W / 4 * Double(k)
            diamond(Vec2(L / 2 + off, y)); diamond(Vec2(-L / 2 - off, y))
        }

        // Marcas
        let markColor = UIColor.white.withAlphaComponent(skin.image == nil ? 0.55 : 0.75)
        if spec.style == .snooker {
            let baulk = SKShapeNode()
            let bp = CGMutablePath()
            bp.move(to: CGPoint(x: m.baulkLineX, y: -W / 2)); bp.addLine(to: CGPoint(x: m.baulkLineX, y: W / 2))
            baulk.path = bp
            baulk.strokeColor = markColor
            baulk.lineWidth = 0.003
            baulk.zPosition = 4
            tableLayer.addChild(baulk)
            let d = SKShapeNode()
            let dp = CGMutablePath()
            dp.addArc(center: m.brownSpot.cg, radius: CGFloat(m.dRadius), startAngle: .pi / 2, endAngle: 3 * .pi / 2, clockwise: false)
            d.path = dp
            d.strokeColor = markColor
            d.lineWidth = 0.003
            d.zPosition = 4
            tableLayer.addChild(d)
            for p in [m.yellowSpot, m.greenSpot, m.brownSpot, m.blueSpot, m.pinkSpot, m.blackSpot] { spot(p, markColor) }
        } else {
            spot(m.footSpot, markColor)
            spot(m.headSpot, markColor)
            let hs = SKShapeNode()
            let hp = CGMutablePath()
            hp.move(to: CGPoint(x: m.headStringX, y: -W / 2)); hp.addLine(to: CGPoint(x: m.headStringX, y: W / 2))
            hs.path = hp
            hs.strokeColor = markColor.withAlphaComponent(0.25)
            hs.lineWidth = 0.002
            hs.zPosition = 4
            tableLayer.addChild(hs)
        }
    }

    private func spot(_ p: Vec2, _ c: UIColor) {
        let s = SKShapeNode(circleOfRadius: 0.005)
        s.position = p.cg
        s.fillColor = c
        s.strokeColor = .clear
        s.zPosition = 4
        tableLayer.addChild(s)
    }

    private func mid(_ s: LineSegment) -> Vec2 { (s.a + s.b) / 2 }

    /// Extremo de la nariz (cerca de la mesa) y extremo exterior de un segmento de mandíbula.
    private func noseFar(_ s: LineSegment) -> (Vec2, Vec2) {
        func outside(_ p: Vec2) -> Double { max(abs(p.x) - geometry.halfLength, abs(p.y) - geometry.halfWidth) }
        return outside(s.a) < outside(s.b) ? (s.a, s.b) : (s.b, s.a)
    }

    private func buildCue(snooker: Bool) {
        cueStick.removeAllChildren()
        // El taco apunta hacia +x con la suela en x = 0.
        let parts: [(len: Double, r0: Double, r1: Double, color: UIColor)] = [
            (0.008, 0.0055, 0.0055, UIColor(red: 0.25, green: 0.45, blue: 0.85, alpha: 1)), // tiza/suela
            (0.022, 0.0062, 0.0062, UIColor(white: 0.95, alpha: 1)),                         // virola
            (0.85, 0.0065, 0.0105, snooker ? UIColor(red: 0.86, green: 0.72, blue: 0.5, alpha: 1)
                                            : UIColor(red: 0.9, green: 0.78, blue: 0.56, alpha: 1)),
            (0.55, 0.0105, 0.0145, UIColor(red: 0.22, green: 0.1, blue: 0.05, alpha: 1)),
            (0.03, 0.0145, 0.0148, UIColor(white: 0.08, alpha: 1)),
        ]
        var x = 0.0
        for p in parts {
            let path = CGMutablePath()
            path.move(to: CGPoint(x: -x, y: p.r0))
            path.addLine(to: CGPoint(x: -x - p.len, y: p.r1))
            path.addLine(to: CGPoint(x: -x - p.len, y: -p.r1))
            path.addLine(to: CGPoint(x: -x, y: -p.r0))
            path.closeSubpath()
            let n = SKShapeNode(path: path)
            n.fillColor = p.color
            n.strokeColor = UIColor.black.withAlphaComponent(0.3)
            n.lineWidth = 0.001
            cueStick.addChild(n)
            x += p.len
        }
        let shadow = SKShapeNode(rect: CGRect(x: -x, y: -0.009, width: x, height: 0.018), cornerRadius: 0.009)
        shadow.fillColor = UIColor.black.withAlphaComponent(0.25)
        shadow.strokeColor = .clear
        shadow.position = CGPoint(x: 0.012, y: -0.02)
        shadow.zPosition = -1
        cueStick.addChild(shadow)
    }

    private func addBall(_ b: Ball) {
        let sprite = SKSpriteNode(texture: BallRendering.texture(for: b.kind))
        sprite.size = CGSize(width: 2 * R, height: 2 * R)
        sprite.shader = BallRendering.shader
        BallRendering.apply(b.orientation, to: sprite)
        sprite.zPosition = 2
        let shadow = SKShapeNode(circleOfRadius: CGFloat(R * 1.02))
        shadow.fillColor = UIColor.black.withAlphaComponent(0.35)
        shadow.strokeColor = .clear
        shadow.zPosition = 1
        ballLayer.addChild(shadow)
        ballLayer.addChild(sprite)
        ballNodes[b.id] = (sprite, shadow)
    }

    // MARK: - Estado

    func sync(state: GameState) {
        currentBalls = state.balls
        fadedPocketed = []
        for b in state.balls {
            if ballNodes[b.id] == nil { addBall(b) }
            guard let n = ballNodes[b.id] else { continue }
            n.ball.removeAllActions()
            n.ball.alpha = 1
            n.ball.setScale(1)
            n.ball.isHidden = !b.isOnTable
            n.shadow.isHidden = !b.isOnTable
            place(n, at: b.pos)
            BallRendering.apply(b.orientation, to: n.ball)
            if b.id == 0 { cuePos = b.pos }
        }
        updateCueNode()
        if !placementRing.isHidden { placementRing.position = cuePos.cg }
    }

    private func place(_ n: (ball: SKSpriteNode, shadow: SKShapeNode), at p: Vec2) {
        n.ball.position = p.cg
        n.shadow.position = CGPoint(x: p.x + R * 0.18, y: p.y - R * 0.28)
    }

    func setAim(_ a: Double) {
        aimAngle = a
        updateCueNode()
    }

    func setPull(_ p: Double) {
        pull = p
        updateCueNode()
    }

    func showCue(_ show: Bool) {
        cueNode.isHidden = !show
        cueStick.removeAllActions()
        updateCueNode()
    }

    private func updateCueNode() {
        cueNode.position = cuePos.cg
        cueNode.zRotation = CGFloat(aimAngle)
        cueStick.position = CGPoint(x: -(R + 0.012 + pull * 0.28), y: 0)
    }

    func animateStrike(power: Double, completion: @escaping () -> Void) {
        let target = CGPoint(x: -R * 1.02, y: 0)
        let dur = 0.06 + 0.1 * (1 - power)
        let move = SKAction.move(to: target, duration: dur)
        move.timingMode = .easeIn
        cueStick.run(move) {
            completion()
        }
    }

    // MARK: - Guías

    func clearGuide() {
        for n in [cueLine, ghostCircle, objLine, deflLine, physCue, physObj, bounceDots] { n.path = nil }
        guideMarks = []
        physicsMarks = []
    }

    private var guideMarks: [Vec2] = []
    private var physicsMarks: [Vec2] = []

    /// Dibuja un punto en cada rebote (vértice intermedio de las trayectorias).
    private func updateBounceDots() {
        let marks = guideMarks + physicsMarks
        guard !marks.isEmpty else { bounceDots.path = nil; return }
        let p = CGMutablePath()
        let r = 0.012
        for m in marks { p.addEllipse(in: rect(m.x, m.y, 2 * r, 2 * r)) }
        bounceDots.path = p
        bounceDots.fillColor = UIColor(white: 1, alpha: 0.9)
        bounceDots.strokeColor = UIColor.black.withAlphaComponent(0.5)
        bounceDots.lineWidth = 0.002
        bounceDots.zPosition = 3
    }

    private static func corners(_ pts: [Vec2], minTurn: Double = 0.94) -> [Vec2] {
        guard pts.count > 2 else { return [] }
        var out: [Vec2] = []
        for i in 1..<(pts.count - 1) {
            let u = pts[i] - pts[i - 1], v = pts[i + 1] - pts[i]
            let lu = u.length, lv = v.length
            guard lu > 1e-6, lv > 1e-6 else { continue }
            if u.dot(v) / (lu * lv) < minTurn { out.append(pts[i]) }
        }
        return out
    }

    func drawGuide(_ g: AimGuide.Guide, basic: Bool, showGhost: Bool, legal: Bool) {
        let w: CGFloat = 0.0035
        let main = legal ? UIColor.white : UIColor(red: 1, green: 0.35, blue: 0.3, alpha: 1)

        let cp = CGMutablePath()
        if let first = g.cueRay.points.first {
            cp.move(to: first.cg)
            for p in g.cueRay.points.dropFirst() { cp.addLine(to: p.cg) }
        }
        cueLine.path = cp
        cueLine.strokeColor = main.withAlphaComponent(0.85)
        cueLine.lineWidth = w

        if let ghost = g.ghost, showGhost {
            ghostCircle.path = CGPath(ellipseIn: rect(ghost.x, ghost.y, 2 * R, 2 * R), transform: nil)
            ghostCircle.strokeColor = main.withAlphaComponent(0.9)
            ghostCircle.lineWidth = w
            ghostCircle.fillColor = main.withAlphaComponent(0.08)
        } else {
            ghostCircle.path = nil
        }

        if let ray = g.objectRay, legal {
            let op = CGMutablePath()
            var pts = ray.points
            if basic, pts.count >= 2 {
                let a = pts[0], b = pts[1]
                let len = min(a.distance(to: b), 0.12 + 0.35 * cos(g.cutAngle))
                pts = [a, a + (b - a).normalized * len]
            }
            if let f = pts.first {
                op.move(to: f.cg)
                for p in pts.dropFirst() { op.addLine(to: p.cg) }
            }
            objLine.path = op
            objLine.strokeColor = UIColor(red: 1, green: 0.85, blue: 0.3, alpha: 0.9)
            objLine.lineWidth = w
        } else {
            objLine.path = nil
        }

        if g.cueDeflection.count >= 2 {
            var pts = g.cueDeflection
            if basic { pts = [pts[0], pts[0] + (pts[1] - pts[0]) * 0.5] }
            let dp = CGMutablePath()
            dp.move(to: pts[0].cg)
            for q in pts.dropFirst() { dp.addLine(to: q.cg) }
            deflLine.path = dp.copy(dashingWithPhase: 0, lengths: [0.018, 0.012])
            deflLine.strokeColor = UIColor(white: 1, alpha: 0.6)
            deflLine.lineWidth = w * 0.85
        } else {
            deflLine.path = nil
        }

        guideMarks = []
        if !basic {
            guideMarks += g.cueRay.points.dropFirst().dropLast()
            if legal, let ray = g.objectRay { guideMarks += ray.points.dropFirst().dropLast() }
            if g.cueDeflection.count > 2 { guideMarks += g.cueDeflection.dropFirst().dropLast() }
        }
        updateBounceDots()
    }

    func drawPhysicsPaths(cue: [Vec2], object: [Vec2]) {
        func path(_ pts: [Vec2]) -> CGPath? {
            guard pts.count > 1 else { return nil }
            let p = CGMutablePath()
            p.move(to: pts[0].cg)
            for q in pts.dropFirst() { p.addLine(to: q.cg) }
            return p.copy(dashingWithPhase: 0, lengths: [0.02, 0.012])
        }
        physCue.path = path(cue)
        physCue.strokeColor = UIColor(red: 0.5, green: 0.9, blue: 1, alpha: 0.9)
        physCue.lineWidth = 0.003
        physObj.path = path(object)
        physObj.strokeColor = UIColor(red: 1, green: 0.8, blue: 0.3, alpha: 0.9)
        physObj.lineWidth = 0.003
        physicsMarks = Self.corners(cue) + Self.corners(object)
        updateBounceDots()
    }

    // MARK: - Bola en mano y troneras

    func setBallInHandZone(_ zone: BallInHandZone) {
        let L = spec.length, W = spec.width
        let m = TableMarkings(spec: spec)
        let path = CGMutablePath()
        switch zone {
        case .none:
            zoneNode.path = nil
            placementRing.isHidden = true
            return
        case .anywhere:
            path.addRect(rect(0, 0, L, W))
        case .behindHeadString:
            path.addRect(CGRect(x: -L / 2, y: -W / 2, width: m.headStringX + L / 2, height: W))
        case .inD:
            path.move(to: m.brownSpot.cg)
            path.addArc(center: m.brownSpot.cg, radius: CGFloat(m.dRadius), startAngle: .pi / 2, endAngle: 3 * .pi / 2, clockwise: false)
            path.closeSubpath()
        }
        zoneNode.path = path
        zoneNode.fillColor = UIColor.white.withAlphaComponent(zone == .anywhere ? 0.0 : 0.08)
        zoneNode.strokeColor = UIColor.white.withAlphaComponent(0.5)
        zoneNode.lineWidth = 0.003
        placementRing.path = CGPath(ellipseIn: rect(0, 0, 3 * R, 3 * R), transform: nil)
        placementRing.lineWidth = 0.004
        placementRing.isHidden = false
        placementRing.position = cuePos.cg
        setPlacementValid(true)
    }

    func setPlacementValid(_ valid: Bool) {
        placementRing.strokeColor = valid ? UIColor(red: 0.4, green: 1, blue: 0.5, alpha: 0.9) : UIColor(red: 1, green: 0.3, blue: 0.3, alpha: 0.9)
        placementRing.fillColor = .clear
    }

    func setPocketCalling(_ on: Bool) {
        pocketCalling = on
        for (_, m) in pocketMarkers {
            m.isHidden = !on
            m.removeAllActions()
            if on {
                m.run(.repeatForever(.sequence([.fadeAlpha(to: 0.35, duration: 0.6), .fadeAlpha(to: 1, duration: 0.6)])))
            }
        }
        if !on { setCalledPocket(nil) }
    }

    func setCalledPocket(_ id: PocketID?) {
        for (pid, m) in pocketMarkers {
            m.fillColor = pid == id ? UIColor(red: 1, green: 0.8, blue: 0.2, alpha: 0.6) : .clear
        }
    }

    // MARK: - Reproducción

    func play(_ result: SimulationResult, completion: @escaping () -> Void) {
        playback = result
        playTime = 0
        playSpeed = 1
        nextEvent = 0
        lastUpdate = 0
        playCompletion = completion
        fadedPocketed = []
    }

    override func update(_ currentTime: TimeInterval) {
        guard let r = playback else { lastUpdate = currentTime; return }
        let dt = lastUpdate == 0 ? 1.0 / 60 : min(0.05, currentTime - lastUpdate)
        lastUpdate = currentTime
        playTime += dt * playSpeed

        // Eventos (sonido y vibración)
        while nextEvent < r.events.count && r.events[nextEvent].time <= playTime {
            switch r.events[nextEvent] {
            case .ballBall: SoundEngine.shared.play(.click, volume: 0.7)
            case .cushion: SoundEngine.shared.play(.cushion, volume: 0.5)
            case .pocket:
                SoundEngine.shared.play(.pocket, volume: 0.9)
                Haptics.impact(.soft, intensity: 0.7)
            }
            nextEvent += 1
        }

        let frames = r.frames
        guard !frames.isEmpty else { finishPlayback(); return }
        if playTime >= r.duration || playTime >= frames.last!.time {
            apply(frame: frames.last!, next: nil, t: 0)
            finishPlayback()
            return
        }
        // Buscar el fotograma (intervalo fijo salvo el último)
        var i = min(frames.count - 2, max(0, Int(playTime * 60)))
        while i > 0 && frames[i].time > playTime { i -= 1 }
        while i < frames.count - 2 && frames[i + 1].time <= playTime { i += 1 }
        let a = frames[i], b = frames[i + 1]
        let span = max(1e-6, b.time - a.time)
        apply(frame: a, next: b, t: min(1, max(0, (playTime - a.time) / span)))
    }

    private func apply(frame a: SimFrame, next b: SimFrame?, t: Double) {
        for (idx, ball) in currentBalls.enumerated() {
            guard let n = ballNodes[ball.id], idx < a.positions.count else { continue }
            var p = a.positions[idx]
            if let b, b.onTable[idx] { p = p + (b.positions[idx] - p) * t }
            let onTable = b.map { $0.onTable[idx] } ?? a.onTable[idx]
            if onTable || a.onTable[idx] {
                place(n, at: p)
                BallRendering.apply(a.orientations[idx], to: n.ball)
                if ball.id == 0 { cuePos = p }
            }
            if !onTable && !fadedPocketed.contains(ball.id) && !n.ball.isHidden {
                fadedPocketed.insert(ball.id)
                n.shadow.isHidden = true
                n.ball.run(.group([.scale(to: 0.55, duration: 0.18), .fadeOut(withDuration: 0.18)])) {
                    n.ball.isHidden = true
                }
            }
        }
    }

    private func finishPlayback() {
        playback = nil
        let c = playCompletion
        playCompletion = nil
        c?()
    }

    // MARK: - Toques

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let t = touches.first, let c = controller else { return }
        if playback != nil { playSpeed = 4; return }
        let p = Vec2(Double(t.location(in: world).x), Double(t.location(in: world).y))
        if c.canPlaceCue && p.distance(to: cuePos) < R * 3 {
            drag = .cue
            return
        }
        if pocketCalling, let pk = geometry.pockets.min(by: { $0.mouth.distance(to: p) < $1.mouth.distance(to: p) }),
           pk.mouth.distance(to: p) < 0.14 {
            c.callPocket(pk.id)
            drag = .none
            return
        }
        drag = .aim
        c.aim(toward: p)
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let t = touches.first, let c = controller else { return }
        let p = Vec2(Double(t.location(in: world).x), Double(t.location(in: world).y))
        switch drag {
        case .cue: c.moveCue(to: p)
        case .aim: c.aim(toward: p)
        case .none: break
        }
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        drag = .none
        controller?.scene.setPlacementValid(true)
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        drag = .none
    }
}

extension Vec2 {
    var cg: CGPoint { CGPoint(x: x, y: y) }
}

extension UIColor {
    func darker(_ f: CGFloat) -> UIColor {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        getRed(&r, green: &g, blue: &b, alpha: &a)
        return UIColor(red: r * f, green: g * f, blue: b * f, alpha: a)
    }
}
