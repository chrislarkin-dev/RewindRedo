import SwiftUI

@MainActor final class QuickHelp: ObservableObject {
    static let shared = QuickHelp()
    @Published var enabled = false { didSet { dismiss() } }
    @Published var tip: String?
    private var current: String?
    private var pending: Task<Void,Never>?
    func hover(_ text:String, _ inside:Bool) {
        guard enabled else { return }
        if !inside { if current == text { dismiss() }; return }
        dismiss()
        current = text
        pending = Task {
            do { try await Task.sleep(for:.milliseconds(140)) } catch { return }
            tip = text
        }
    }
    func dismiss() { pending?.cancel(); pending=nil; tip=nil; current=nil }
}
struct HelpSwitch: View {
    @ObservedObject private var help = QuickHelp.shared
    var body: some View {
        Toggle(isOn:$help.enabled) {
            Label(help.enabled ? "Help on" : "Help",systemImage:"questionmark.circle")
        }.toggleStyle(.button).tint(.teal)
         .quickHelp("Point to a control for an explanation. Open Guide for six practice walkthroughs.")
    }
}
private struct HelpCard: View {
    @ObservedObject private var help = QuickHelp.shared
    var body: some View {
        if let text = help.tip {
            VStack(alignment:.leading,spacing:6) {
                Label("Quick help",systemImage:"lightbulb.fill").font(.headline).foregroundStyle(Color.mint)
                Text(text).font(.body).foregroundStyle(Color.white).fixedSize(horizontal:false,vertical:true)
            }.padding(16).frame(width:302,alignment:.leading)
            .background(Color(red:0.07,green:0.18,blue:0.22),in:RoundedRectangle(cornerRadius:15))
            .shadow(color:.black.opacity(0.24),radius:10,y:4).padding(16)
            .allowsHitTesting(false)
        }
    }
}
extension View {
    @MainActor func quickHelp(_ text:String) -> some View {
        onHover { QuickHelp.shared.hover(text,$0) }
            .onDisappear { QuickHelp.shared.hover(text,false) }
            .accessibilityHint(Text(text))
    }
    @MainActor func helpLayer() -> some View {
        overlay(alignment:.bottomTrailing) { HelpCard() }
    }
}
