import SpriteKit
import UIKit
import simd

/// Texturas equirectangulares de las bolas y shader que dibuja una esfera rotada
/// (las bolas ruedan de verdad: el número y las rayas se mueven con la orientación física).
enum BallRendering {

    static func colour(for kind: BallKind) -> UIColor {
        switch kind {
        case .cue: return UIColor(white: 0.97, alpha: 1)
        case .pyr: return UIColor(red: 0.957, green: 0.933, blue: 0.863, alpha: 1)
        case .pyrCue: return UIColor(red: 0.78, green: 0.08, blue: 0.1, alpha: 1)
        case .red: return UIColor(red: 0.78, green: 0.05, blue: 0.08, alpha: 1)
        case .colour(let c):
            switch c {
            case .yellow: return UIColor(red: 0.98, green: 0.83, blue: 0.1, alpha: 1)
            case .green: return UIColor(red: 0.05, green: 0.5, blue: 0.22, alpha: 1)
            case .brown: return UIColor(red: 0.45, green: 0.26, blue: 0.12, alpha: 1)
            case .blue: return UIColor(red: 0.1, green: 0.3, blue: 0.85, alpha: 1)
            case .pink: return UIColor(red: 0.98, green: 0.5, blue: 0.68, alpha: 1)
            case .black: return UIColor(white: 0.06, alpha: 1)
            }
        case .pool(let n):
            let base = ((n - 1) % 8) + 1
            switch base {
            case 1: return UIColor(red: 0.98, green: 0.78, blue: 0.08, alpha: 1)
            case 2: return UIColor(red: 0.08, green: 0.25, blue: 0.75, alpha: 1)
            case 3: return UIColor(red: 0.85, green: 0.1, blue: 0.1, alpha: 1)
            case 4: return UIColor(red: 0.4, green: 0.12, blue: 0.55, alpha: 1)
            case 5: return UIColor(red: 0.98, green: 0.45, blue: 0.08, alpha: 1)
            case 6: return UIColor(red: 0.05, green: 0.48, blue: 0.25, alpha: 1)
            case 7: return UIColor(red: 0.5, green: 0.12, blue: 0.1, alpha: 1)
            default: return UIColor(white: 0.07, alpha: 1)
            }
        }
    }

    private static var cache: [String: SKTexture] = [:]

    /// Textura 512x256: u = longitud (0…1), v = colatitud. El ecuador está en el centro.
    /// El número va en el ecuador sobre +x (centro de la imagen) y en −x (bordes).
    static func texture(for kind: BallKind) -> SKTexture {
        let key = "\(kind)"
        if let t = cache[key] { return t }
        let size = CGSize(width: 512, height: 256)
        let base = colour(for: kind)
        let img = UIGraphicsImageRenderer(size: size).image { ctx in
            let g = ctx.cgContext
            var stripe = false
            var number: Int? = nil
            if case .pool(let n) = kind { number = n; stripe = n > 8 }
            if case .pyr(let n) = kind { number = n }
            if stripe {
                UIColor(white: 0.97, alpha: 1).setFill()
                g.fill(CGRect(origin: .zero, size: size))
                base.setFill()
                g.fill(CGRect(x: 0, y: size.height * 0.27, width: size.width, height: size.height * 0.46))
            } else {
                base.setFill()
                g.fill(CGRect(origin: .zero, size: size))
            }
            if let n = number {
                for cx in [size.width * 0.5, 0, size.width] {
                    let r: CGFloat = 34
                    let rect = CGRect(x: cx - r, y: size.height / 2 - r, width: 2 * r, height: 2 * r)
                    UIColor(white: 0.98, alpha: 1).setFill()
                    g.fillEllipse(in: rect)
                    let text = "\(n)" as NSString
                    let attrs: [NSAttributedString.Key: Any] = [
                        .font: UIFont.systemFont(ofSize: 38, weight: .heavy),
                        .foregroundColor: UIColor(white: 0.05, alpha: 1)
                    ]
                    let ts = text.size(withAttributes: attrs)
                    text.draw(at: CGPoint(x: cx - ts.width / 2, y: size.height / 2 - ts.height / 2), withAttributes: attrs)
                }
            }
            if case .cue = kind {
                // Puntos rojos para apreciar el efecto (como la "bola de puntos" de TV).
                UIColor(red: 0.85, green: 0.1, blue: 0.1, alpha: 1).setFill()
                for (u, v) in [(0.5, 0.5), (0.0, 0.5), (1.0, 0.5), (0.25, 0.5), (0.75, 0.5), (0.5, 0.06), (0.5, 0.94)] {
                    let p = CGPoint(x: size.width * u, y: size.height * v)
                    g.fillEllipse(in: CGRect(x: p.x - 9, y: p.y - 9, width: 18, height: 18))
                }
            }
        }
        let t = SKTexture(image: img)
        t.filteringMode = .linear
        cache[key] = t
        return t
    }

    static let shader: SKShader = {
        let src = """
        vec3 qrot(vec4 q, vec3 v) {
            return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
        }
        void main() {
            vec2 p = v_tex_coord * 2.0 - 1.0;
            float r2 = dot(p, p);
            if (r2 >= 1.0) {
                gl_FragColor = vec4(0.0);
                return;
            }
            float z = sqrt(1.0 - r2);
            vec3 n = vec3(p.x, p.y, z);
            vec4 qi = vec4(-a_rot.x, -a_rot.y, -a_rot.z, a_rot.w);
            vec3 l = qrot(qi, n);
            float u = atan(l.y, l.x) / 6.2831853 + 0.5;
            float v = acos(clamp(l.z, -1.0, 1.0)) / 3.1415926;
            vec4 base = texture2D(u_texture, vec2(u, 1.0 - v));
            vec3 L = normalize(vec3(-0.35, 0.45, 0.82));
            float diff = max(dot(n, L), 0.0);
            vec3 R = reflect(-L, n);
            float spec = pow(max(R.z, 0.0), 48.0);
            vec3 col = base.rgb * (0.32 + 0.78 * diff) + vec3(0.6) * spec;
            float alpha = 1.0 - smoothstep(0.93, 1.0, r2);
            gl_FragColor = vec4(col * alpha, alpha);
        }
        """
        let s = SKShader(source: src)
        s.attributes = [SKAttribute(name: "a_rot", type: .vectorFloat4)]
        return s
    }()

    /// Orientación inicial: el número mirando a cámara (+z).
    static let baseOrientation = Quat(axis: Vec3(0, 1, 0), angle: -.pi / 2)

    static func apply(_ q: Quat, to node: SKSpriteNode) {
        let d = (q * baseOrientation).normalized
        node.setValue(SKAttributeValue(vectorFloat4: vector_float4(Float(d.x), Float(d.y), Float(d.z), Float(d.w))),
                      forAttribute: "a_rot")
    }
}
