import AppKit
@main struct LaunchNative {
    @MainActor static func main() async throws {
        guard CommandLine.arguments.count == 2 else { return }
        let config = NSWorkspace.OpenConfiguration()
        config.activates = false
        config.environment = ProcessInfo.processInfo.environment
        _ = try await NSWorkspace.shared.openApplication(at: URL(fileURLWithPath: CommandLine.arguments[1]), configuration: config)
    }
}
