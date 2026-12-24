import SwiftUI
import ImageIO

// The slider, keyboard, source list and playback all use the same stable record IDs.
struct HistoryStrip {
    let rows: [HistoryRecord]
    let selected: String?
    var index: Int { rows.firstIndex { $0.id == selected } ?? 0 }
    func id(at position: Int) -> String? {
        guard !rows.isEmpty else { return nil }
        return rows[min(max(position,0), rows.count - 1)].id
    }
    var apps: [String] {
        Set(rows.filter { $0.kind == "screen" }.map(\.app_name).filter { !$0.isEmpty && !$0.contains("\"") }).sorted()
    }
}

private struct MomentTile: View {
    let record: HistoryRecord
    let api: EngineAPI
    let active: Bool
    @Environment(\.displayScale) private var scale
    @State private var preview: CGImage?
    var body: some View {
        VStack(alignment:.leading,spacing:3) {
            ZStack {
                RoundedRectangle(cornerRadius:5).fill(.quaternary)
                if let preview {
                    Image(decorative:preview,scale:1).resizable().scaledToFit()
                } else {
                    Image(systemName:record.kind == "screen" ? "display" : "waveform").font(.title2)
                }
            }.frame(width:94,height:48).clipShape(RoundedRectangle(cornerRadius:5))
            Text(record.date,format:.dateTime.hour().minute().second()).monospacedDigit()
            Text(record.kind == "audio" ? record.channel : record.app_name).lineLimit(1)
        }.font(.caption).frame(width:94,alignment:.leading).padding(5)
            .background(Color.accentColor.opacity(active ? 0.14 : 0),in:RoundedRectangle(cornerRadius:8))
            .overlay(RoundedRectangle(cornerRadius:8).stroke(Color.accentColor,lineWidth:active ? 2 : 0))
            .onDisappear { preview = nil }
            .task(id:"\(record.id)-\(scale)") {
                preview = nil
                guard record.kind == "screen" else { return }
                do {
                    try await Task.sleep(for:.milliseconds(140))
                    let tile = try await TimelineThumbnails.shared.load(pixelLimit: TimelineThumbnails.pixelLimit(scale: scale)) { [api, id = record.record_id] in
                        try await api.bytes("/frames/\(id)")
                    }
                    if !Task.isCancelled { preview=tile }
                } catch { /* Keep the timestamp and icon for missing media. */ }
            }
    }
}

private struct TimelineStrip: View {
    @ObservedObject var model:HistoryModel
    let api:EngineAPI
    @State private var playing=false
    var body: some View {
        let strip=model.strip
        VStack(spacing:4) {
            HStack {
                Button { playing=false; model.move(-1) } label:{Image(systemName:"backward.end.fill")}.help("Previous capture").quickHelp("Move one moment backward.")
                Button {
                    if !playing && strip.index == strip.rows.count-1 {model.selection=strip.id(at:0)}
                    playing.toggle()
                } label:{Image(systemName:playing ? "pause.fill":"play.fill")}
                .help("Step through loaded captures in the selected order")
                Button { playing=false; model.move(1) } label:{Image(systemName:"forward.end.fill")}.help("Next capture").quickHelp("Move one moment forward through the current results.")
                Slider(value:Binding(get:{ Double(model.strip.index) }, set:{ playing=false; model.selection=model.strip.id(at:Int($0.rounded())) }),
                       in:0...Double(max(1,strip.rows.count-1)),step:1)
                    .accessibilityLabel("Scrub loaded history")
                Text("\(strip.index+1) / \(strip.rows.count)").monospacedDigit().font(.caption)
            }.disabled(strip.rows.count<2)
            ScrollViewReader { proxy in
                ScrollView(.horizontal) {
                    LazyHStack(spacing:6) {
                        ForEach(strip.rows) { row in
                            Button { playing=false;model.selection=row.id } label: {
                                MomentTile(record:row,api:api,active:model.selection==row.id)
                            }.buttonStyle(.plain).id(row.id)
                        }
                    }.padding(2)
                }.frame(height:103)
                .onChange(of:model.selection,initial:true) { _,id in
                    if let id { proxy.scrollTo(id,anchor:.center) }
                }
            }
        }.padding(.horizontal,12).padding(.top,7).background(.quaternary.opacity(0.4))
        .onChange(of:model.loading) { _,busy in if busy {playing=false} }
        .onChange(of:model.showPins) { _,_ in playing=false }
        .task(id:playing) {
            while playing && !Task.isCancelled {
                do { try await Task.sleep(for:.seconds(2)) } catch {return}
                guard playing,model.strip.index+1 < model.strip.rows.count else {playing=false;return}
                model.move(1)
            }
        }
    }
}

struct HybridDesk: View {
    @ObservedObject var model:HistoryModel
    let api:EngineAPI
    @Binding var expanded:Bool
    @State private var prompt=""
    private func search(_ text:String, ask:Bool=false) {
        model.showPins=false
        model.ask=ask
        model.query=text
        model.kind=""
        model.speakerID=nil
        Task {await model.reload()}
    }
    private var library:some View {
        VStack(alignment:.leading,spacing:10) {
            Text("LIBRARY").font(.caption.bold()).foregroundStyle(.secondary)
            Button("All history",systemImage:"clock") { model.allTime=true;search("") }.quickHelp("Return to all dates and clear the current search.")
            Button("Today",systemImage:"calendar") {
                model.start=Date();model.end=model.start;model.allTime=false;search("")
            }
            Button("Pinned (\(model.pins.count))",systemImage:"pin") {model.togglePins()}.quickHelp("Review bookmarks from this session. They clear when you disconnect or quit.")
                .foregroundStyle(model.showPins ? Color.accentColor : Color.primary)
                .help("Pins last until you disconnect or quit. Select again to return to results.")
            Divider()
            Text("APPS IN RESULTS").font(.caption.bold()).foregroundStyle(.secondary)
            ScrollView {
                VStack(alignment:.leading,spacing:10) {
                    ForEach(HistoryStrip(rows:model.records,selected:nil).apps,id:\.self) { name in
                        Button(name,systemImage:"macwindow") { search("app:\"\(name)\"",ask:true) }
                            .lineLimit(1).help(name)
                    }
                }.frame(maxWidth:.infinity,alignment:.leading)
            }
            if model.loading { ProgressView().controlSize(.small) }
            if model.nextCursor != nil && !model.showPins {
                Button("Load more",systemImage:"plus.circle"){ Task { await model.more() } }.disabled(model.loading).quickHelp("Fetch another page of results without clearing the current filters.")
            }
            Divider()
            if let path=model.process?.data_dir {
                Label(URL(fileURLWithPath:path).lastPathComponent,systemImage:"externaldrive").font(.caption.bold()).help(path)
            }
            #if !GUEST_DEMO
            Button("Capture settings",systemImage:"gearshape"){ model.settingsOpen=true }.keyboardShortcut(",").quickHelp("Choose screens, audio, hours and storage. Stop the engine before editing.")
            Button("Guide",systemImage:"book"){ model.guideOpen=true }.quickHelp("Practice six tasks with fictional data or browse the full reference.")
            #endif
        }.buttonStyle(.plain).padding(14).frame(width:176).background(.quaternary.opacity(0.5))
    }
    private var inspector:some View {
        VStack(alignment:.leading,spacing:10) {
            HStack {
                Label("Intelligence",systemImage:"sparkles").font(.headline)
                Spacer()
                Button { expanded=false } label:{Image(systemName:"xmark")}.buttonStyle(.plain).help("Close Intelligence")
            }
            if let row=model.selected {
                Text(row.date.formatted()+" · "+row.app_name).font(.caption).lineLimit(2)
            }
            HStack {
                TextField("Ask your history",text:$prompt).textFieldStyle(.roundedBorder)
                    .onSubmit { search(prompt,ask:true) }
                Button("Ask"){search(prompt,ask:true)}.disabled(prompt.isEmpty).quickHelp("Find matching evidence using local text, app, speaker and time filters.")
            }
            Text("Local evidence · Try a topic, person:Robin or yesterday. Searches the selected dates.")
                .font(.caption).foregroundStyle(.secondary)
            if let question=model.question,!model.showPins {
                Text(question.summary).font(.callout.bold()).lineLimit(2)
            }
            Divider()
            Text(model.showPins ? "Session pins" : "Sources · \(model.records.count) loaded").font(.headline)
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment:.leading,spacing:5) {
                        ForEach(model.strip.rows) { row in
                            Button { model.selection=row.id } label: {
                                VStack(alignment:.leading,spacing:4) {
                                    Text(row.kind=="audio" ? row.channel : row.app_name).font(.callout.bold()).lineLimit(1)
                                    Text(model.highlights.styled(model.evidence[row.id]?.quote ?? row.excerpt(matching:model.searchTerm))).lineLimit(3)
                                    Text(row.date.formatted()).font(.caption).foregroundStyle(.secondary)
                                }.padding(8).frame(maxWidth:.infinity,alignment:.leading)
                                .background(Color.accentColor.opacity(row.id==model.selection ? 0.14 : 0),in:RoundedRectangle(cornerRadius:8))
                                .contentShape(Rectangle())
                            }.buttonStyle(.plain).id(row.id)
                        }
                    }
                }.onChange(of:model.selection,initial:true){_,id in if let id {proxy.scrollTo(id,anchor:.center)}}
            }
        }.padding(14).frame(width:272).background(Color.accentColor.opacity(0.035))
    }
    var body:some View {
        HStack(spacing:0) {
            library
            Divider()
            VStack(spacing:0) {
                if let row=model.selected {
                    GeometryReader { area in
                        RecordDetail(record:row,api:api,model:model,viewport:area.size).id(row.id)
                    }
                    Divider()
                    TimelineStrip(model:model,api:api)
                } else if model.loading {
                    ProgressView("Loading history…").frame(maxHeight:.infinity)
                } else {
                    ContentUnavailableView(model.showPins ? "No session pins" : "No matching history",systemImage:"clock",
                        description:Text(model.showPins ? "Choose All history and pin a moment." : "Choose All history to reset your filters."))
                }
            }.frame(maxWidth:.infinity,maxHeight:.infinity)
            if expanded { Divider(); inspector }
        }.accessibilityIdentifier("history-timeline")
    }
}
