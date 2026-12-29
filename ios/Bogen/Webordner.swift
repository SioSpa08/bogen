import UniformTypeIdentifiers
import WebKit

/// Liefert das Heft aus der App selbst aus. Dadurch läuft alles ohne Internet.
final class Webordner: NSObject, WKURLSchemeHandler {
    static let schema = "bogen"
    static let start = URL(string: "bogen://app/index.html")!

    private let wurzel = Bundle.main.resourceURL!.appendingPathComponent("dist", isDirectory: true).standardizedFileURL

    func webView(_ webView: WKWebView, start aufgabe: any WKURLSchemeTask) {
        guard let adresse = aufgabe.request.url else { return }
        let pfad = adresse.path.isEmpty || adresse.path == "/" ? "/index.html" : adresse.path
        let datei = wurzel.appendingPathComponent(String(pfad.dropFirst())).standardizedFileURL
        guard datei.path.hasPrefix(wurzel.path + "/"), let daten = try? Data(contentsOf: datei) else {
            antworte(aufgabe, adresse, 404, "text/plain", Data())
            return
        }
        antworte(aufgabe, adresse, 200, art(datei.pathExtension), daten)
    }

    func webView(_ webView: WKWebView, stop aufgabe: any WKURLSchemeTask) {}

    private func antworte(_ aufgabe: any WKURLSchemeTask, _ adresse: URL, _ status: Int, _ art: String, _ daten: Data) {
        let kopf = ["Content-Type": art, "Content-Length": String(daten.count), "Cache-Control": "no-cache"]
        aufgabe.didReceive(HTTPURLResponse(url: adresse, statusCode: status, httpVersion: "HTTP/1.1", headerFields: kopf)!)
        aufgabe.didReceive(daten)
        aufgabe.didFinish()
    }

    /// Module laden nur mit der richtigen Art, deshalb stehen die wichtigen hier fest.
    private func art(_ endung: String) -> String {
        switch endung {
        case "html": "text/html; charset=utf-8"
        case "js", "mjs": "text/javascript; charset=utf-8"
        case "css": "text/css; charset=utf-8"
        case "json", "webmanifest": "application/json; charset=utf-8"
        case "svg": "image/svg+xml"
        case "woff2": "font/woff2"
        default: UTType(filenameExtension: endung)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
