import SwiftUI
import WebKit

struct HeftAnsicht: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> HeftSteuerung { HeftSteuerung() }
    func updateUIViewController(_ steuerung: HeftSteuerung, context: Context) {}
}

/// Zeigt das Heft und reicht durch, was nur das iPad kann: Dateien, Teilen, Apple Pencil und fühlbares Einrasten.
final class HeftSteuerung: UIViewController {
    private let ablage = Ablage()
    private let leitung = Leitung()
    private var heft: WKWebView!
    private lazy var tick = UISelectionFeedbackGenerator()
    private lazy var hinweis = UINotificationFeedbackGenerator()
    #if !targetEnvironment(macCatalyst)
    /// Spürbar im Apple Pencil Pro
    private lazy var stiftTick = UICanvasFeedbackGenerator(view: heft)
    #endif

    override func viewDidLoad() {
        super.viewDidLoad()
        let plan = WKWebViewConfiguration()
        plan.setURLSchemeHandler(Webordner(), forURLScheme: Webordner.schema)
        plan.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "bogen")
        // Die Seite selbst sieht nur die Sprache der App, nicht die des iPads
        let sprache = (Locale.preferredLanguages.first ?? "de").filter { $0.isLetter || $0 == "-" }
        plan.userContentController.addUserScript(WKUserScript(source: "window.bogenGeraet = '\(sprache)'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        heft = WKWebView(frame: view.bounds, configuration: plan)
        heft.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        heft.isOpaque = false
        heft.backgroundColor = UIColor(named: "Tisch")
        heft.scrollView.backgroundColor = UIColor(named: "Tisch")
        heft.scrollView.bounces = false
        heft.scrollView.contentInsetAdjustmentBehavior = .never
        heft.allowsLinkPreview = false
        heft.navigationDelegate = self
        heft.uiDelegate = self
        #if DEBUG
        heft.isInspectable = true
        #endif
        view.addSubview(heft)
        leitung.melde = { [weak self] was, wert in
            self?.heft.callAsyncJavaScript("window.bogenAbgleich?.(was, wert)", arguments: ["was": was, "wert": wert], in: nil, in: .page)
        }
        heft.addInteraction(UIPencilInteraction(delegate: self))
        NotificationCenter.default.addObserver(forName: .bogenMenue, object: nil, queue: .main) { [weak self] n in
            MainActor.assumeIsolated { _ = self?.heft.callAsyncJavaScript("window.bogenMenue?.(was)", arguments: ["was": n.object as? String ?? ""], in: nil, in: .page) }
        }
        heft.load(URLRequest(url: Webordner.start))
        Leser.waermeVor()
    }

    #if targetEnvironment(macCatalyst)
    /// Auf dem Mac reicht das Heft bis unter die Knöpfe des Fensters.
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard let fenster = view.window?.windowScene else { return }
        fenster.sizeRestrictions?.minimumSize = CGSize(width: 900, height: 640)
        fenster.titlebar?.titleVisibility = .hidden
        fenster.titlebar?.toolbar = nil
    }
    #endif

    /// Nichts soll nach Browser aussehen: Verweise lassen sich nicht wegziehen, die Oberfläche nicht als Ganzes vergrößern.
    private func alsApp(_ heft: WKWebView) {
        heft.scrollView.pinchGestureRecognizer?.isEnabled = false
        for teil in heft.scrollView.subviews {
            for i in teil.interactions where i is UIDragInteraction { teil.removeInteraction(i) }
        }
    }

    /// Langes Drücken auf einen Verweis öffnet kein Browser-Menü.
    func webView(_ webView: WKWebView, contextMenuConfigurationFor element: WKContextMenuElementInfo) async -> UIContextMenuConfiguration? { nil }

    private func stift() {
        guard UIPencilInteraction.preferredTapAction != .ignore else { return }
        heft.evaluateJavaScript("window.dispatchEvent(new Event('bogen-stift'))")
    }

    private func spuere(_ was: String) {
        switch was {
        case "fertig":
            hinweis.notificationOccurred(.success)
        case "fehler":
            hinweis.notificationOccurred(.error)
        default:
            tick.selectionChanged()
            #if !targetEnvironment(macCatalyst)
            stiftTick.alignmentOccurred(at: view.center)
            #endif
        }
    }

    /// Öffnet das Teilen-Menü mit einer Datei, zum Beispiel für das PDF oder die Sicherung.
    private func teile(_ name: String, _ daten: Data, _ fertig: @escaping (String?) -> Void) {
        let sauber = name.replacingOccurrences(of: "/", with: " ")
        let ort = FileManager.default.temporaryDirectory.appendingPathComponent(sauber)
        do { try daten.write(to: ort, options: .atomic) } catch {
            fertig("Datei")
            return
        }
        let blatt = UIActivityViewController(activityItems: [ort], applicationActivities: nil)
        blatt.popoverPresentationController?.sourceView = view
        blatt.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.safeAreaInsets.top + 56, width: 1, height: 1)
        blatt.completionWithItemsHandler = { _, _, _, _ in
            try? FileManager.default.removeItem(at: ort)
            fertig(nil)
        }
        present(blatt, animated: true)
    }
}

extension HeftSteuerung: WKScriptMessageHandlerWithReply {
    func userContentController(_ steuerung: WKUserContentController, didReceive nachricht: WKScriptMessage, replyHandler antworte: @escaping (Any?, String?) -> Void) {
        guard nachricht.frameInfo.request.url?.scheme == Webordner.schema, let d = nachricht.body as? [String: Any], let tun = d["tun"] as? String else {
            antworte(nil, "Unbekannt")
            return
        }
        let (ort, id) = (d["ort"] as? String ?? "", d["id"] as? String ?? "")
        func melde<T>(_ e: Result<T, Error>, _ wert: (T) -> Any?) {
            switch e {
            case .success(let w): antworte(wert(w) ?? NSNull(), nil)
            case .failure(let f): antworte(nil, String(describing: f))
            }
        }
        switch tun {
        case "alle": ablage.alle(ort) { melde($0) { $0 } }
        case "hole": ablage.hole(ort, id) { melde($0) { $0 } }
        case "leg": ablage.leg(ort, id, d["text"] as? String ?? "") { melde($0) { _ in nil } }
        case "weg": ablage.weg(ort, id) { melde($0) { _ in nil } }
        case "abgleich": antworte(leitung.beginne() ?? NSNull(), nil)
        case "partner": antworte(leitung.partner.map { ["id": $0.id, "name": $0.name] } ?? NSNull(), nil)
        case "sende": leitung.sende(d["text"] as? String ?? "") { antworte(NSNull(), $0 ? nil : "Getrennt") }
        case "koppeln", "zahl-stimmt", "koppeln-aus", "trenne":
            switch tun {
            case "koppeln": leitung.koppeln()
            case "zahl-stimmt": leitung.zahlStimmt()
            case "koppeln-aus": leitung.koppelnAus()
            default: leitung.trenne()
            }
            antworte(NSNull(), nil)
        case "spuere":
            spuere(d["was"] as? String ?? "tick")
            antworte(NSNull(), nil)
        case "lies":
            guard let bild = Data(base64Encoded: d["bild"] as? String ?? "") else {
                antworte(nil, "Bild")
                return
            }
            Leser.lies(bild, worte: d["worte"] as? [String] ?? [], sprache: d["sprache"] as? String ?? "de") { antworte($0, nil) }
        case "pdf":
            guard let daten = Data(base64Encoded: d["daten"] as? String ?? "") else {
                antworte(nil, "Datei")
                return
            }
            Leser.bilder(ausPdf: daten, breite: CGFloat(d["breite"] as? Double ?? 1800), hoechstens: d["seiten"] as? Int ?? 12) { antworte($0, $0.isEmpty ? "PDF" : nil) }
        case "teile":
            guard let name = d["name"] as? String, let daten = Data(base64Encoded: d["daten"] as? String ?? "") else {
                antworte(nil, "Datei")
                return
            }
            teile(name, daten) { antworte(NSNull(), $0) }
        default: antworte(nil, "Unbekannt")
        }
    }
}

extension HeftSteuerung: WKNavigationDelegate, WKUIDelegate {
    /// Die App verlässt ihr eigenes Heft nie.
    func webView(_ webView: WKWebView, decidePolicyFor aktion: WKNavigationAction) async -> WKNavigationActionPolicy {
        aktion.request.url?.scheme == Webordner.schema ? .allow : .cancel
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        alsApp(webView)
        #if DEBUG
        Pruefung.starte(webView)
        #endif
    }

    /// Braucht das iPad dringend Speicher, beendet es die Anzeige. Gesichert ist alles, also einfach neu laden.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage text: String, initiatedByFrame rahmen: WKFrameInfo, completionHandler fertig: @escaping (Bool) -> Void) {
        let frage = UIAlertController(title: nil, message: text, preferredStyle: .alert)
        frage.addAction(UIAlertAction(title: String(localized: "Abbrechen"), style: .cancel) { _ in fertig(false) })
        frage.addAction(UIAlertAction(title: String(localized: "Löschen"), style: .destructive) { _ in fertig(true) })
        present(frage, animated: true)
    }
}

extension HeftSteuerung: UIPencilInteractionDelegate {
    func pencilInteraction(_ interaktion: UIPencilInteraction, didReceiveTap tipp: UIPencilInteraction.Tap) { stift() }
    func pencilInteraction(_ interaktion: UIPencilInteraction, didReceiveSqueeze druck: UIPencilInteraction.Squeeze) {
        if druck.phase == .ended { stift() }
    }
}
