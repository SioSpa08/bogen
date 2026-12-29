import CryptoKit
import Network
import UIKit

/// Eine Verbindung, die ganze Nachrichten überträgt: vier Byte Länge, dann der Inhalt.
final class Draht {
    private let v: NWConnection
    /// Eine Seite mit vielen Fotos hat ein paar MB. Alles darüber ist kein Bogen
    private let hoechstens: Int
    var nachricht: (Data) -> Void = { _ in }
    var bereit: () -> Void = {}
    var zu: () -> Void = {}
    private var geschlossen = false
    private var steht = false
    /// Eine laufende Verbindung hält sich selbst am Leben, bis sie zu ist.
    private var ich: Draht?

    init(_ v: NWConnection, hoechstens: Int) {
        self.v = v
        self.hoechstens = hoechstens
    }

    func start() {
        ich = self
        v.stateUpdateHandler = { [weak self] stand in
            switch stand {
            case .ready:
                self?.steht = true
                self?.bereit()
                self?.lies()
            case .failed, .cancelled, .waiting: self?.schliesse()
            default: break
            }
        }
        v.start(queue: .main)
        // Das andere Gerät kann schon weg sein, obwohl sein Name noch im Netz steht
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in if self?.steht == false { self?.schliesse() } }
    }

    func schliesse() {
        guard !geschlossen else { return }
        geschlossen = true
        v.cancel()
        zu()
        ich = nil
    }

    func sende(_ d: Data, _ fertig: @escaping (Bool) -> Void = { _ in }) {
        guard !geschlossen else { return fertig(false) }
        var laenge = UInt32(d.count).bigEndian
        v.send(content: Data(bytes: &laenge, count: 4) + d, completion: .contentProcessed { fertig($0 == nil) })
    }

    private func lies() {
        hole(4) { [weak self] kopf in
            let laenge = kopf.reduce(0) { $0 << 8 | Int($1) }
            guard let self, laenge > 0, laenge <= hoechstens else { self?.schliesse(); return }
            hole(laenge) { [weak self] d in
                self?.nachricht(d)
                self?.lies()
            }
        }
    }

    private func hole(_ n: Int, _ da: @escaping (Data) -> Void) {
        v.receive(minimumIncompleteLength: n, maximumLength: n) { [weak self] d, _, _, fehler in
            guard fehler == nil, let d, d.count == n else { self?.schliesse(); return }
            da(d)
        }
    }
}

/// Findet das zweite Gerät im selben WLAN. Ein Gerät horcht, das andere ruft an. Die kleinere Kennung ruft an.
final class Nachbar {
    private var horcher: NWListener?
    private var sucher: NWBrowser?
    private let ich: String
    private let art: String
    private let hoechstens: Int
    private let regeln: () -> NWParameters
    private let sucht: (String) -> Bool
    private var gefunden: [NWEndpoint] = []
    private var nr = 0
    var verboten: () -> Void = {}
    var draht: (Draht, _ gerufen: Bool) -> Void = { _, _ in }

    init(ich: String, art: String, hoechstens: Int, regeln: @escaping () -> NWParameters, sucht: @escaping (String) -> Bool) {
        self.ich = ich
        self.art = art
        self.hoechstens = hoechstens
        self.regeln = regeln
        self.sucht = sucht
    }

    func start() {
        horcher = try? NWListener(using: regeln())
        horcher?.service = NWListener.Service(name: ich, type: art)
        horcher?.newConnectionHandler = { [weak self] v in
            guard let self else { return v.cancel() }
            draht(Draht(v, hoechstens: hoechstens), false)
        }
        horcher?.stateUpdateHandler = { [weak self] in if case .waiting(let f) = $0 { self?.pruefe(f) } }
        horcher?.start(queue: .main)
        sucher = NWBrowser(for: .bonjour(type: art, domain: nil), using: NWParameters())
        sucher?.stateUpdateHandler = { [weak self] in if case .waiting(let f) = $0 { self?.pruefe(f) } }
        sucher?.browseResultsChangedHandler = { [weak self] alle, _ in
            guard let self else { return }
            gefunden = alle.map(\.endpoint).filter {
                guard case .service(let name, _, _, _) = $0 else { return false }
                return self.ich < name && self.sucht(name)
            }
            rufeAn()
        }
        sucher?.start(queue: .main)
    }

    /// Ruft das gefundene Gerät an. Nach einem Abriss einfach noch einmal.
    func rufeAn() {
        guard !gefunden.isEmpty else { return }
        nr += 1
        draht(Draht(NWConnection(to: gefunden[nr % gefunden.count], using: regeln()), hoechstens: hoechstens), true)
    }

    func aus() {
        horcher?.cancel()
        sucher?.cancel()
        (horcher, sucher, gefunden) = (nil, nil, [])
    }

    private func pruefe(_ f: NWError) {
        if case .dns(let nr) = f, nr == -65570 { verboten() }
    }
}

struct Partner: Codable {
    var ich: String
    var id: String
    var name: String
    var schluessel: Data
}

/// Koppelt zwei Geräte und hält danach eine verschlüsselte Leitung zwischen ihnen offen. Was darüber geht, entscheidet das Heft.
@MainActor final class Leitung {
    /// Meldet dem Heft, was passiert.
    var melde: (_ was: String, _ wert: String) -> Void = { _, _ in }
    private(set) var partner: Partner?
    private var nachbar: Nachbar?
    private var draht: Draht?
    private var kopplung: Kopplung?
    private var wach = false

    /// Der Schlüssel liegt im Bereich der App, den man in „Dateien“ nicht sieht. Er kommt in kein Backup.
    private let ort: URL = {
        #if DEBUG
        if let test = Pruefung.umgebung["BOGEN_ABLAGE"] { return URL(fileURLWithPath: test).appendingPathComponent("partner.json") }
        #endif
        return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("partner.json")
    }()

    init() {
        partner = (try? Data(contentsOf: ort)).flatMap { try? JSONDecoder().decode(Partner.self, from: $0) }
        let post = NotificationCenter.default
        post.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in MainActor.assumeIsolated { self?.schlafe() } }
        post.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in MainActor.assumeIsolated { if self?.wach == true { self?.starte() } } }
    }

    private func merke(_ p: Partner?) {
        partner = p
        guard let p, let daten = try? JSONEncoder().encode(p) else {
            try? FileManager.default.removeItem(at: ort)
            return
        }
        try? FileManager.default.createDirectory(at: ort.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? daten.write(to: ort, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: ort.path)
        var hier = ort
        var werte = URLResourceValues()
        werte.isExcludedFromBackup = true
        try? hier.setResourceValues(werte)
    }

    // MARK: Abgleich

    /// Das Heft ist bereit, vielleicht zum zweiten Mal. Dann beginnt alles von vorn.
    func beginne() -> [String: String]? {
        schlafe()
        starte()
        return partner.map { ["id": $0.id, "name": $0.name] }
    }

    /// Erst wenn ein Partner da ist, wird das Netz überhaupt benutzt.
    private func starte() {
        wach = true
        guard let p = partner, nachbar == nil, kopplung == nil else { return }
        let n = Nachbar(ich: p.ich, art: "_bogen._tcp", hoechstens: 200_000_000, regeln: { Self.verschluesselt(p.schluessel) }, sucht: { $0.hasPrefix(p.id) })
        n.draht = { [weak self] d, gerufen in MainActor.assumeIsolated { self?.nimm(d, gerufen) } }
        nachbar = n
        n.start()
    }

    private func nimm(_ d: Draht, _ gerufen: Bool) {
        if gerufen, draht != nil { return }
        var steht = false
        if gerufen { draht = d }
        d.bereit = { [weak self] in
            // Erst jetzt ist sicher, dass die Gegenseite den Schlüssel kennt
            steht = true
            if !gerufen {
                let alt = self?.draht
                self?.draht = d
                alt?.schliesse()
            }
            self?.melde("verbunden", self?.partner?.name ?? "")
        }
        d.nachricht = { [weak self] in self?.melde("post", String(decoding: $0, as: UTF8.self)) }
        d.zu = { [weak self] in
            guard let self, draht === d else { return }
            draht = nil
            if steht { melde("getrennt", "") }
            guard nachbar != nil else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
                if self?.draht == nil { self?.nachbar?.rufeAn() }
            }
        }
        d.start()
    }

    func sende(_ text: String, _ fertig: @escaping (Bool) -> Void) {
        guard let draht else { return fertig(false) }
        draht.sende(Data(text.utf8), fertig)
    }

    func schlafe() {
        nachbar?.aus()
        nachbar = nil
        draht?.schliesse()
        draht = nil
        kopplung?.beende()
        kopplung = nil
    }

    func trenne() {
        merke(nil)
        schlafe()
    }

    private static func tcp() -> NWProtocolTCP.Options {
        let t = NWProtocolTCP.Options()
        t.noDelay = true
        t.enableKeepalive = true
        t.keepaliveIdle = 5
        t.keepaliveInterval = 3
        t.keepaliveCount = 3
        return t
    }

    /// TLS mit dem gemeinsamen Schlüssel aus der Kopplung. Ohne ihn kommt keine Verbindung zustande, auch nicht mit einem gültigen Zertifikat.
    private static func verschluesselt(_ schluessel: Data) -> NWParameters {
        let tls = NWProtocolTLS.Options()
        let k = schluessel.withUnsafeBytes { DispatchData(bytes: $0) }
        let name = Data("bogen".utf8).withUnsafeBytes { DispatchData(bytes: $0) }
        sec_protocol_options_add_pre_shared_key(tls.securityProtocolOptions, k as __DispatchData, name as __DispatchData)
        sec_protocol_options_append_tls_ciphersuite(tls.securityProtocolOptions, tls_ciphersuite_t(rawValue: UInt16(TLS_PSK_WITH_AES_128_GCM_SHA256))!)
        sec_protocol_options_set_min_tls_protocol_version(tls.securityProtocolOptions, .TLSv12)
        sec_protocol_options_set_max_tls_protocol_version(tls.securityProtocolOptions, .TLSv12)
        sec_protocol_options_set_verify_block(tls.securityProtocolOptions, { _, _, fertig in fertig(false) }, .main)
        return NWParameters(tls: tls, tcp: tcp())
    }

    // MARK: Koppeln

    func koppeln() {
        schlafe()
        let ich = (0 ..< 8).map { _ in String(format: "%02x", UInt8.random(in: 0 ... 255)) }.joined()
        // Vor der Kopplung kann jeder im WLAN anrufen. Eine Karte ist keine 300 Byte lang, mehr nimmt sie nicht an
        let n = Nachbar(ich: ich, art: "_bogen-neu._tcp", hoechstens: 4096, regeln: { NWParameters(tls: nil, tcp: Self.tcp()) }, sucht: { _ in true })
        let k = Kopplung(ich: ich, nachbar: n)
        kopplung = k
        n.verboten = { [weak self] in self?.melde("koppeln-aus", "verboten") }
        k.zahl = { [weak self] zahl, _ in self?.melde("zahl", zahl) }
        k.aus = { [weak self] in
            self?.koppelnAus()
            self?.melde("koppeln-aus", "")
        }
        k.fertig = { [weak self] p in
            self?.merke(p)
            self?.melde("gekoppelt", p.name)
            // Die letzte Bestätigung soll noch ankommen
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
                self?.koppelnAus()
                self?.starte()
            }
        }
        n.start()
    }

    func zahlStimmt() { kopplung?.stimmt() }

    func koppelnAus() {
        let k = kopplung
        kopplung = nil
        k?.beende()
        if wach, partner != nil, UIApplication.shared.applicationState != .background { starte() }
    }
}

/// Beide Geräte tauschen öffentliche Schlüssel und zeigen danach dieselbe Zahl. Stimmt sie überein, hat niemand dazwischen mitgemischt.
/// Das anrufende Gerät legt sich vorher mit einer Prüfsumme fest. So lässt sich die Zahl nicht hinterher passend machen.
@MainActor final class Kopplung {
    private struct Karte: Codable {
        var p: Data
        var n: Data
        var id: String
        var name: String
    }

    var zahl: (_ zahl: String, _ name: String) -> Void = { _, _ in }
    var fertig: (Partner) -> Void = { _ in }
    var aus: () -> Void = {}
    private let ich: String
    private let nachbar: Nachbar
    private let geheim = Curve25519.KeyAgreement.PrivateKey()
    private var draht: Draht?
    private var verlauf: [Data] = []
    private var partner: Partner?
    private var gerufen = false
    private var ja = (hier: false, dort: false)
    private var vorbei = false

    init(ich: String, nachbar: Nachbar) {
        self.ich = ich
        self.nachbar = nachbar
        nachbar.draht = { [weak self] d, gerufen in MainActor.assumeIsolated { self?.nimm(d, gerufen) } }
    }

    private func nimm(_ d: Draht, _ gerufen: Bool) {
        guard draht == nil, !vorbei else { return }
        draht = d
        self.gerufen = gerufen
        let meine = karte()
        d.bereit = { if gerufen { d.sende(Data(SHA256.hash(data: meine))) } }
        d.nachricht = { [weak self] in self?.lies($0, meine) }
        d.zu = { [weak self] in
            guard let self, draht === d, !vorbei else { return }
            draht = nil
            // Noch keine Zahl gezeigt: einfach weiter suchen
            if partner != nil { aus() } else {
                verlauf = []
                DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in if self?.draht == nil { self?.nachbar.rufeAn() } }
            }
        }
        d.start()
    }

    private func karte() -> Data {
        let zufall = SymmetricKey(size: .bits256).withUnsafeBytes { Data($0) }
        return try! JSONEncoder().encode(Karte(p: geheim.publicKey.rawRepresentation, n: zufall, id: ich, name: UIDevice.current.name))
    }

    private func lies(_ d: Data, _ meine: Data) {
        if let partner {
            // Bestätigung der Gegenseite, nur mit demselben Schlüssel möglich
            guard HMAC<SHA256>.isValidAuthenticationCode(d, authenticating: Data((gerufen ? "b" : "a").utf8), using: SymmetricKey(data: partner.schluessel)) else { return brichAb() }
            ja.dort = true
            pruefeEnde()
            return
        }
        verlauf.append(d)
        if gerufen {
            // Festgelegt, dann die Karte der Gegenseite bekommen: jetzt die eigene zeigen
            draht?.sende(meine)
            rechne(seine: d, verlauf: Data(SHA256.hash(data: meine)) + d + meine)
        } else if verlauf.count == 1 {
            draht?.sende(meine)
        } else {
            guard Data(SHA256.hash(data: d)) == verlauf[0] else { return brichAb() }
            rechne(seine: d, verlauf: verlauf[0] + meine + d)
        }
    }

    private func rechne(seine: Data, verlauf: Data) {
        guard let k = try? JSONDecoder().decode(Karte.self, from: seine), k.id != ich,
              let p = try? Curve25519.KeyAgreement.PublicKey(rawRepresentation: k.p),
              let gemeinsam = try? geheim.sharedSecretFromKeyAgreement(with: p) else { return brichAb() }
        let schluessel = gemeinsam.hkdfDerivedSymmetricKey(using: SHA256.self, salt: Data(SHA256.hash(data: verlauf)), sharedInfo: Data("bogen abgleich".utf8), outputByteCount: 32)
        partner = Partner(ich: ich, id: k.id, name: String(k.name.prefix(60)), schluessel: schluessel.withUnsafeBytes { Data($0) })
        let summe = SHA256.hash(data: Data("bogen zahl".utf8) + verlauf).prefix(8).reduce(UInt64(0)) { $0 << 8 | UInt64($1) }
        zahl(String(format: "%06llu", summe % 1_000_000), k.name)
    }

    func stimmt() {
        guard let partner, !ja.hier else { return }
        ja.hier = true
        draht?.sende(Data(HMAC<SHA256>.authenticationCode(for: Data((gerufen ? "a" : "b").utf8), using: SymmetricKey(data: partner.schluessel))))
        pruefeEnde()
    }

    private func pruefeEnde() {
        guard ja.hier, ja.dort, !vorbei, let partner else { return }
        vorbei = true
        fertig(partner)
    }

    private func brichAb() {
        guard !vorbei else { return }
        vorbei = true
        aus()
    }

    func beende() {
        vorbei = true
        nachbar.aus()
        draht?.schliesse()
        draht = nil
    }
}
