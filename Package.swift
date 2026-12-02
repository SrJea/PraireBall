// swift-tools-version:5.9
// Paquete solo para compilar y probar el núcleo (física + reglas + IA) en macOS o Linux
// con `swift test`. La app iOS se genera con XcodeGen (project.yml) y compila
// estos mismos archivos dentro del target de la app.
import PackageDescription

let package = Package(
    name: "CuestarCore",
    products: [
        .library(name: "CuestarCore", targets: ["CuestarCore"])
    ],
    targets: [
        .target(
            name: "CuestarCore",
            path: "Cuestar/Core"
        ),
        .testTarget(
            name: "CuestarCoreTests",
            dependencies: ["CuestarCore"],
            path: "Tests/CuestarCoreTests"
        )
    ]
)
