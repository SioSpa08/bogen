import SwiftUI

@main
struct BogenApp: App {
    var body: some Scene {
        WindowGroup {
            HeftAnsicht()
                .ignoresSafeArea()
                .background(Color("Tisch"))
        }
        .commands {
            CommandGroup(replacing: .newItem) { Menue("Neue Seite", "neu", "n") }
            CommandGroup(replacing: .appSettings) { Menue("Einstellungen", "einstellungen", ",") }
            CommandGroup(replacing: .undoRedo) {
                Menue("Rückgängig", "zurueck", "z")
                Menue("Wiederholen", "vor", "z", [.command, .shift])
            }
            CommandGroup(after: .textEditing) { Menue("Suchen", "suchen", "f") }
            CommandGroup(before: .toolbar) {
                Menue("Größer", "groesser", "+")
                Menue("Kleiner", "kleiner", "-")
                Divider()
                Menue("Startseite", "start", "1")
                Menue("Lernecke", "lernen", "2")
                Divider()
            }
            CommandGroup(replacing: .help) {}
        }
    }
}

/// Ein Eintrag in der Menüleiste. Was er tut, weiß das Heft.
private struct Menue: View {
    static let ruf = Notification.Name("bogen-menue")
    private let name: LocalizedStringKey
    private let was: String
    private let taste: KeyEquivalent
    private let dazu: EventModifiers

    init(_ name: LocalizedStringKey, _ was: String, _ taste: KeyEquivalent, _ dazu: EventModifiers = .command) {
        (self.name, self.was, self.taste, self.dazu) = (name, was, taste, dazu)
    }

    var body: some View {
        Button(name) { NotificationCenter.default.post(name: Self.ruf, object: was) }.keyboardShortcut(taste, modifiers: dazu)
    }
}

extension Notification.Name { static let bogenMenue = Menue.ruf }
