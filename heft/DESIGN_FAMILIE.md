# Eine Design Language, mehrere Apps

Bogen ist die App für Naturwissenschaften und Mathe. Andere Fächer bekommen später eine eigene App mit eigenen Werkzeugen. Beide sollen aussehen und sich anfühlen wie zwei Hefte desselben Herstellers. Diese Datei sagt, was dafür gleich bleibt, was jede App selbst bestimmt und wie man sie zeigt. Alle Werte stehen in [DESIGN_LANGUAGE.md](DESIGN_LANGUAGE.md).

## 1. Was überall gleich ist

- **Das Papier.** A4, Kästchen mit 26 px, links der Rand, rechts die Notizen. Fragen kommen in den Rand.
- **Der Bogen.** Ein Karton in Bernstein, der sich über die Antwort legt. Er ist das Erkennungszeichen und in jeder App das einzige Bernsteinfarbene, das auffällt.
- **Der Weg.** Schreiben, zudecken, aus dem Kopf holen, ehrlich ankreuzen, nach 1, 3, 7 und 21 Tagen wieder.
- **Der Aufbau.** Das Regal mit Heften, ein Knopf zur Lernecke, eine Leiste über dem Papier. Keine Reiter.
- **Die Hierarchie.** Eins zuerst, höchstens drei Stufen, vier Schriftgrößen.
- **Schrift, Farben, Abstände, Radien, Icons, Bewegung.** Unverändert aus den Abschnitten 4 und 5 und „Tempo der Bewegungen“.
- **Das Kästchen** für alles, was man können will, und die Regel, dass Hilfe mit der Zeit weniger wird.
- **Der Ton.** Kurz, direkt, du. Ein Zustand wird gezeigt, nicht erklärt.
- **Das Versprechen.** Kein Konto, keine Werbung, läuft ohne Internet, Seiten gehören dem, der sie schreibt.

## 2. Was jede App selbst bestimmt

| | Bogen | Eine zweite App |
|---|---|---|
| Name | Bogen | eigener kurzer Name |
| Symbol | Papier, blaue Welle, Bogen in Bernstein | gleiche Schichten, andere Zeichnung in blauer Tinte |
| Was auf dem Papier lebt | Versuche mit Reglern, Diagramme, Formeln | was das Fach wirklich braucht, etwa Texte, Quellen, Schaubilder |
| Was die App erkennt | Formeln und Messwerte | Begriffe, Daten, Argumente |
| Lernzettel | Versuch, Frage, Rechenbeispiel | Aufbau nach Fach, aber immer Frage im Rand und Antwort unter dem Bogen |
| Aufgaben | jedes Mal neue Zahlen, Punkte je Rechenschritt | neues Material, Punkte je Gedanke |

### Wann ein Werkzeug dazugehört

Es muss alle vier Fragen bestehen:

1. Landet am Ende etwas auf dem Papier?
2. Ist es gezeichnet wie der Rest, mit Bleistift, blauer Tinte und Marker?
3. Kann man es zudecken und sich danach abfragen?
4. Fehlt dem Fach etwas, wenn es nicht da ist?

## 3. Was man aus Bogen übernehmen kann

Alles liegt in `src/`.

- **Papier und Stift:** `tinte`, `schreiben`, `stifte`, `formen`, `verfeinern`, `begradigen`, `schrift`, `schriftprobe`, `stapel`, `blatt`, `malen`
- **Zudecken und Wiederkommen:** `bogen`, `luecken`, `wiederholen`, `fehler`, `planen`
- **Rahmen:** `regal`, `heft`, `seite`, `dom`, `regung`, `sprache`, `einstellungen`, `einfuehrung`, `stil.css`
- **Speichern und Geräte:** `speicher`, `abgleich`, `verbund`, `huelle`, `netz`, `pdf`, `foto`, dazu `ios/` und `android/`
- **Bleibt in Bogen:** `mathe`, `szenen`, `skizze`, `fenster`, `labor`, `diagramm`, `messen`, `rechnen`, die Formeln (`formel…`, `satz`, `deuten`) und alle Aufgaben

Vor einer zweiten App sind drei Stellen zu trennen: `malen` und `blatt` kennen Versuche und Formeln direkt, `dom` setzt Formeln, `lernen` holt sich die Versuche aus dem Physik Lab.

## 4. Wie man eine App zeigt

**Ein Gedanke zuerst.** Oben steht ein Satz, der sagt, was die App für dich tut, nicht was sie ist. Bei Bogen: „Das Heft, das dich abfragt.“ Darunter kann man genau das sofort selbst machen: den Bogen wegziehen.

### Die Website (`../seite/`)

1. Der Satz und der Bogen zum Ziehen, auf Papier mit durchlaufender Randlinie
2. Warum es wirkt, mit Quelle
3. Schreiben, mit einer ganzen Seite im Gerät
4. Ein echter Versuch, der läuft
5. Was drin ist, als große Wörter
6. Aufgaben, auf dunklem Grund, einmal je Seite
7. Geräte, Versprechen, Laden, was als Nächstes kommt

Jeder Abschnitt beantwortet eine neue Frage und sieht anders aus als der davor. Große Schrift bis 108 px, Text höchstens 56 Zeichen breit, viel leere Fläche. Keine Karten in Dreierreihen, keine kleinen Überschriften über Überschriften, keine Abzeichen.

### README

Banner, ein Absatz, drei Verweise, vier Bilder in zwei Spalten, dann erst Installieren. Englisch ist die Hauptfassung, Deutsch liegt daneben. Was noch nicht ausprobiert ist, steht da auch so.

### Bilder

- Immer die echte App, nie nachgebaut. Aufgenommen mit `node seite/aufnahmen.mjs`.
- Immer die Beispielseite, nie eigene Notizen.
- iPad quer, 1180 × 820, heller Modus. Im Bild ist genau eine Sache fertig: eine Zeichnung, eine Frage, eine Antwort.
- Rahmen nur als dunkle Kante mit 10 px und 28 px Radius. Kein Tisch, keine Hand, keine Schräge.
- Vorschaubild 1200 × 630: der Satz groß, die handgeschriebene Frage links, unten der Bogen.
- Banner: Die Frage schreibt sich, der Bogen gleitet weg, die Antwort steht da. 11 Sekunden, dann von vorn.

### Worte

- Gut: „Erst denken, dann aufdecken.“ „Schreiben wie auf Papier.“ „Kein Konto. Keine Werbung. Kein Internet.“
- Nicht: revolutionär, intelligent, smart, nahtlos, für alle. Keine Zahlen, die niemand gemessen hat, keine erfundenen Stimmen, kein Land und kein Lehrplan.

### Mit einem Bild- oder Werbewerkzeug

Farben, Schrift und Bilder fest vorgeben und nur Aufteilung und Ausschnitt ändern lassen. Danach prüfen: Ist Bernstein die einzige Akzentfarbe? Ist die App unverändert? Steht irgendwo etwas, das nicht stimmt?

## 5. Bevor eine zweite App fertig ist

- [ ] Nebeneinander gelegt sieht man in einer Sekunde, dass beide zusammengehören.
- [ ] Ebenso schnell sieht man, welche welche ist.
- [ ] Keine der beiden hat ein Werkzeug, das nur die andere braucht.
- [ ] Wer die eine kennt, findet in der anderen alles ohne Einführung.
