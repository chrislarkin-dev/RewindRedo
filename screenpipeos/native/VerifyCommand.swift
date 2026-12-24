import Foundation

@main struct VerifyCommand {
    @MainActor static func main() throws {
        typealias C = CommandControl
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
        print("PASS distinct Dock and main displays, dual audio scope, schedule, 11 rejections and restart identity")
    }
}
