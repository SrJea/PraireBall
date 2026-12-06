import SwiftUI

extension CrateType {
    var color: Color {
        switch self {
        case .bronze: return Color(red: 0.79, green: 0.54, blue: 0.29)
        case .silver: return Color(red: 0.77, green: 0.8, blue: 0.84)
        case .gold: return Color(red: 0.95, green: 0.79, blue: 0.3)
        }
    }
}

extension Rarity {
    var color: Color {
        switch self {
        case .common: return Color(red: 0.62, green: 0.72, blue: 0.66)
        case .rare: return Color(red: 0.3, green: 0.71, blue: 1)
        case .epic: return Color(red: 0.7, green: 0.47, blue: 1)
        case .legendary: return Color(red: 1, green: 0.69, blue: 0.18)
        }
    }
}

/// Cajas de premio: abrir las que tengas y ver la colección.
struct CratesView: View {
    @EnvironmentObject var store: CareerStore
    @EnvironmentObject var settings: AppSettings
    @Environment(\.dismiss) private var dismiss
    @State private var opening: CrateType? = nil
    @State private var result: CareerStore.CrateResult? = nil
    @State private var shake = false

    var body: some View {
        ZStack {
            ScreenBackground()
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    SubHeader(title: "Cajas de premio", onBack: { dismiss() }) { EmptyView() }
                    Text("Se ganan en los torneos (campeón: oro · final: plata · semifinal: bronce), al subir de nivel en la carrera, al acabar la temporada en el top 8 y a veces al ganar partidas rápidas contra la CPU. Cada caja trae un tapete exclusivo.")
                        .font(.footnote).foregroundStyle(Theme.muted)
                    HStack(spacing: 12) {
                        ForEach(CrateType.allCases) { t in crateCard(t) }
                    }
                    let owned = CrateItem.all.filter { store.unlocks.contains($0.id) }
                    Text("COLECCIÓN: \(owned.count) DE \(CrateItem.all.count)").font(.caption.weight(.bold)).foregroundStyle(Theme.muted)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 110), spacing: 10)], spacing: 10) {
                        ForEach(CrateItem.all) { it in itemCell(it, owned: store.unlocks.contains(it.id)) }
                    }
                }
                .padding(20)
            }
            if opening != nil { openOverlay }
        }
        .preferredColorScheme(.dark)
    }

    private func crateCard(_ t: CrateType) -> some View {
        let n = store.crates[t] ?? 0
        return VStack(spacing: 6) {
            Text("🎁").font(.system(size: 40)).shadow(color: t.color, radius: 8)
            Text(t.name).font(.subheadline.weight(.bold)).foregroundStyle(Theme.ink)
            Text("× \(n)").font(.caption).foregroundStyle(Theme.muted)
            Button("Abrir") { open(t) }.buttonStyle(PrimaryButton()).disabled(n == 0)
        }
        .frame(maxWidth: .infinity)
        .padding(12)
        .background(RoundedRectangle(cornerRadius: 16).fill(Theme.panel))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(t.color, lineWidth: 1))
        .opacity(n == 0 ? 0.55 : 1)
    }

    private func cloth(_ it: CrateItem, size: CGFloat) -> some View {
        let k = SkinCatalog.shared.skin(it.skin)
        return Circle().fill(Color(k.clothColor)).frame(width: size, height: size)
            .overlay(Circle().stroke(Color(k.railColor), lineWidth: size / 9))
    }

    private func itemCell(_ it: CrateItem, owned: Bool) -> some View {
        VStack(spacing: 4) {
            cloth(it, size: 40).brightness(owned ? 0 : -1).opacity(owned ? 1 : 0.45)
            Text(owned ? it.name : "???").font(.caption.weight(.semibold)).foregroundStyle(Theme.ink).lineLimit(1)
            Text(it.rarity.name).font(.caption2).foregroundStyle(it.rarity.color)
        }
        .frame(maxWidth: .infinity)
        .padding(8)
        .background(RoundedRectangle(cornerRadius: 10).fill(Theme.panel))
        .overlay(RoundedRectangle(cornerRadius: 10).stroke(it.rarity.color, lineWidth: 1))
    }

    private func open(_ t: CrateType) {
        guard let r = store.openCrate(t) else { return }
        opening = t; result = nil; shake = false
        withAnimation(.easeInOut(duration: 0.12).repeatCount(9, autoreverses: true)) { shake = true }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.3) {
            withAnimation(.spring(response: 0.4, dampingFraction: 0.6)) { result = r }
        }
    }

    private var openOverlay: some View {
        ZStack {
            Color.black.opacity(0.7).ignoresSafeArea()
            VStack(spacing: 18) {
                switch result {
                case .none:
                    Text("🎁").font(.system(size: 96))
                        .shadow(color: opening!.color, radius: 20)
                        .rotationEffect(.degrees(shake ? 10 : -10))
                case .item(let it)?:
                    VStack(spacing: 10) {
                        Text(it.rarity.name.uppercased()).font(.caption.weight(.semibold)).foregroundStyle(it.rarity.color)
                        cloth(it, size: 96)
                        Text(it.name).font(.title3.weight(.bold)).foregroundStyle(Theme.ink)
                    }
                    .padding(24)
                    .background(RoundedRectangle(cornerRadius: 18).fill(Theme.sheet))
                    .overlay(RoundedRectangle(cornerRadius: 18).stroke(it.rarity.color, lineWidth: 2))
                    .shadow(color: it.rarity.color.opacity(0.5), radius: 24)
                    .transition(.scale)
                    HStack {
                        Button("Equipar") { settings.skinID = it.skin; opening = nil }.buttonStyle(PrimaryButton())
                        Button("Seguir") { opening = nil }.buttonStyle(SecondaryButton())
                    }
                case .money(let m, let toCareer)?:
                    VStack(spacing: 10) {
                        Text("COLECCIÓN COMPLETA").font(.caption.weight(.semibold)).foregroundStyle(opening!.color)
                        Text(toCareer ? "+\(Career.money(m)) para la carrera" : "Ya tienes todos los objetos")
                            .font(.title3.weight(.bold)).foregroundStyle(Theme.ink)
                    }
                    .padding(24)
                    .background(RoundedRectangle(cornerRadius: 18).fill(Theme.sheet))
                    .transition(.scale)
                    Button("Seguir") { opening = nil }.buttonStyle(SecondaryButton())
                }
            }
        }
    }
}

/// Aviso arriba cuando se gana una caja.
struct CrateToast: View {
    @EnvironmentObject var store: CareerStore
    @State private var visible: (type: CrateType, reason: String, id: UUID)? = nil

    var body: some View {
        ZStack {
            if let v = visible {
                HStack(spacing: 10) {
                    Text("🎁")
                    Text(v.type.name).font(.subheadline.weight(.bold)).foregroundStyle(Theme.ink)
                    Text(v.reason).font(.caption).foregroundStyle(Theme.muted).lineLimit(1)
                }
                .padding(.horizontal, 18).padding(.vertical, 9)
                .background(Capsule().fill(Theme.bg.opacity(0.95)))
                .overlay(Capsule().stroke(v.type.color, lineWidth: 1))
                .shadow(color: v.type.color.opacity(0.4), radius: 12)
                .padding(.top, 10)
                .transition(.move(edge: .top).combined(with: .opacity))
                .id(v.id)
            }
        }
        .allowsHitTesting(false)
        .onChange(of: store.crateToast?.id) { _, _ in
            guard let t = store.crateToast else { return }
            withAnimation(.spring) { visible = t }
            DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
                if visible?.id == t.id { withAnimation { visible = nil } }
            }
        }
    }
}
