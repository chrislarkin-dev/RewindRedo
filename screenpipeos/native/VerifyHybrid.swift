import SwiftUI
import AppKit

// Called only with the isolated fixture and loopback credential from verify-installed.py.
@main struct VerifyHybrid {
    @MainActor static func main() async throws {
        _ = NSApplication.shared
        NSApp.setActivationPolicy(.prohibited)
        let model = HistoryModel(pageSize:4)
        let api = try EngineAPI()
        let store = try HistoryStorage.current()
        guard HistoryStorage.overridden,store.deletingLastPathComponent().lastPathComponent.hasPrefix("RewindRedo test ") else {
            throw ClientError(message:"Expected isolated Hybrid fixture")
        }
        model.api=api
        model.process=ProcessStatus(running:true,managed:true,mode:"browse",data_dir:store.path,pid:nil)
        await model.refreshStatus()
        precondition(model.status?.data_dir==store.path)
        await model.reload()
        precondition(model.records.count==4 && model.nextCursor != nil)
        await model.more()
        precondition(model.records.count==8 && model.strip.apps==["Mail","Notes","Studio"])
        model.move(2)
        let anchor=model.selected!
        model.togglePin(anchor)
        model.ask=true
        model.query="app:\"Studio\""
        await model.reload()
        precondition(model.records.count==3 && model.records.allSatisfy{$0.app_name=="Studio"})
        model.query="person:Robin blue"
        await model.reload()
        precondition(model.selected?.kind=="audio" && model.evidence[model.selected!.id]?.owner=="Casey")
        model.togglePins()
        precondition(model.selected==anchor)
        model.togglePins()
        model.ask=false
        await model.latest()
        await model.more()
        model.move(2)
        let data=try await api.bytes("/frames/\(model.selected!.record_id)")
        precondition(NSImage(data:data) != nil)
        let host=NSHostingView(rootView:HistoryWindow(model:model,observeEngine:false))
        let win=NSWindow(contentRect:NSRect(x:0,y:0,width:1280,height:870),styleMask:.borderless,backing:.buffered,defer:false)
        win.contentView=host
        for (w,h) in [(1280,870),(1000,700)] {
            win.setContentSize(.init(width:w,height:h))
            host.layoutSubtreeIfNeeded()
            try await Task.sleep(for:.milliseconds(800))
            precondition(!win.isVisible && host.bounds.size==NSSize(width:w,height:h))
            let rep=host.bitmapImageRepForCachingDisplay(in:host.bounds)!
            host.cacheDisplay(in:host.bounds,to:rep)
            if let prefix=ProcessInfo.processInfo.environment["RR_HYBRID_PREVIEW"] {
                try rep.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:prefix+String(w)+".png"))
            }
        }
        print("PASS native Hybrid window offscreen, paging, app filter, pins, evidence and image loading")
    }
}
