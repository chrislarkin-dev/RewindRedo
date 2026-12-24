#if LOCAL_RECORDING && !GUEST_DEMO
import AppKit
import ServiceManagement

@MainActor enum CommandControl {
    static let help = """
    RewindRedo cli displays | status | settings | check | start | browse | stop | emergency
    RewindRedo cli plan | configure [options]
      --history /absolute/folder   --fallback on|off
      --display dock|main|all|UUID[,UUID]
      --audio off|both|mic-only|playback-only   --model standard|turbo
      --block "App,Other"   --hours off|09:00-17:00   --days 2,3,4,5,6 (Sunday is 1)
    RewindRedo cli resume on|off
    plan previews without writing. configure requires a stopped engine.
    resume on registers login and pins the current plan and drive. Stop cancels resume.
    """
    struct Display: Codable {
        var id: String
        var main: Bool
        var dock: Bool
        var width: Int
        var height: Int
    }
    static func displays() -> [Display] {
        NSScreen.screens.compactMap { screen in
            guard let n = screen.deviceDescription[.init("NSScreenNumber")] as? NSNumber,
                  let id = CapturePlan.key(n.uint32Value) else { return nil }
            let f = screen.frame, v = screen.visibleFrame
            let dock = max(v.minY-f.minY, v.minX-f.minX, f.maxX-v.maxX) > 4
            return Display(id:id,main:n.uint32Value == CGMainDisplayID(),dock:dock,
                           width:Int(f.width),height:Int(f.height))
        }
    }
    static func error(_ s: String) -> ClientError { ClientError(message:s) }
    static func printJSON<T:Encodable>(_ value:T) throws {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys,.withoutEscapingSlashes]
        print(String(decoding:try encoder.encode(value),as:UTF8.self))
    }
    static func options(_ args:[String]) throws -> [String:String] {
        var result:[String:String] = [:]
        guard args.count % 2 == 0 else { throw error("Expected option and value pairs.") }
        for i in stride(from:0,to:args.count,by:2) {
            let key = args[i]
            guard ["--history","--fallback","--display","--audio","--model","--block","--hours","--days"].contains(key),
                  result[key] == nil, !args[i+1].hasPrefix("--") else { throw error("Invalid or repeated option.") }
            result[key] = args[i+1]
        }
        return result
    }
    static func apply(_ opts:[String:String], to base:CapturePlan, screens:[Display]) throws -> CapturePlan {
        var p = base
        if let value = opts["--display"] {
            guard !p.isolated else { throw error("Review isolated app settings before changing displays.") }
            let ids:[String]
            switch value {
            case "all": ids = []
            case "main","dock":
                ids = screens.filter { value == "main" ? $0.main : $0.dock }.map(\.id)
                guard ids.count == 1 else { throw error("Cannot identify one display. Use displays and select a UUID.") }
            default: ids = value.uppercased().components(separatedBy:",")
            }
            guard Set(ids).count == ids.count, Set(ids).isSubset(of:Set(screens.map(\.id))) else {
                throw error("Unknown or duplicate display.")
            }
            p.displays = Set(ids)
            p.selectDisplays(value != "all")
        }
        if let value = opts["--audio"] {
            let supported:[String:CapturePlan.AudioSource] = ["off":.off,"both":.both,"mic-only":.micOnly,"playback-only":.playbackOnly]
            guard let choice = supported[value] else { throw error("Unsupported audio option.") }
            p.audioSource = choice
            p.audioBundleID = nil
            p.audio = false
            if choice == .both || choice == .off { p.turbo = false }
        }
        if let model = opts["--model"] {
            guard ["standard","turbo"].contains(model) else { throw error("Unknown model.") }
            p.turbo = model == "turbo"
        }
        if let block = opts["--block"] { p.blocked = block }
        if let hours = opts["--hours"] {
            p.hours = hours != "off"
            if p.hours {
                let values = hours.components(separatedBy:"-")
                func time(_ value:String) throws -> Int {
                    let t = value.components(separatedBy:":")
                    guard t.count == 2, t[0].count == 2, t[1].count == 2,
                          let h = Int(t[0]), let m = Int(t[1]), (0..<24).contains(h), (0..<60).contains(m)
                    else { throw error("Use 24-hour HH:MM times.") }
                    return h*60+m
                }
                guard values.count == 2 else { throw error("Use HH:MM-HH:MM.") }
                p.start = try time(values[0]); p.end = try time(values[1])
            }
        }
        if let days = opts["--days"] {
            p.weekdays = try Set(days.components(separatedBy:",").map {
                guard let n = Int($0), (1...7).contains(n) else { throw error("Days must be 1 through 7.") }
                return n
            })
        }
        if let reason = p.invalid { throw error(reason) }
        guard !p.isolated, [16,18,21,23,145,148,153,156].contains(p.flags),
              !p.audio, p.audioSource == nil || p.source == p.audioSource,
              p.turbo != true || p.audioOnly else {
            throw error("Unsupported recording combination. Use audio off with schedules or blocks.")
        }
        if p.someDisplays && !p.displays.isSubset(of:Set(screens.map(\.id))) { throw error("Selected display disconnected.") }
        return p
    }

    struct Pin: Codable, Equatable {
        let folder: String
        let volume: String
        let plan: CapturePlan

        // The status request suspends the caller. Revalidate every identity
        // after it returns, including the directory the controller inspected.
        func permitsResume(state: ProcessStatus, marker: Pin?, current: Pin?,
                           loaded: CapturePlan?) -> Bool {
            marker == self && matchesIdleSession(state:state, current:current, loaded:loaded)
        }
        func matchesIdleSession(state: ProcessStatus, current: Pin?, loaded: CapturePlan?) -> Bool {
            !folder.isEmpty && !volume.isEmpty && !state.running && !state.managed &&
            state.mode == nil && state.pid == nil && state.safetyStop == nil &&
            state.data_dir == folder && current == self && loaded == plan
        }
    }
    static var marker: URL { HistoryStorage.support.appendingPathComponent("resume-recording.json") }
    static func pin() throws -> Pin {
        if !HistoryStorage.overridden { try SettingsRevision.requireComplete(in:HistoryStorage.support) }
        let choice = try HistoryStorage.choice()
        guard choice.fallback != true, !HistoryStorage.overridden else { throw error("Resume needs a fixed drive with fallback off.") }
        let folder = try HistoryStorage.current()
        guard HistoryStorage.mounted(folder), folder.resolvingSymlinksInPath().path == folder.path,
              FileManager.default.fileExists(atPath:folder.appendingPathComponent(CapturePlan.filename).path),
              let volume = try folder.resourceValues(forKeys:[.volumeUUIDStringKey]).volumeUUIDString
        else { throw error("History drive or rules unavailable.") }
        let plan = try apply([:],to:HistoryStorage.readPlan(folder),screens:displays())
        return Pin(folder:folder.path,volume:volume,plan:plan)
    }
    struct PauseTicket {
        let folder: URL
        let token = UUID()
        var file: URL { folder.appendingPathComponent("pending-pause.id") }
        func issue() throws {
            try Data(token.uuidString.utf8).write(to:file,options:.atomic)
        }
        var valid: Bool { (try? Data(contentsOf:file)) == Data(token.uuidString.utf8) }
        // A stop that removes the marker during the status lookup wins.
        // Require successful removal so an expired timer cannot be replayed.
        func consume() -> Bool {
            !Task.isCancelled && valid && unlink(file.path) == 0
        }
        func cancel() {
            if valid { _ = unlink(file.path) }
        }
    }

    static func disarm(in folder: URL = HistoryStorage.support) throws {
        var failure: Error?
        for name in ResumeApproval.markers {
            if unlink(folder.appendingPathComponent(name).path) != 0 && errno != ENOENT {
                failure = error("Could not clear automatic resume. Check permissions in Application Support.")
            }
        }
        if let failure { throw failure }
    }
    static func preparePause(in folder: URL) throws -> PauseTicket {
        try disarm(in:folder)
        let ticket = PauseTicket(folder:folder)
        try ticket.issue()
        return ticket
    }

    // Retry discovery only. A missing drive must never cause a local recording
    // or repeated start attempts. Recheck consent after each suspension.
    static func awaitMount(approved: Pin, readMarker: () -> Pin?, mounted: () -> Bool,
                           pause: () async throws -> Void) async throws -> Bool {
        for attempt in 0...15 {
            try Task.checkCancellation()
            guard readMarker() == approved else { return false }
            if mounted() { return true }
            guard attempt < 15 else { break }
            try await pause()
        }
        return false
    }

    static func resume(_ model: HistoryModel) async {
        guard FileManager.default.fileExists(atPath:marker.path), !model.external else { return }
        do {
            let approved = try JSONDecoder().decode(Pin.self,from:Data(contentsOf:marker))
            let folder = URL(fileURLWithPath:approved.folder)
            if !model.planReady || !HistoryStorage.mounted(folder) {
                let ready = try await awaitMount(approved:approved, readMarker:{
                    guard let choice = try? HistoryStorage.choice(), choice.path == approved.folder,
                          choice.fallback != true, !HistoryStorage.overridden else { return nil }
                    return try? JSONDecoder().decode(Pin.self,from:Data(contentsOf:marker))
                }, mounted:{ HistoryStorage.mounted(folder) }, pause:{
                    try await Task.sleep(for:.seconds(2))
                })
                guard ready else {
                    if FileManager.default.fileExists(atPath:marker.path) {
                        model.actionError = "Automatic resume skipped. Check the approved drive and restart manually."
                    }
                    return
                }
                guard try pin() == approved else { throw error("The connected drive or plan changed.") }
                await model.preparePlan()
            }
            try Task.checkCancellation()
            guard approved == (try pin()), model.planReady, model.plan == approved.plan else {
                throw error("Automatic resume skipped. Check the selected display, drive and capture rules.")
            }
            let state = try await model.engine.control(.status)
            guard !Task.isCancelled, !state.running, state.safetyStop == nil else { return }
            let latest = try? JSONDecoder().decode(Pin.self,from:Data(contentsOf:marker))
            guard latest != nil else { return }
            guard approved.permitsResume(state:state, marker:latest, current:try pin(),
                                         loaded:model.planReady ? model.plan : nil) else {
                throw error("Automatic resume skipped. Storage or rules changed during the status check.")
            }
            await model.update(.start)
        } catch is CancellationError { return }
        catch { model.actionError = error.localizedDescription }
    }

    static func run(_ args:[String]) async throws {
        let verb = args.first ?? "help"
        let rest = Array(args.dropFirst())
        guard ["configure","plan","resume"].contains(verb) || rest.isEmpty else { throw error("Unexpected arguments.") }
        if ["help","--help"].contains(verb) { print(appBuildLabel); print(help); return }
        if verb == "displays" { try printJSON(displays()); return }
        let engine = LocalEngine()
        guard !engine.direct, !HistoryStorage.overridden else { throw error("Use the installed app without engine or history overrides.") }
        if verb == "resume" {
            if rest == ["off"] {
                try HistoryStorage.prepare(HistoryStorage.support)
                do {
                    try await ResumeApproval.disable(in: HistoryStorage.support, revoke: { try disarm() }) {
                        if SMAppService.mainApp.status == .enabled { try await SMAppService.mainApp.unregister() }
                        guard SMAppService.mainApp.status != .enabled else { throw Self.error("Login remains enabled.") }
                    }
                } catch ResumeApproval.LoginFailure.lockTimeout {
                    throw Self.error("Another login change is still pending after three seconds. Check cli status and retry cli resume off.")
                } catch { throw Self.error("Could not confirm resume and login are off. Check cli status and retry cli resume off.") }
                print("Automatic resume off")
                return
            }
            guard rest == ["on"] else { throw error("Use resume on or off.") }
            let value = try pin()
            do {
                try await ResumeApproval.publish(JSONEncoder().encode(value), in: HistoryStorage.support, register: {
                    if SMAppService.mainApp.status != .enabled { try SMAppService.mainApp.register() }
                    guard SMAppService.mainApp.status == .enabled else { throw error("Approve RewindRedo in Login Items.") }
                }) {
                    let state = try await engine.control(.status)
                    guard state.running, state.managed, state.mode == "record", state.safetyStop == nil,
                          state.data_dir == value.folder, try pin() == value else { throw error("Start recording before enabling resume.") }
                }
            } catch let failure as ClientError { throw failure }
            catch { throw Self.error("Could not confirm automatic resume. Check cli status before retrying.") }
            print("Automatic resume enabled for the saved drive and plan")
            return
        }
        if verb == "settings" { try printJSON(HistoryStorage.readPlan(HistoryStorage.current())); return }
        if ["plan","configure","check"].contains(verb) {
            let opts = try options(rest)
            let initial = try SettingsRevision(HistoryStorage.preference)
            let choice = try HistoryStorage.choice()
            let path = opts["--history"] ?? choice.path
            guard path.hasPrefix("/"), !path.contains("/../"), !path.contains("/./") else { throw error("Use an absolute history path.") }
            let target = URL(fileURLWithPath:path).standardizedFileURL
            guard target.pathComponents.count > 2, target.resolvingSymlinksInPath().path == target.path,
                  HistoryStorage.mounted(target) else { throw error("Select a mounted, dedicated history folder.") }
            let fallback = opts["--fallback"] ?? (choice.fallback == true ? "on" : "off")
            guard ["on","off"].contains(fallback) else { throw error("Use fallback on or off.") }
            let rules = try SettingsRevision(target.appendingPathComponent(CapturePlan.filename))
            let saved = try rules.bytes.map { try JSONDecoder().decode(CapturePlan.self,from:$0) } ?? CapturePlan()
            let plan = try apply(opts,to:saved,screens:displays())
            if verb == "configure" {
                guard !opts.isEmpty, !(try await engine.control(.status)).running,
                      !FileManager.default.fileExists(atPath:marker.path) else { throw error("Stop recording and disable resume before configuring.") }
                try HistoryStorage.prepare(HistoryStorage.support)
                try SettingsRevision.commit(in:HistoryStorage.support, checking:[initial,rules]) {
                    try HistoryStorage.save(plan,to:target,fallback:fallback == "on")
                }
            }
            try printJSON(plan)
            print("History",target.path,"fallback",fallback)
            return
        }
        guard let action = EngineAction(rawValue:verb) else { throw error(help) }
        if action == .start {
            if !HistoryStorage.overridden { try SettingsRevision.requireComplete(in:HistoryStorage.support) }
            let folder = try HistoryStorage.current()
            guard !HistoryStorage.usingFallback, FileManager.default.fileExists(atPath:folder.appendingPathComponent(CapturePlan.filename).path)
            else { throw error("Configure the mounted history folder first.") }
            let plan = try apply([:],to:HistoryStorage.readPlan(folder),screens:displays())
            guard plan.audioOnly || CGPreflightScreenCaptureAccess() else { throw error("Screen recording permission required for the signed app.") }
        }
        var disarmFailed = false
        if action == .stop || action == .emergency || action == .browse {
            do { try disarm() } catch { disarmFailed = true }
        }
        // A settings error must never prevent an emergency signal.
        let result: ProcessStatus
        do { result = try await engine.control(action) }
        catch {
            if action == .stop {
                throw Self.error("Stop unconfirmed. Recording may still be active. Retry cli stop. " + error.localizedDescription)
            }
            throw error
        }
        if action == .stop {
            let recovery = StopRecovery.result(running: result.running,
                disarmed: !disarmFailed && StopRecovery.markersAbsent(in: HistoryStorage.support))
            if let warning = recovery.warning { throw error(warning + " Retry cli stop.") }
        }
        if disarmFailed { throw error("Engine command sent. Check automatic resume because its settings could not be cleared.") }
        var fields = ["mode":result.mode ?? "stopped","running":String(result.running),
                      "history":result.data_dir,"resume":String(FileManager.default.fileExists(atPath:marker.path)),
                      "login":String(SMAppService.mainApp.status == .enabled)]
        fields["settingsSave"] = HistoryStorage.overridden ? "isolated" : SettingsRevision.saveStatus(in:HistoryStorage.support)
        if let reason = result.safetyStop { fields["safetyStop"] = reason }
        if result.running, action == .status, let api = try? await engine.connect(),
           let status:EngineStatus = try? await api.get("/history/status") {
            fields["screen"] = status.health.frame_status
            fields["audio"] = status.health.audio_status
        }
        try printJSON(fields)
    }
}
#endif
