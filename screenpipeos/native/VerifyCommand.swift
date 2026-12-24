import Foundation

@main struct VerifyCommand {
    @MainActor static func main() async throws {
        typealias C = CommandControl
        let temp = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at:temp,withIntermediateDirectories:false)
        defer { try? FileManager.default.removeItem(at:temp) }
        let old = C.PauseTicket(folder:temp)
        let latest = C.PauseTicket(folder:temp)
        try old.issue()
        precondition(old.valid && !latest.valid)
        try latest.issue()
        old.cancel()
        precondition(!old.valid && latest.valid)
        let login = temp.appendingPathComponent("resume-recording.json")
        try Data("fixture".utf8).write(to:login)
        try C.disarm(in:temp)
        try C.disarm(in:temp)
        precondition(!latest.valid && !FileManager.default.fileExists(atPath:login.path))
        try Data("fixture".utf8).write(to:login)
        let pending = try C.preparePause(in:temp)
        precondition(pending.valid && !FileManager.default.fileExists(atPath:login.path))
        // Simulate a separate CLI stop while the engine response is pending.
        try await Task.detached { try await C.disarm(in:temp) }.value
        precondition(!pending.valid)
        let expiring = try C.preparePause(in:temp)
        let canceledExpiry = Task { @MainActor in
            withUnsafeCurrentTask { $0?.cancel() }
            return expiring.consume()
        }
        let accepted = await canceledExpiry.value
        precondition(!accepted && expiring.valid)
        let replacement = try C.preparePause(in:temp)
        precondition(!expiring.consume() && replacement.valid)
        precondition(replacement.consume() && !replacement.consume())
        let interrupted = try C.preparePause(in:temp)
        try await Task.detached { try await C.disarm(in:temp) }.value
        precondition(!interrupted.consume())
        print("PASS timer expiry cancellation, replacement, single use and concurrent stop")
        try FileManager.default.createDirectory(at:login,withIntermediateDirectories:false)
        let keep = login.appendingPathComponent("keep")
        try Data("fixture".utf8).write(to:keep)
        try latest.issue()
        do { try C.disarm(in:temp); preconditionFailure() } catch is ClientError {}
        precondition(!latest.valid && FileManager.default.fileExists(atPath:keep.path))
        print("PASS stop during setup and nonrecursive disarm failure")
        print("PASS replacement pause, stale cancellation and repeated disarm of login and timer")
        let left = C.Display(id:"A", main:true, dock:false, width:1920, height:1080)
        let right = C.Display(id:"B", main:false, dock:true, width:2560, height:1440)
        let screens = [left, right]
        func plan(_ arguments:[String], _ inventory:[C.Display]) throws -> CapturePlan {
            try C.apply(C.options(arguments),to:CapturePlan(),screens:inventory)
        }
        let args = ["--display","dock","--audio","both"]
        let selected = try plan(args,screens)
        precondition(selected.flags == 23 && selected.includes("B") && !selected.includes("A"))
        let main = try plan(["--display","main","--audio","off"],screens)
        precondition(main.flags == 18 && main.includes("A") && !main.includes("B"))
        let scheduled = try plan(["--hours","22:00-07:00","--days","2,3","--block","Mail","--audio","off"],screens)
        precondition(scheduled.start == 1320 && scheduled.end == 420 && scheduled.weekdays == [2,3])
        for (input, inventory) in [(args,[left]), (args,[right,right]), (["--display","C"],screens),
            (args+["--display","main"],screens), (args+["--block","Mail"],screens),
            (args+["--model","turbo"],screens), (args+["--hours","10:00-12:00"],screens),
            (["--audio","mic-only","--display","dock"],screens), (["--days","8"],screens),
            (["--hours","00:00-24:00"],screens), (["--unknown","x"],screens)] {
            do { _ = try plan(input,inventory); preconditionFailure() } catch is ClientError {}
        }
        let pin = C.Pin(folder:"/fixture",volume:"one",plan:selected)
        let restored = try JSONDecoder().decode(C.Pin.self,from:JSONEncoder().encode(pin))
        precondition(restored == pin)
        precondition(restored != C.Pin(folder:"/fixture",volume:"two",plan:selected))
        precondition(restored != C.Pin(folder:"/fixture",volume:"one",plan:main))
        precondition(restored != C.Pin(folder:"/moved",volume:"one",plan:selected))
        let idle = ProcessStatus(running:false, managed:false, mode:nil, data_dir:pin.folder, pid:nil)
        precondition(pin.permitsResume(state:idle,marker:restored,current:pin,loaded:selected))
        let replaced = C.Pin(folder:pin.folder, volume:"two", plan:selected)
        let moved = C.Pin(folder:"/moved", volume:pin.volume, plan:selected)
        let changed = C.Pin(folder:pin.folder, volume:pin.volume, plan:main)
        for stale: C.Pin? in [nil, replaced, moved, changed] {
            precondition(!pin.permitsResume(state:idle,marker:stale,current:pin,loaded:selected))
            precondition(!pin.permitsResume(state:idle,marker:pin,current:stale,loaded:selected))
        }
        for loaded: CapturePlan? in [nil, main] {
            precondition(!pin.permitsResume(state:idle,marker:pin,current:pin,loaded:loaded))
        }
        for status in [
            ProcessStatus(running:false,managed:false,mode:nil,data_dir:moved.folder,pid:nil),
            ProcessStatus(running:false,managed:false,mode:nil,data_dir:pin.folder,pid:nil,safetyStop:"pressure"),
            ProcessStatus(running:true,managed:true,mode:"browse",data_dir:pin.folder,pid:123),
            ProcessStatus(running:false,managed:false,mode:nil,data_dir:pin.folder,pid:123)
        ] {
            precondition(!pin.permitsResume(state:status,marker:pin,current:pin,loaded:selected))
        }
        for arrival in [0, 3, 15, 16] {
            var sleeps = 0
            let ok = try await C.awaitMount(approved:pin,readMarker:{pin},
                mounted:{sleeps >= arrival},pause:{sleeps += 1})
            precondition(ok == (arrival <= 15) && sleeps == min(arrival,15))
        }
        for change: C.Pin? in [nil, moved, changed, replaced] {
            var sleeps = 0
            let ok = try await C.awaitMount(approved:pin,readMarker:{sleeps == 0 ? pin : change},
                mounted:{sleeps > 0},pause:{sleeps += 1})
            precondition(!ok && sleeps == 1)
        }
        let canceled = Task { @MainActor in
            try await C.awaitMount(approved:pin,readMarker:{pin},mounted:{false},pause:{
                withUnsafeCurrentTask { $0?.cancel() }
            })
        }
        do { _ = try await canceled.value; preconditionFailure() } catch is CancellationError {}
        print("PASS immediate, late and absent drive, deadline, cancellation and marker changes")
        print("PASS matching restart and 14 unsafe resume cases")
        print("PASS distinct Dock and main displays, dual audio scope, schedule, 11 rejections and restart identity")
    }
}
