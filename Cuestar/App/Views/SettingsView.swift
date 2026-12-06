import SwiftUI

struct SettingsView: View {
    @EnvironmentObject var settings: AppSettings
    var controller: GameController?
    @Environment(\.dismiss) private var dismiss

    private var skinGroups: [(String, [TableSkin])] {
        let skins = SkinCatalog.shared.skins
        let cats = ["colores"] + Array(Set(skins.compactMap(\.category))).sorted()
        return cats.map { c in (c, skins.filter { ($0.category ?? "colores") == c }) }.filter { !$0.1.isEmpty }
    }

    private enum Tab: String, CaseIterable, Identifiable { case game = "Juego", table = "Mesa"; var id: String { rawValue } }
    @State private var tab: Tab = .game

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                Picker("Sección", selection: $tab) {
                    ForEach(Tab.allCases) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal).padding(.vertical, 8)
                switch tab {
                case .game: gameForm
                case .table: tablePage
                }
            }
            .navigationTitle("Ajustes")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                Button("Listo") {
                    SoundEngine.shared.enabled = settings.sound
                    Haptics.enabled = settings.haptics
                    controller?.applySkin()
                    dismiss()
                }
            }
        }
    }

    private var gameForm: some View {
        Form {
            Section {
                Picker("Guía de apuntado", selection: $settings.guideMode) {
                    ForEach(GuideMode.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                if settings.guideMode == .extended {
                    Stepper("Rebotes de la blanca: \(settings.cueBounces)", value: $settings.cueBounces, in: 0...3)
                    Stepper("Rebotes de la bola objetivo: \(settings.objectBounces)", value: $settings.objectBounces, in: 0...3)
                }
                Toggle(isOn: $settings.showGhostBall) {
                    labelled("Bola fantasma", "Silueta donde la blanca toca a la objetivo")
                }
            } header: { Text("Asistencia") } footer: { Text(guideHint) }
            Section("Partida") {
                Picker(selection: $settings.shotClock) {
                    Text("No").tag(0); Text("20 s").tag(20); Text("30 s").tag(30); Text("45 s").tag(45); Text("60 s").tag(60)
                } label: { labelled("Reloj de tiro", "Agotar el tiempo es falta") }
                Toggle(isOn: $settings.squirt) {
                    labelled("Squirt", "Desvío de la blanca con efecto lateral")
                }
            }
            Section("Sonido y vibración") {
                Toggle("Sonido", isOn: $settings.sound)
                Toggle("Música en el menú", isOn: $settings.music)
                Toggle("Vibración", isOn: $settings.haptics)
            }
        }
    }

    private var guideHint: String {
        switch settings.guideMode {
        case .off: return "Sin ayuda: apuntas a ojo."
        case .basic: return "Primera trayectoria de la blanca, como en 8 Ball Pool."
        case .extended: return "Rebotes y salida de ambas bolas."
        case .physics: return "Trayectoria simulada con la potencia y el efecto elegidos."
        }
    }

    private func labelled(_ title: String, _ hint: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
            Text(hint).font(.caption).foregroundStyle(.secondary)
        }
    }

    private var tablePage: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                preview
                ForEach(skinGroups, id: \.0) { group in
                    Text(group.0.uppercased()).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: 10)], spacing: 10) {
                        ForEach(group.1) { skin in skinThumb(skin) }
                    }
                }
            }
            .padding()
        }
    }

    /// Mesa en miniatura con la skin elegida.
    private var preview: some View {
        let skin = SkinCatalog.shared.skin(settings.skinID)
        return VStack(alignment: .leading, spacing: 6) {
            ZStack {
                RoundedRectangle(cornerRadius: 14).fill(Color(skin.railColor))
                ZStack {
                    if let img = skin.uiImage {
                        Image(uiImage: img).resizable().scaledToFill()
                        Color(red: 8 / 255, green: 40 / 255, blue: 22 / 255).opacity(skin.overlay ?? 0.2)
                    } else {
                        Color(skin.clothColor)
                    }
                    RadialGradient(colors: [.white.opacity(0.1), .black.opacity(0.35)], center: .center, startRadius: 0, endRadius: 200)
                }
                .clipShape(RoundedRectangle(cornerRadius: 4))
                .padding(14)
                GeometryReader { g in
                    let w = g.size.width, h = g.size.height, inset: CGFloat = 14
                    ForEach(0..<6, id: \.self) { i in
                        Circle().fill(.black).frame(width: 16, height: 16)
                            .position(x: [inset, w / 2, w - inset][i % 3], y: i < 3 ? inset : h - inset)
                    }
                }
            }
            .aspectRatio(2, contentMode: .fit)
            .frame(maxWidth: 420)
            .frame(maxWidth: .infinity)
            HStack(alignment: .firstTextBaseline) {
                Text(skin.name).font(.subheadline.weight(.semibold))
                Spacer()
                if let c = skin.credit {
                    Text("Foto: \(c.author) · \(c.license)").font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                    if let url = URL(string: c.source) { Link("fuente", destination: url).font(.caption2) }
                }
            }
        }
    }

    private func skinThumb(_ skin: TableSkin) -> some View {
        let locked = !(skin.unlock.map { (UserDefaults.standard.stringArray(forKey: "unlocks") ?? []).contains($0) } ?? true)
        return Button { if !locked { settings.skinID = skin.id } } label: {
            VStack(spacing: 4) {
                ZStack {
                    if let img = skin.uiImage {
                        Image(uiImage: img).resizable().scaledToFill()
                    } else {
                        Color(skin.clothColor)
                    }
                }
                .frame(height: 56)
                .frame(maxWidth: .infinity)
                .clipShape(RoundedRectangle(cornerRadius: 7))
                .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color(skin.railColor), lineWidth: 4))
                .overlay {
                    if locked {
                        ZStack {
                            RoundedRectangle(cornerRadius: 7).fill(.black.opacity(0.55))
                            Image(systemName: "lock.fill").foregroundStyle(.white)
                        }
                    }
                }
                Text(locked ? "\(skin.name) · \(CrateItem.isCrate(skin.unlock) ? "Cajas de premio" : "Tienda de la carrera")" : skin.name).font(.caption2).lineLimit(2).multilineTextAlignment(.center).frame(height: 28)
            }
            .padding(5)
            .background(RoundedRectangle(cornerRadius: 10).fill(Color.secondary.opacity(0.12)))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(settings.skinID == skin.id ? Color.yellow : .clear, lineWidth: 2))
        }
        .buttonStyle(.plain)
    }
}
