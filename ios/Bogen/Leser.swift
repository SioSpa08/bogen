import CoreGraphics
import Foundation
import PDFKit
import UIKit
import Vision

/// Liest Handschrift auf dem Gerät, ganz ohne Internet. Der Text dient nur zum Suchen und Vergleichen.
enum Leser {
    private static let schlange = DispatchQueue(label: "leser", qos: .userInitiated)

    /// Beim allerersten Mal bereitet das iPad sein Lesemodell vor, das kann dauern. Das passiert deshalb schon beim Start.
    static func waermeVor() {
        schlange.asyncAfter(deadline: .now() + 3) {
            let auftrag = VNRecognizeTextRequest()
            auftrag.recognitionLevel = .accurate
            auftrag.recognitionLanguages = ["de-DE", "en-US"]
            guard let flaeche = CGContext(data: nil, width: 64, height: 32, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0) else { return }
            flaeche.setFillColor(gray: 1, alpha: 1)
            flaeche.fill(CGRect(x: 0, y: 0, width: 64, height: 32))
            if let bild = flaeche.makeImage() { try? VNImageRequestHandler(cgImage: bild).perform([auftrag]) }
        }
    }

    /// Macht aus jedem Blatt einer PDF ein Bild auf weißem Papier. Ohne lesbare Seite bleibt die Liste leer.
    static func bilder(ausPdf daten: Data, breite: CGFloat, hoechstens: Int, _ fertig: @escaping ([String]) -> Void) {
        schlange.async {
            var bilder: [String] = []
            if let pdf = PDFDocument(data: daten), !pdf.isLocked {
                for nr in 0 ..< min(pdf.pageCount, hoechstens) {
                    autoreleasepool {
                        guard let seite = pdf.page(at: nr) else { return }
                        let mass = seite.bounds(for: .cropBox)
                        let quer = seite.rotation % 180 != 0
                        let groesse = quer ? CGSize(width: mass.height, height: mass.width) : mass.size
                        guard groesse.width > 0, groesse.height > 0 else { return }
                        let faktor = min(breite / groesse.width, breite * 1.5 / groesse.height)
                        let bild = seite.thumbnail(of: CGSize(width: groesse.width * faktor, height: groesse.height * faktor), for: .cropBox)
                        let format = UIGraphicsImageRendererFormat()
                        format.scale = 1
                        format.opaque = true
                        let jpeg = UIGraphicsImageRenderer(size: bild.size, format: format).jpegData(withCompressionQuality: 0.88) { flaeche in
                            UIColor.white.setFill()
                            flaeche.fill(CGRect(origin: .zero, size: bild.size))
                            bild.draw(at: .zero)
                        }
                        bilder.append(jpeg.base64EncodedString())
                    }
                }
            }
            DispatchQueue.main.async { fertig(bilder) }
        }
    }

    /// Zurück kommen die Zeilen von oben nach unten. Klappt es nicht, ist die Liste leer.
    static func lies(_ bild: Data, worte: [String], sprache: String, _ fertig: @escaping ([String]) -> Void) {
        schlange.async {
            let auftrag = VNRecognizeTextRequest()
            auftrag.recognitionLevel = .accurate
            auftrag.recognitionLanguages = sprache == "en" ? ["en-US", "de-DE"] : ["de-DE", "en-US"]
            auftrag.usesLanguageCorrection = true
            auftrag.customWords = worte
            var zeilen: [String] = []
            if (try? VNImageRequestHandler(data: bild).perform([auftrag])) != nil {
                zeilen = (auftrag.results ?? [])
                    .sorted { $0.boundingBox.midY > $1.boundingBox.midY }
                    .compactMap { $0.topCandidates(1).first?.string }
            }
            DispatchQueue.main.async { fertig(zeilen) }
        }
    }
}
