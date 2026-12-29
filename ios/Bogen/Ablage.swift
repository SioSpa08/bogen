import UIKit

enum AblageFehler: Error { case name, ort }

/// Jede Seite ist eine eigene Datei in „Dokumente“. Sie ist in der Dateien-App sichtbar und Teil des normalen Geräte-Backups.
final class Ablage {
    private let dokumente: URL = {
        #if DEBUG
        if let test = Pruefung.umgebung["BOGEN_ABLAGE"] { return URL(fileURLWithPath: test, isDirectory: true) }
        #endif
        #if targetEnvironment(macCatalyst)
        // Auf dem Mac nicht mitten in den eigenen Dokumenten ablegen
        return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Bogen", isDirectory: true)
        #else
        return FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        #endif
    }()
    /// Alles nacheinander, damit eine spätere Fassung nie von einer früheren überschrieben wird.
    private let reihe = DispatchQueue(label: "bogen.ablage", qos: .userInitiated)

    private func ordner(_ ort: String) throws -> URL {
        guard let name = ["seiten": "Seiten", "sachen": "Sachen", "sicherungen": "Sicherungen"][ort] else { throw AblageFehler.ort }
        let o = dokumente.appendingPathComponent(name, isDirectory: true)
        try FileManager.default.createDirectory(at: o, withIntermediateDirectories: true)
        return o
    }

    /// Kennungen bestehen nur aus Buchstaben, Ziffern, Punkt und Strich. So kommt nichts aus dem Ordner heraus.
    private func datei(_ ort: String, _ id: String) throws -> URL {
        guard id.range(of: "^[A-Za-z0-9_][A-Za-z0-9_.-]{0,119}$", options: .regularExpression) != nil else { throw AblageFehler.name }
        return try ordner(ort).appendingPathComponent(id + ".json")
    }

    private func fuehreAus<T>(_ tu: @escaping () throws -> T, _ fertig: @escaping (Result<T, Error>) -> Void) {
        // Auch wenn man die App gerade verlässt, wird der letzte Strich noch geschrieben
        let zeit = UIApplication.shared.beginBackgroundTask()
        reihe.async {
            let ergebnis = Result { try tu() }
            DispatchQueue.main.async {
                fertig(ergebnis)
                UIApplication.shared.endBackgroundTask(zeit)
            }
        }
    }

    func alle(_ ort: String, _ fertig: @escaping (Result<[String], Error>) -> Void) {
        fuehreAus({
            try FileManager.default.contentsOfDirectory(at: self.ordner(ort), includingPropertiesForKeys: nil)
                .filter { $0.pathExtension == "json" }
                .compactMap { try? String(contentsOf: $0, encoding: .utf8) }
        }, fertig)
    }

    func hole(_ ort: String, _ id: String, _ fertig: @escaping (Result<String?, Error>) -> Void) {
        fuehreAus({
            let d = try self.datei(ort, id)
            return FileManager.default.fileExists(atPath: d.path) ? try String(contentsOf: d, encoding: .utf8) : nil
        }, fertig)
    }

    func leg(_ ort: String, _ id: String, _ text: String, _ fertig: @escaping (Result<Void, Error>) -> Void) {
        fuehreAus({ try Data(text.utf8).write(to: self.datei(ort, id), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }, fertig)
    }

    func weg(_ ort: String, _ id: String, _ fertig: @escaping (Result<Void, Error>) -> Void) {
        fuehreAus({
            let d = try self.datei(ort, id)
            if FileManager.default.fileExists(atPath: d.path) { try FileManager.default.removeItem(at: d) }
        }, fertig)
    }
}
