[![Bogen](seite/bilder/banner-de.svg)](https://siospa08.github.io/bogen/)

[English](README.md)

**Das Heft, das dich abfragt.** Du schreibst mit dem Stift mit, deckst zu, was du können willst, und holst es aus dem Kopf zurück. Für iPad, Mac und den Browser. Kostenlos, ohne Konto, läuft ohne Internet.

**[Im Browser öffnen](https://siospa08.github.io/bogen/app/)** &nbsp;&nbsp; [Für iPad und Mac laden](https://github.com/SioSpa08/bogen/releases/latest) &nbsp;&nbsp; [So sieht es aus](https://siospa08.github.io/bogen/)

<table>
<tr>
<td width="50%" valign="top"><img src="seite/bilder/seite-de.webp" alt="Mitschrift über stehende Wellen"><br><b>Schreiben</b><br>Deine Schrift, nur leserlicher. Farbe, Dicke und Papier stellst du dir selbst ein, und mit einer Tastatur tippst du einfach los.</td>
<td width="50%" valign="top"><img src="seite/bilder/zettel-de.webp" alt="Lernzettel mit zugedeckter Antwort"><br><b>Zudecken</b><br>Eine Frage, eine Antwort, ehrlich ankreuzen. Was nicht saß, kommt in den nächsten Tagen wieder.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="seite/bilder/versuch-de.webp" alt="Schiefe Ebene mit Reglern"><br><b>Ausprobieren</b><br>95 gezeichnete Versuche, die wirklich rechnen. Leg einen auf deine Seite, und er bleibt dort.</td>
<td width="50%" valign="top"><img src="seite/bilder/lernecke-de.webp" alt="Kapitel in der Lernecke"><br><b>Lernen</b><br>32 Kapitel Physik und Mathe, die aufeinander aufbauen: Lernzettel, Arbeitsblätter und Klausuraufgaben mit jedes Mal neuen Zahlen.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="seite/bilder/graph-de.webp" alt="Eine geschriebene Funktion und ihr Graph"><br><b>Rechnen lassen</b><br>Tipp auf eine Funktion, die du geschrieben hast, und ihr Graph steht darunter. Jede Zahl ist ein Regler.</td>
<td width="50%" valign="top"><img src="seite/bilder/aufgabe-de.webp" alt="Klausuraufgabe mit Messwerten"><br><b>Klausur</b><br>Aufgaben mit Messreihe, Teilaufgaben und Punkten. Danach liegt der Erwartungsbogen daneben.</td>
</tr>
</table>

## Bogen bekommen

- **Browser:** [Öffnen](https://siospa08.github.io/bogen/app/) und auf den Home-Bildschirm legen. Nach dem ersten Laden geht es ohne Internet.
- **iPad:** [Bogen-iPad.ipa](https://github.com/SioSpa08/bogen/releases/latest/download/Bogen-iPad.ipa) mit AltStore, Sideloadly oder etwas Ähnlichem installieren. Ab iPadOS 18.
- **Mac:** [Bogen-Mac.zip](https://github.com/SioSpa08/bogen/releases/latest/download/Bogen-Mac.zip) entpacken, Bogen in „Programme“ legen und öffnen. Beim ersten Mal in den Systemeinstellungen unter „Datenschutz & Sicherheit“ erlauben.
- **Android:** Kommt bald für Tablets ab Android 10. Bis dahin geht es im Browser, oder du baust die `.apk` selbst, siehe unten.

iPad und Mac gleichen sich im selben WLAN direkt ab, verschlüsselt und ohne Server. Einmal in den Einstellungen koppeln. Das ist neu und zwischen echten Geräten noch nicht ausprobiert.

## Deine Seiten gehören dir

Kein Konto, keine Werbung, keine Auswertung. Alles bleibt auf deinem Gerät. Auf dem iPad ist jede Seite eine Datei, die du in der Dateien-App siehst, und ein Tipp sichert alles auf einmal.

## Kommt als Nächstes

Das ist Version 0.9, eine Beta. Als Nächstes kommt Physik und Mathe für die Uni, dann der Abgleich mit Android und eine Fassung fürs Handy.

## Selbst bauen

```bash
npm install
npm run heft
```

Damit läuft das Heft unter `localhost:5176`. `npm run ipad` öffnet die App für iPad und Mac in Xcode (braucht [XcodeGen](https://github.com/yonaskolb/XcodeGen)), `npm run android` baut die `.apk` mit dem Android-SDK, `npm run seite` die Website.

Geschrieben in TypeScript ohne Framework. Die Handschrift liest ein kleines eigenes Netz auf dem Gerät, trainiert mit den gezeichneten Formen in `heft/training`. Die Versuche rechnen mit derselben Physik wie das [Physik Lab](https://github.com/SioSpa08/physik-lab).

## Wer dahintersteckt

[SioSpa08](https://github.com/SioSpa08) hatte die Idee, hat Bogen in VS Code und JetBrains angefangen und entscheidet, was hineinkommt. Gebaut wurde es zusammen mit [Claude](https://claude.com/claude-code).

## Lizenz

Den Quelltext darfst du lesen, verändern und weitergeben, solange niemand damit Geld verdient: [PolyForm Noncommercial 1.0.0](LICENSE.md). Schriften, Icons und Bibliotheken behalten ihre eigenen Lizenzen, sie stehen in der App unter „Über Bogen“.
