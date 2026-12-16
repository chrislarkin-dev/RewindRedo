// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "RewindRedo", platforms: [.macOS(.v14)], products: [.executable(name: "RewindRedo", targets: ["RewindRedo"])], targets: [.executableTarget(name: "RewindRedo", path: "Sources")])
