import SwiftUI

struct SettingsView: View {
    @EnvironmentObject var settings: AppSettings
    var controller: GameController?
    @Environment(\.dismiss) private var dismiss

    private var skinGroups: [(String, [TableSkin])] {
        let skins = SkinCatalog.shared.skins
        let cats = ["clásicas"] + Array(Set(skins.compactMap(\.category))).sorted()
        return cats.map { c in (c, skins.filter { ($0.category ?? "clásicas") == c }) }.filter { !$0.1.isEmpty }
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Guía de apuntado") {
                    Picker("Modo", selection: $settings.guideMode) {
                        ForEach(GuideMode.allCases) { Text($0.title).tag($0) }
                    }
                    if settings.guideMode == .extended {
                        Stepper("Rebotes de la blanca: \(settings.cueBounces)", value: $settings.cueBounces, in: 0...3)
                        Stepper("Rebotes de la bola objetivo: \(settings.objectBounces)", value: $settings.objectBounces, in: 0...3)
                    }
                    if settings.guideMode == .physics {
                        Text("Dibuja la trayectoria real simulada con la potencia y el efecto elegidos.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                    Toggle("Mostrar bola fantasma", isOn: $settings.showGhostBall)
                }
                Section("Reloj de tiro") {
                    Picker("Tiempo por tiro", selection: $settings.shotClock) {
                        Text("Sin reloj").tag(0)
                        Text("20 s").tag(20)
                        Text("30 s").tag(30)
                        Text("45 s").tag(45)
                        Text("60 s").tag(60)
                    }
                }
                Section("Física") {
                    Toggle("Squirt (desvío por efecto lateral)", isOn: $settings.squirt)
                }
                Section("Mesa") {
                    ForEach(skinGroups, id: \.0) { group in
                        VStack(alignment: .leading) {
                            Text(group.0.capitalized).font(.caption).foregroundStyle(.secondary)
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack {
                                    ForEach(group.1) { skin in skinThumb(skin) }
                                }
                            }
                        }
                    }
                    if let c = SkinCatalog.shared.skin(settings.skinID).credit {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Foto: \(c.author) — \(c.license)").font(.caption2)
                            if let url = URL(string: c.source) { Link("Fuente", destination: url).font(.caption2) }
                        }
                    }
                }
                Section("Sonido y vibración") {
                    Toggle("Sonido", isOn: $settings.sound)
                    Toggle("Vibración", isOn: $settings.haptics)
                }
            }
            .navigationTitle("Ajustes")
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

    private func skinThumb(_ skin: TableSkin) -> some View {
        Button { settings.skinID = skin.id } label: {
            VStack(spacing: 4) {
                ZStack {
                    if let img = skin.uiImage {
                        Image(uiImage: img).resizable().scaledToFill()
                    } else {
                        Color(skin.clothColor)
                    }
                }
                .frame(width: 96, height: 54)
                .clipShape(RoundedRectangle(cornerRadius: 6))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(skin.railColor), lineWidth: 4))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(settings.skinID == skin.id ? Color.yellow : .clear, lineWidth: 2))
                Text(skin.name).font(.caption2).lineLimit(1).frame(width: 96)
            }
        }
        .buttonStyle(.plain)
    }
}
