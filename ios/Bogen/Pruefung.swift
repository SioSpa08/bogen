#if DEBUG
import WebKit

/// Nur zum Testen: führt ein Skript im Heft aus, schreibt Antwort und Bild in Dateien und beendet die App.
/// BOGEN_PRUEFUNG = Skript, BOGEN_ERGEBNIS = Ordner für das Ergebnis, BOGEN_ABLAGE = Ordner für die Testdaten.
enum Pruefung {
    static let umgebung = ProcessInfo.processInfo.environment

    @MainActor static func starte(_ heft: WKWebView) {
        guard let skript = umgebung["BOGEN_PRUEFUNG"], let ziel = umgebung["BOGEN_ERGEBNIS"], let text = try? String(contentsOfFile: skript, encoding: .utf8) else { return }
        Task { @MainActor in
            var antwort: String
            do { antwort = String(describing: try await heft.callAsyncJavaScript(text, contentWorld: .page) ?? "nichts") } catch { antwort = "FEHLER \(error)" }
            try? antwort.write(toFile: ziel + "/antwort.txt", atomically: true, encoding: .utf8)
            if let bild = try? await heft.takeSnapshot(configuration: nil) { try? bild.pngData()?.write(to: URL(fileURLWithPath: ziel + "/bild.png")) }
            exit(0)
        }
    }
}
#endif
