/** Lerntexte Wellen, Quanten, Atom- & Kernphysik. Format siehe lessonFormat.ts. */
export const LESSONS_WELLEN_QUANTEN = String.raw`
## wave-pendulum
T: Die Schaukel auf dem Spielplatz
A: Setz ein kleines Kind und dann einen Erwachsenen auf dieselbe Schaukel. Beide brauchen für einmal hin und her gleich lang. Nur eine längere Schaukel schwingt langsamer.
F: Warum ist beim Fadenpendel die Masse egal, beim Federpendel aber nicht?
1: Die Kraft zeigt immer zurück zur Mitte und wächst mit der Auslenkung. In der Mitte ist sie null, aber der Körper hat Schwung und saust darüber hinaus. Deshalb hört es nicht einfach auf.
2: Kraft gleich Masse mal Beschleunigung. Weil die Kraft von $y$ abhängt, muss man eine Funktion finden, deren zweite Ableitung wieder sie selbst ist, nur mit Minus. Genau das können Sinus und Kosinus.
3: Außen steht der Körper kurz still, alle Energie steckt in Feder oder Höhe. In der Mitte ist alles Bewegung. Ohne Reibung geht das ewig hin und her.
X: Ein schwereres Fadenpendel schwingt langsamer.
R: Beim Fadenpendel zieht mehr Masse auch stärker zurück, sie kürzt sich weg. Beim Federpendel zieht die Feder gleich stark, dort macht mehr Masse langsamer.
M: Faden: Länge zählt. Feder: Masse und Härte zählen.

## wave-pohl
T: Im richtigen Moment anschubsen
A: Schubst du eine Schaukel im passenden Takt, wird sie immer höher, auch mit kleinen Schubsern. Schubst du im falschen Takt, bremst du sie zwischendurch wieder ab.
F: Wieso kann ein winziger Antrieb eine riesige Schwingung machen?
1: Der Erreger zieht über die Feder regelmäßig am Rad. Nach kurzer Zeit schwingt das Rad mit der Frequenz des Erregers, nicht mehr mit seiner eigenen.
2: Im Kupferrad entstehen Wirbelströme, die der Bewegung entgegenwirken. Je schneller das Rad, desto stärker bremst es, und desto mehr Energie geht pro Schwingung verloren.
3: Trifft der Antrieb die Eigenfrequenz, schiebt er immer genau dann, wenn sich das Rad in seine Richtung bewegt. Jede Runde kommt Energie dazu, bis die Dämpfung genauso viel wegnimmt.
X: Bei Resonanz schwingen Erreger und Rad im Gleichtakt.
R: Das Rad hinkt genau eine Viertelschwingung hinterher (90 Grad). Dann zeigen Kraft und Bewegung immer in dieselbe Richtung.
M: Richtiger Takt, kleine Kraft, große Wirkung.

## wave-coupled
T: Zwei Schaukeln an einem Balken
A: Sitzt ihr zu zweit auf Schaukeln an einem wackligen Gerüst, kann es passieren, dass deine langsamer wird und die andere von allein loslegt. Kurz darauf ist es umgekehrt.
F: Wie wandert die Schwingung von einem Pendel zum anderen und wieder zurück?
1: Schwingt Pendel 1, zieht es über die Feder jedes Mal ein bisschen an Pendel 2. Jeder Zug ist klein, kommt aber genau im passenden Takt.
2: Die Bewegung ist die Summe zweier einfacher Schwingungen mit leicht verschiedener Frequenz. Mal passen sie zusammen, mal löschen sie sich, das ergibt die Schwebung mit $f_S = |f_2 - f_1|$.
3: Pendel 2 schwingt gerade so, dass es Pendel 1 bremst. Deshalb wandert die Energie vollständig hinüber, bis Pendel 1 steht. Dann tauschen beide die Rollen.
X: Das zweite Pendel erzeugt neue Energie.
R: Die Gesamtenergie bleibt gleich. Was Pendel 2 gewinnt, verliert Pendel 1.
M: Schwache Kopplung, langsamer Tausch.

## wave-oscillator
T: Eine Schaukel aus Strom
A: Bei der Schaukel wechselt die Energie zwischen Höhe und Tempo. Im Schwingkreis wechselt sie zwischen elektrischem und magnetischem Feld. Jedes Funksignal beginnt so.
F: Wieso hört der Strom nicht auf, wenn der Kondensator leer ist?
1: Wie eine ausgelenkte Schaukel im höchsten Punkt: Alles ist gespeichert, nichts bewegt sich. Die Spannung drängt aber schon, die Ladungen loszuschicken.
2: Der Kondensator ist leer, doch die Spule lässt den Strom nicht plötzlich abreißen. Sie treibt ihn weiter, genau wie der Schwung die Schaukel durch die Mitte trägt.
3: Der weiterfließende Strom lädt den Kondensator andersherum auf. Dann steht der Strom kurz still und alles läuft rückwärts.
4: Biegt man den Kreis zum geraden Stab auf, reichen die Felder weit in den Raum. Ändern sie sich schnell genug, lösen sie sich ab und laufen als Welle davon.
X: Im leeren Kondensator ist die Energie weg.
R: Sie steckt in diesem Moment vollständig im Magnetfeld der Spule.
M: C ist die Feder, L ist die Masse, Strom ist das Tempo.

## found-wave-basics
T: La Ola im Stadion
A: Bei der La-Ola-Welle rennt niemand um das Stadion. Jeder steht nur auf und setzt sich wieder. Trotzdem läuft die Welle einmal rundherum.
F: Was bewegt sich bei einer Welle eigentlich vorwärts?
1: Jedes Teilchen schwingt nur um seinen Platz. Es gibt den Anstoß an den Nachbarn weiter und kommt wieder zurück. Weitergereicht wird Energie, nicht Material.
2: Der Nachbar reagiert etwas später, der übernächste noch später. Dieses Nacheinander sieht aus wie eine wandernde Form.
3: Während ein Teilchen genau einmal schwingt, rückt das Muster um eine Wellenlänge vor. Weg pro Zeit ist also $\lambda / T$, und das ist $\lambda \cdot f$.
X: Eine Wasserwelle schiebt das Wasser ans Ufer.
R: Ein Korken tanzt nur auf und ab. Es wandert die Energie, das Wasser bleibt fast am Ort.
M: Teilchen schwingen, Energie wandert.

## wave-ripple
T: Zwei Steine im See
A: Wirfst du zwei Steine nebeneinander ins Wasser, gibt es Stellen, an denen es stark schaukelt, und Linien, an denen das Wasser fast ruhig bleibt. Obwohl dort beide Wellen ankommen.
F: Wie kann Welle plus Welle Stille ergeben?
1: Schwingen beide Quellen im selben Takt, ändert sich ihr Verhältnis nie. Nur deshalb bleibt das Muster stehen und verschwimmt nicht.
2: Zu fast jedem Punkt ist der Weg von einer Quelle länger als von der anderen. Die längere Welle kommt deshalb mit Verspätung an.
3: Kommt sie genau eine ganze Welle später, trifft Berg auf Berg. Kommt sie eine halbe Welle später, trifft Berg auf Tal, und das Wasser bleibt, wo es ist.
X: Bei Auslöschung wird Energie vernichtet.
R: Sie fehlt dort nur, weil sie an den hellen beziehungsweise starken Stellen dafür doppelt vorkommt.
M: Ganze Welle Unterschied verstärkt, halbe löscht aus.

## wave-standing-pol
T: Die Gitarrensaite und die Sonnenbrille
A: Eine Gitarrensaite schwingt in Bäuchen, die am Ort bleiben. Und eine Polbrille lässt Spiegelungen auf dem Wasser verschwinden. Beides verrät etwas über Querwellen.
F: Warum kann eine Saite nicht jeden beliebigen Ton spielen?
1: Das feste Ende kann nicht mitschwingen und schlägt die Welle umgedreht zurück. Hin- und rücklaufende Welle löschen sich dort immer aus, es entsteht ein Knoten.
2: An beiden Enden muss ein Knoten sein. Dazwischen passen nur ganze halbe Wellen. Alle anderen Wellenlängen löschen sich nach ein paar Reflexionen selbst aus.
3: Der Filter ist wie ein Lattenzaun: Durch kommt nur der Anteil in Lattenrichtung, also $E \cos\alpha$. Weil die Helligkeit mit dem Quadrat geht, wird daraus $\cos^2\alpha$.
X: Zwei gekreuzte Filter lassen noch die Hälfte durch.
R: Bei 90 Grad kommt gar nichts mehr durch, weil $\cos 90° = 0$ ist.
M: Halbe Wellen müssen passen. Quer geht durch den Zaun, längs nicht.

## wave-doppler
X: Der Krankenwagen klingt immer höher, je näher er kommt.
R: Bei konstantem Tempo bleibt der Ton gleich hoch, solange er auf dich zukommt. Er springt beim Vorbeifahren nach unten.
M: Kommt näher: gestaucht, höher. Fährt weg: gedehnt, tiefer.

## wave-optics
T: Der Regenbogen auf der CD
A: Halte eine CD ins Licht, und du siehst Farben. Die feinen Rillen wirken wie viele Spalte nebeneinander und schicken jede Farbe in eine andere Richtung.
F: Warum kommen bei zwei Spalten nicht einfach zwei helle Streifen heraus?
1: Laserlicht schwingt überall im selben Takt. An beiden Spalten starten deshalb gleichzeitig zwei neue Wellen. Mit einer Glühlampe würde sich das Muster verwischen.
2: Schräg betrachtet hat das Licht aus einem Spalt einen etwas längeren Weg. Dieser Umweg ist die Gegenkathete in einem rechtwinkligen Dreieck mit der Hypotenuse $d$, also $d \sin\alpha$.
3: Bei vielen Spalten genügt schon ein winziger Fehler im Winkel, damit sich alle Wellen gegenseitig auslöschen. Hell bleibt es nur in den exakt passenden Richtungen, darum sind die Linien so scharf.
X: Kleinerer Spaltabstand rückt die Streifen enger zusammen.
R: Umgekehrt. Kleines $d$ braucht einen größeren Winkel für denselben Umweg, die Streifen rücken auseinander.
M: Doppelspalt: ganze Welle ist hell. Einzelspalt: ganze Welle ist dunkel.

## wave-michelson
T: Ein Lineal aus Licht
A: Mit einem Lineal schaffst du einen halben Millimeter. Mit Licht als Maßstab misst man Bruchteile eines Tausendstel Millimeters, einfach durch Zählen von hellen und dunklen Ringen.
F: Wie misst man eine Strecke, die kleiner ist als alles, was man sehen kann?
1: Damit Licht mit sich selbst überlagern kann, muss es aus derselben Quelle kommen. Der halbdurchlässige Spiegel teilt es in zwei gleiche Hälften.
2: Das Licht läuft zum Spiegel hin und wieder zurück. Verschiebt man ihn um $\Delta x$, ändert sich der Weg doppelt.
3: Jedes Mal, wenn der Wegunterschied um eine ganze Wellenlänge wächst, wird es wieder hell. Zählen liefert also ein Vielfaches von $\lambda$, und daraus folgt die Strecke.
X: Eine Verschiebung um eine Wellenlänge bringt genau einen neuen Ring.
R: Es sind zwei, weil das Licht den Weg hin und zurück läuft. Für einen Ring reicht $\lambda/2$.
M: Hin und zurück zählt doppelt.

## wave-thin-film
T: Bunte Seifenblasen
A: Seifenwasser ist farblos, die Blase schillert trotzdem in allen Farben. Kurz bevor sie platzt, wird sie oben ganz dunkel, weil die Haut dort extrem dünn ist.
F: Woher kommen die Farben, wenn nirgends Farbe drin ist?
1: Ein Teil des Lichts prallt gleich an der Oberseite ab. Am dichteren Material dreht sich die Welle dabei um, wie eine Seilwelle an einer festen Wand.
2: Der Rest geht hinein und wird erst unten reflektiert. Er hat einen Umweg gemacht und kommt später wieder heraus. In der dichteren Schicht zählt der Weg $n$-fach.
3: Bei passendem Umweg verstärken sich beide Strahlen, sonst löschen sie sich aus. Das hängt von der Wellenlänge ab, also fehlt mal Rot, mal Blau, und der Rest wirkt farbig.
X: Eine extrem dünne Seifenhaut reflektiert besonders hell.
R: Sie wird dunkel: Der Umweg ist fast null, aber die Umkehr an der Oberseite bleibt, also löschen sich beide Strahlen aus.
M: Umweg plus Umkehrsprung entscheiden, welche Farbe übrig bleibt.

## wave-brewster
T: Fotografieren durch die Schaufensterscheibe
A: Mit einem Polfilter und dem richtigen Winkel verschwindet die Spiegelung im Schaufenster völlig. Fotografen nutzen das ständig.
F: Warum gibt es einen Winkel, bei dem Glas eine Schwingungsrichtung gar nicht spiegelt?
1: Reflexion heißt: Das Licht bringt Elektronen im Glas zum Schwingen, und diese senden selbst wieder Licht aus. Der Spiegelstrahl kommt also von diesen winzigen Antennen.
2: Eine Antenne sendet nie in Richtung ihrer eigenen Schwingung. Stehen gebrochener und gespiegelter Strahl senkrecht aufeinander, müsste sie genau das tun.
3: Für die andere Schwingungsrichtung gilt das nicht, sie wird normal gespiegelt. Übrig bleibt Licht, das nur in einer Richtung schwingt, und das kann ein Filter komplett sperren.
X: Beim Brewster-Winkel verschwindet jede Spiegelung.
R: Nur der parallel schwingende Anteil verschwindet. Erst mit Polfilter ist die Spiegelung ganz weg.
M: Rechter Winkel zwischen Spiegelstrahl und Brechstrahl, dann ist das Spiegelbild polarisiert.

## app-em-wave-3d
X: Bei einer Lichtwelle schwingen winzige Teilchen auf und ab.
R: Es schwingen elektrisches und magnetisches Feld. Dafür braucht es kein Material, deshalb kommt Licht durch das Vakuum.
M: E, B und Laufrichtung stehen immer senkrecht aufeinander.

## found-optics-lens
T: Die Lupe als Brennglas
A: Mit derselben Lupe kannst du Buchstaben vergrößern oder das Fenster verkehrt herum an die Wand werfen. Es kommt nur auf den Abstand an.
F: Warum steht das Bild mal auf dem Kopf und mal nicht?
1: Von jedem Punkt gehen unzählige Strahlen aus. Drei davon kann man ohne Rechnen zeichnen. Wo sich zwei treffen, treffen sich alle anderen auch, dort ist der Bildpunkt.
2: Ist der Gegenstand weit weg, laufen die Strahlen hinter der Linse wirklich zusammen, dort könnte man ein Blatt hinhalten. Ist er zu nah, laufen sie auseinander und nur unser Gehirn verlängert sie nach hinten.
3: Blaues Licht wird im Glas stärker abgebremst als rotes und deshalb stärker geknickt. Im Prisma knickt es zweimal in dieselbe Richtung, so werden die Farben sichtbar getrennt.
X: Deckt man die halbe Linse ab, fehlt das halbe Bild.
R: Das Bild bleibt vollständig, es wird nur dunkler. Jeder Teil der Linse erzeugt das ganze Bild.
M: Außerhalb von f: Bild auf der Wand, kopfüber. Innerhalb von f: Lupe.

## wave-fiber-optics
T: Der Blick von unten auf die Wasseroberfläche
A: Tauchst du im Schwimmbad und schaust schräg nach oben, siehst du kein Draußen, sondern einen Spiegel. Diese perfekte Spiegelung trägt das Internet durch die Ozeane.
F: Wie bleibt Licht über hunderte Kilometer in einem haarfeinen Glasfaden?
1: Beim Übergang ins dünnere Medium wird Licht vom Lot weg geknickt. Ab einem bestimmten Winkel müsste es mehr als 90 Grad werden. Das geht nicht, also bleibt es drin.
2: Nur wer flach genug in die Faser hineinleuchtet, trifft innen auch flach genug auf die Wand. Der Unterschied der Brechzahlen legt fest, wie großzügig dieser Bereich ist.
3: Schräge Strahlen laufen im Zickzack und kommen später an als gerade. Ein kurzer Puls wird dadurch breit. Im ganz dünnen Kern gibt es nur noch einen möglichen Weg.
X: Das Licht wird an einer Spiegelschicht in der Faser reflektiert.
R: Es gibt keinen Spiegel. Die Reflexion entsteht allein durch den Wechsel der Brechzahl und ist deshalb verlustfrei.
M: Von dicht nach dünn und flach genug, dann kommt nichts raus.

## wave-optical-instruments
T: Autoscheinwerfer in der Ferne
A: Kommt nachts ein Auto von weitem, siehst du erst einen Lichtpunkt, später zwei. Irgendwo dazwischen liegt die Auflösungsgrenze deines Auges.
F: Warum bauen Astronomen Spiegel mit 39 m Durchmesser, statt einfach stärker zu vergrößern?
1: Licht wird an jeder Öffnung gebeugt. Aus einem Punkt wird immer ein kleiner Fleck, und je enger die Öffnung, desto größer der Fleck.
2: Zwei Sterne sind getrennt sichtbar, solange sich ihre Flecken nicht zu stark überlappen. Größere Öffnung oder kürzere Wellenlänge macht die Flecken kleiner.
3: Die Brennweiten bestimmen nur, wie groß das Bild erscheint. Was in den Flecken schon verschmiert ist, wird durch Vergrößern nicht wieder scharf.
X: Mehr Vergrößerung zeigt mehr Einzelheiten.
R: Einzelheiten hängen von der Öffnung ab. Zu viel Vergrößerung macht nur ein größeres, unscharfes Bild.
M: Große Öffnung sieht fein.

## wave-fourier
T: Warum Flöte und Geige verschieden klingen
A: Spielen beide dasselbe a mit 440 Hz, erkennst du trotzdem sofort, wer wer ist. Der Grundton ist gleich, die Mischung der Obertöne nicht.
F: Wie viele einfache Töne stecken in einem einzigen Klang?
1: Schallwellen stören sich nicht, ihre Drücke addieren sich an jedem Ort. Aus vielen glatten Sinuswellen kann so jede beliebige, auch eckige Form entstehen.
2: Das Ohr zerlegt den Klang wieder in seine Töne. Kräftige hohe Anteile hören wir als scharf, fehlende als weich oder hohl.
3: In der Pfeife müssen die Enden passen: offen heißt, die Luft kann frei schwingen, geschlossen heißt, sie steht still. Eine geschlossene Seite lässt nur ungerade Vielfache zu und klingt eine Oktave tiefer.
X: Lauter spielen ändert die Tonhöhe.
R: Lautstärke hängt an der Amplitude, Tonhöhe an der Frequenz.
M: Grundton macht die Höhe, Obertöne machen den Klang.

## app-anc-headphones
X: Der Kopfhörer dämpft den Lärm wie Watte im Ohr.
R: Er erzeugt zusätzlichen Schall, der den Lärm auslöscht. Dafür braucht er Mikrofon, Rechner und Strom.
M: Lärm plus umgedrehter Lärm ist Stille.

## elec-nyquist
T: Räder, die rückwärts laufen
A: Im Film drehen sich Autoräder manchmal rückwärts. Die Kamera macht nur 24 Bilder pro Sekunde und erwischt das Rad immer kurz vor einer vollen Drehung.
F: Wie oft muss man messen, um eine Schwingung sicher zu erkennen?
1: Zwischen zwei Messungen weiß das Gerät nichts. Alles, was dort passiert, ist verloren.
2: Durch wenige Punkte passen mehrere Kurven. Misst man seltener als zweimal pro Schwingung, passt auch eine viel langsamere, und genau die wird fälschlich angezeigt.
3: Der Mensch hört bis etwa 20 000 Hz. Also muss man mehr als 40 000-mal pro Sekunde messen, mit etwas Reserve sind es 44 100.
X: Je mehr Messwerte, desto lauter oder klarer der Ton.
R: Oberhalb der doppelten höchsten Frequenz bringt mehr Abtasten keine zusätzliche Information.
M: Mindestens zweimal pro Schwingung messen.

## elec-pid
T: Duschen im Hotel
A: Zu kalt, also aufdrehen. Zu heiß, also zurück. Wer zu heftig dreht, pendelt ewig hin und her. Ein guter Regler findet schnell und ruhig die richtige Stellung.
F: Wie hält eine Drohne im Wind genau ihre Höhe?
1: Der P-Anteil reagiert proportional zum Fehler. Ist er zu stark, schießt er übers Ziel hinaus, und dann geht es in die andere Richtung.
2: Kleine Restfehler sind für P zu klein, um etwas zu bewirken. I zählt sie über die Zeit zusammen, bis die Korrektur groß genug ist.
3: D schaut, wie schnell sich der Fehler ändert. Nähert man sich zügig dem Ziel, bremst er schon vorher.
X: Je stärker der Regler eingreift, desto besser regelt er.
R: Zu starkes Eingreifen führt zu Schwingungen. Es kommt auf das Verhältnis der drei Anteile an.
M: P reagiert jetzt, I erinnert sich, D schaut voraus.

## cap-ligo
T: Ein Haar bis zum nächsten Stern
A: LIGO merkt, wenn sich eine 4 km lange Strecke um weniger als ein Tausendstel eines Protons ändert. Das ist, als würde man den Abstand zum nächsten Stern auf eine Haaresbreite genau messen.
F: Wie hört man zwei schwarze Löcher, die vor über einer Milliarde Jahren zusammengestoßen sind?
1: Kreisende Massen strahlen Energie als Gravitationswellen ab. Dadurch rücken sie zusammen und kreisen schneller, strahlen noch mehr ab, und so weiter bis zum Zusammenstoß.
2: Die Welle dehnt den Raum in einer Richtung und staucht ihn quer dazu. Ein Arm wird länger, der andere kürzer, und das Licht kommt nicht mehr im selben Takt zurück.
3: Licht besteht aus einzelnen Photonen, die zufällig eintreffen. Je mehr davon, desto kleiner das Rauschen, deshalb sind die Laser so stark.
X: Gravitationswellen sind Schallwellen im Weltall.
R: Es schwingt der Raum selbst. Nur zum Anhören übersetzt man das Signal in einen Ton.
M: Michelson-Interferometer in riesig: Der Raum selbst wackelt.

## q-photo
T: Sonnenbrand hinter Glas gibt es kaum
A: Stundenlang vor einer hellen Lampe wirst du nicht braun, in der Mittagssonne in Minuten. Nicht die Menge an Licht zählt, sondern wie viel Energie jedes einzelne Lichtteilchen mitbringt.
F: Warum löst schwaches UV-Licht Elektronen aus, grelles rotes aber kein einziges?
1: Licht kommt in Portionen. Ein Elektron schluckt genau ein Photon, ganz oder gar nicht. Ansparen über mehrere Photonen klappt praktisch nicht.
2: Das Elektron ist im Metall gebunden und muss sozusagen Eintritt zahlen, um herauszukommen. Reicht die Portion nicht, nützen auch Milliarden davon nichts.
3: Was vom Photon nach dem Eintritt übrig bleibt, ist Bewegungsenergie. Mehr Frequenz heißt mehr Rest. Mehr Helligkeit heißt nur mehr Elektronen, nicht schnellere.
4: Eine Gegenspannung ist wie ein Berg. Erhöht man ihn, bis selbst die schnellsten Elektronen nicht mehr drüberkommen, kennt man deren Energie.
X: Helleres Licht macht die Elektronen schneller.
R: Heller heißt mehr Photonen, also mehr Elektronen. Schneller werden sie nur bei höherer Frequenz.
M: Farbe bestimmt die Energie, Helligkeit die Anzahl.

## app-led-diode
T: Warum blaue LEDs einen Nobelpreis wert waren
A: Rote LEDs gibt es seit den 60ern, blaue erst seit den 90ern. Blau braucht mehr Energie pro Photon, und dafür fehlte lange das passende Material.
F: Wie kann man mit ein paar LEDs und einem Voltmeter eine Naturkonstante messen?
1: Unterhalb der Schwelle schaffen es die Elektronen nicht über die Sperrschicht. Es fließt kein Strom, also entsteht auch kein Licht.
2: Mit genug Spannung treffen Elektronen auf Löcher und fallen hinein. Dabei müssen sie Energie loswerden.
3: Die Energie geht in ein einziges Photon. Die Lücke $E_g$ legt damit die Farbe fest: große Lücke blau, kleine Lücke rot.
X: Mehr Spannung macht aus einer roten LED eine blaue.
R: Die Farbe steckt im Material. Mehr Spannung macht sie nur heller und irgendwann kaputt.
M: Lücke im Material bestimmt die Farbe.

## app-solar-led
T: Strom vom Dach
A: Solarzellen auf dem Dach nutzen nur etwa ein Fünftel des Sonnenlichts. Das liegt nicht an schlechter Technik, sondern an den Photonen selbst.
F: Warum kann eine Solarzelle nicht das ganze Sonnenlicht nutzen?
1: Im Kristall dürfen Elektronen nur bestimmte Energien haben. Zwischen „festsitzen“ und „frei beweglich“ liegt eine Lücke, in der es keinen Platz gibt.
2: Ein Photon muss die Lücke in einem Schritt überwinden. Infrarotes Licht schafft das nicht und geht ungenutzt durch oder wärmt nur.
3: Blaues Licht bringt mehr Energie als nötig. Der Überschuss wird sofort zu Wärme, genutzt wird nur so viel, wie die Lücke breit ist.
X: An heißen Tagen liefern Solarzellen am meisten.
R: Wärme verschlechtert den Wirkungsgrad. Ideal ist sonnig und kühl.
M: Zu wenig Energie nützt nichts, zu viel wird Wärme.

## q-xray
T: Vollbremsung macht Licht
A: Beim Röntgen prallen schnelle Elektronen auf Metall und werden abrupt gestoppt. Ihre Energie muss irgendwohin, ein kleiner Teil wird zu Röntgenlicht, der Rest macht die Anode glühend heiß.
F: Warum hat das Röntgenspektrum eine scharfe Kante, unter der nichts mehr kommt?
1: Die Spannung gibt jedem Elektron genau die Energie $e U_B$ mit. Mehr als das kann später auch nicht herauskommen.
2: Meistens wird das Elektron in mehreren Schritten gebremst, dann gibt es mehrere schwächere Photonen. Im Extremfall steckt alles in einem. Das ist die kürzeste mögliche Wellenlänge.
3: Schlägt das Elektron ein anderes aus der innersten Schale, rutscht eines von außen nach. Die Energiedifferenz ist typisch für jedes Element, also entstehen immer dieselben Linien.
X: Ein anderes Anodenmaterial verschiebt die Grenzwellenlänge.
R: Die hängt nur von der Spannung ab. Das Material bestimmt die scharfen Linien.
M: Spannung macht die Kante, Material macht die Spitzen.

## q-compton
X: Das gestreute Licht hat eine andere Wellenlänge, weil es langsamer wird.
R: Licht bleibt gleich schnell. Es hat Energie an das Elektron abgegeben, und weniger Energie heißt größere Wellenlänge.
M: Billard mit Licht: Photon stößt, Elektron fliegt, Welle wird länger.

## q-bragg
T: Elektronen machen Ringe
A: Schießt man Elektronen durch eine hauchdünne Graphitschicht, erscheint auf dem Schirm nicht ein Fleck, sondern Ringe. Genau das Muster, das man sonst nur von Wellen kennt.
F: Elektronen sind doch Teilchen. Wieso machen sie ein Wellenmuster?
1: Mehr Spannung heißt mehr Impuls. De Broglie sagt: Zu jedem Impuls gehört eine Wellenlänge $\lambda = h/p$, und mehr Impuls macht sie kürzer.
2: Die Atomebenen im Graphit liegen so eng, dass sie wie ein Gitter für diese winzige Wellenlänge wirken. Weil die Kristallstückchen in alle Richtungen liegen, werden aus Punkten ganze Ringe.
3: Wellen, die an zwei benachbarten Ebenen gespiegelt werden, haben verschieden lange Wege. Nur wenn der Umweg ein Vielfaches von $\lambda$ ist, verstärken sie sich.
X: Die Ringe entstehen, weil sich die Elektronen gegenseitig abstoßen.
R: Das Muster entsteht auch, wenn die Elektronen einzeln nacheinander fliegen.
M: Schnelles Elektron, kurze Welle, enge Ringe.

## q-doubleslit
T: Einzelne Punkte malen ein Muster
A: Man schickt Elektronen einzeln los, jede Stunde eins, wenn man will. Jedes macht einen Punkt an einer scheinbar zufälligen Stelle. Nach tausenden entsteht ein Streifenmuster.
F: Woher weiß ein einzelnes Elektron, dass es zwei Spalte gibt?
1: Es ist immer nur eins unterwegs. Die Quanten können sich also nicht untereinander absprechen oder stören. Das Muster muss zu jedem einzelnen gehören.
2: Gemessen wird immer ein ganzes Elektron an einem Ort, nie ein halbes. Wo es landet, lässt sich grundsätzlich nicht vorhersagen.
3: Vorhersagen kann man nur die Wahrscheinlichkeit, und die verhält sich wie eine Welle durch beide Spalte. Wo $|\psi|^2$ groß ist, sammeln sich mit der Zeit viele Punkte.
4: Sobald man feststellen könnte, welcher Spalt es war, gibt es keine zwei Möglichkeiten mehr, die sich überlagern. Dann fällt das Muster weg, auch wenn niemand hinschaut.
X: Das Elektron teilt sich und geht zur Hälfte durch jeden Spalt.
R: Es wird nie ein halbes Elektron gefunden. Überlagert werden die Möglichkeiten, nicht Teile des Elektrons.
M: Einzelner Treffer Zufall, viele Treffer Muster.

## q-machzehnder
T: Entscheiden, wenn es eigentlich zu spät ist
A: Ein Photon ist schon längst im Gerät. Erst dann entscheidest du, ob du den zweiten Strahlteiler einsetzt. Das Ergebnis passt trotzdem immer zu deiner späten Entscheidung.
F: Hat das Photon sich vorher für einen Weg entschieden oder nicht?
1: Ein Photon trifft auf einen halbdurchlässigen Spiegel. Gemessen wird es immer nur auf einer Seite, mit 50 zu 50. Es wird nie halbiert.
2: Am zweiten Strahlteiler treffen beide Möglichkeiten zusammen. Auf einer Seite verstärken sie sich, auf der anderen löschen sie sich aus. Deshalb geht alles zu einem Detektor.
3: Nimmt man ihn weg, gibt es nichts zu überlagern, und beide Detektoren sprechen gleich oft an. Der Zeitpunkt der Entscheidung ist egal, das Photon hatte vorher keinen festen Weg.
4: Je genauer man den Ort durch einen engen Spalt festlegt, desto stärker streut die Richtung dahinter. Ort und Impuls lassen sich nie beide genau festlegen.
X: Heisenberg heißt, dass unsere Messgeräte zu ungenau sind.
R: Die Grenze liegt in der Natur. Ort und Impuls sind gar nicht gleichzeitig beliebig genau bestimmt.
M: Zwei Wege offen: Muster. Weg bekannt: kein Muster.

## q-tunnel
T: Durch den Berg statt darüber
A: Rollst du einen Ball zu schwach an, kommt er nicht über den Hügel, nie. Ein Elektron taucht manchmal auf der anderen Seite auf, ohne je genug Energie gehabt zu haben. Ohne diesen Effekt würde die Sonne nicht scheinen.
F: Wie kommt ein Teilchen an einen Ort, an dem es „eigentlich“ nicht sein darf?
1: Ein Teil der Materiewelle wird zurückgeworfen und überlagert sich mit der ankommenden. Das sieht aus wie eine stehende Welle vor einer Wand.
2: In der Barriere kann die Welle nicht schwingen, aber sie hört nicht schlagartig auf. Sie klingt ab, und zwar umso schneller, je höher die Wand über der Energie liegt.
3: Ist die Wand dünn genug, ist die Welle auf der anderen Seite noch nicht ganz weg. Die Energie ist dieselbe, also auch die Wellenlänge. Nur die Wahrscheinlichkeit ist kleiner.
X: Das Teilchen verliert beim Tunneln Energie.
R: Es kommt mit genau derselben Energie heraus. Klein wird nur die Wahrscheinlichkeit.
M: Dünne Wand, bisschen Welle dahinter, manchmal ein Teilchen.

## q-stm
T: Eine Nadel, die Atome fühlt
A: Wie ein Plattenspieler die Rille abtastet, fährt eine feine Spitze über eine Oberfläche. Nur berührt sie nichts, sie misst einen winzigen Tunnelstrom.
F: Wie kann man einzelne Atome sichtbar machen, ohne sie zu berühren?
1: Zwischen Spitze und Probe ist nichts als Vakuum. Klassisch gibt es da keinen Weg, aber der Spalt ist nur wenige Atome breit, also tunneln einige Elektronen.
2: Der Strom ändert sich pro Zehntel Nanometer Abstand schon um etwa das Zehnfache. Deshalb trägt praktisch nur das vorderste Atom der Spitze bei, sie ist automatisch atomar scharf.
3: Kristalle, die sich unter Spannung minimal verformen, bewegen die Spitze auf Bruchteile eines Atoms genau. Aus vielen Zeilen entsteht ein Höhenbild.
X: Das Bild zeigt die Atome, wie man sie mit dem Auge sehen würde.
R: Es zeigt, wo leicht Elektronen tunneln. Die Farben sind nachträglich gewählt.
M: Ein Atom näher, zehnmal mehr Strom.

## q-stern-gerlach
T: Zwei Flecken statt eines Streifens
A: Wirfst du viele kleine Magnete durch ein schräges Magnetfeld, landen sie überall verteilt. Silberatome landen aber nur an zwei Stellen, dazwischen ist nichts.
F: Warum gibt es genau zwei Flecken und nichts dazwischen?
1: Silberatome sind neutral, normale Ablenkung durch Ladung scheidet also aus. Ihr äußerstes Elektron macht sie aber zu winzigen Magneten.
2: In einem gleichmäßigen Feld zieht es am Nordpol genauso stark wie am Südpol. Erst wenn das Feld oben stärker ist als unten, bleibt eine Kraft übrig.
3: Ein klassischer Magnet könnte beliebig schräg stehen, dann gäbe es einen Streifen. Der Elektronenspin kennt bei einer Messung aber nur „auf“ oder „ab“.
X: Spin bedeutet, dass sich das Elektron wie eine Kugel dreht.
R: Der Spin ist eine eigene Quanteneigenschaft. Eine echte Drehung müsste schneller als Licht sein.
M: Spin fragt man nur mit „auf oder ab?“.

## q-bb84
T: Ein Brief, der sich beim Lesen verändert
A: Stell dir einen Umschlag vor, der Spuren zeigt, sobald ihn jemand öffnet, egal wie vorsichtig. Einzelne Photonen verhalten sich genau so.
F: Wie merkt man, dass jemand heimlich mithört?
1: Ein Photon kann in zwei verschiedenen Systemen gemessen werden. Wer das falsche nimmt, bekommt ein Zufallsergebnis, und niemand weiß vorher, welches das richtige ist.
2: Danach vergleichen beide nur, welches System sie benutzt haben, nicht das Ergebnis. Übrig bleiben die Fälle, in denen ihre Werte übereinstimmen müssen.
3: Eine Lauscherin muss raten und liegt in der Hälfte der Fälle falsch. Dabei verändert sie das Photon. Ein kleiner Vergleich deckt die zusätzlichen Fehler auf.
X: Die Nachricht wird mit Photonen verschickt und ist deshalb schneller.
R: Verschickt wird nur der Schlüssel. Die eigentliche Nachricht geht ganz normal, aber verschlüsselt.
M: Messen verändert. Deshalb fällt Lauschen auf.

## nuc-rutherford
T: Kanonenkugeln auf Seidenpapier
A: Rutherford schoss Teilchen auf hauchdünne Goldfolie. Fast alle gingen durch. Aber einzelne kamen zurück, als hätte man auf Papier geschossen und die Kugel wäre abgeprallt.
F: Wie erkennt man etwas im Atom, das man nicht sehen kann?
1: Die meisten Teilchen fliegen glatt durch, also ist da fast nichts im Weg. Elektronen sind viel zu leicht, um etwas auszurichten, wie eine Fliege gegen einen Lkw.
2: Positiver Kern und positives Teilchen stoßen sich ab, und zwar nahe am Kern extrem stark. Nur wer fast genau darauf zielt, wird weit abgelenkt.
3: Je kleiner der Kern, desto seltener wird er fast mittig getroffen. Aus dem Verhältnis von großen zu kleinen Winkeln lässt sich deshalb ausrechnen, wie klein er sein muss.
X: Die zurückgeworfenen Teilchen sind auf den Kern geprallt.
R: Sie wurden schon vorher durch die elektrische Abstoßung umgelenkt und haben ihn nie berührt.
M: Atom fast leer, Kern winzig, schwer und positiv.

## nuc-bohr
T: Eine Leiter mit festen Sprossen
A: Auf einer Leiter stehst du auf Sprosse 2 oder 3, nie dazwischen. Elektronen im Atom geht es genauso. Fällt eins herunter, blitzt es in einer ganz bestimmten Farbe.
F: Warum leuchtet Wasserstoff nur in ein paar einzelnen Farben?
1: Das Elektron verhält sich im Atom wie eine Welle, die in sich passen muss. Nur bestimmte Zustände sind möglich. Negativ heißt: Es ist gebunden, bei 0 eV wäre es frei.
2: Zwischenstufen gibt es nicht. Das Elektron wechselt direkt von einem erlaubten Zustand in einen anderen.
3: Die übrige Energie geht als ein einziges Photon weg. Großer Sprung heißt viel Energie, also kurze Wellenlänge. So hat jeder Übergang seine eigene Farbe.
X: Elektronen kreisen wie Planeten auf festen Bahnen.
R: Feste Bahnen gibt es nicht. Fest sind nur die Energien, der Ort ist eine Wahrscheinlichkeit.
M: Sprung runter: Licht raus. Sprung rauf: Licht rein.

## nuc-spectroscopy
T: Der Strichcode der Sterne
A: Niemand war je auf der Sonne, trotzdem wissen wir, woraus sie besteht. Helium wurde sogar zuerst im Sonnenlicht entdeckt und erst Jahre später auf der Erde.
F: Wie verrät Licht, aus welchem Stoff es kommt?
1: Jedes Element hat seine eigenen Energiestufen. Deshalb kann es nur ganz bestimmte Farben aussenden, und genau diese kann es auch verschlucken.
2: Damit man die Farben einzeln sieht, muss man sie trennen. Im Glas läuft blaues Licht langsamer als rotes und wird stärker geknickt.
3: Das Gas am Rand der Sonne verschluckt seine typischen Farben aus dem weißen Licht. Zurück bleiben dunkle Linien, ein Strichcode, den man nur mit Laborwerten vergleichen muss.
X: An den dunklen Linien kommt gar kein Licht an.
R: Es kommt noch welches, nur deutlich weniger. Die Atome senden das verschluckte Licht in alle Richtungen aus, nur ein kleiner Teil davon zu uns.
M: Jedes Element hat seinen eigenen Strichcode aus Licht.

## nuc-franck-hertz
T: Der Automat, der nur passendes Geld nimmt
A: Ein Automat, der 4,90 Euro will, gibt dir bei 3 Euro alles zurück. Erst bei 4,90 schlägt er zu. Quecksilberatome machen dasselbe mit der Energie von Elektronen.
F: Warum fällt der Strom plötzlich ab, obwohl man die Spannung erhöht?
1: Der heiße Draht liefert Elektronen, das erste Gitter zieht sie aus der Wolke heraus. Danach beschleunigt die Spannung sie quer durch das Gas.
2: Solange die Energie nicht reicht, prallen die Elektronen einfach ab, wie ein Tischtennisball von einer Bowlingkugel. Sie verlieren fast nichts und kommen gegen die Gegenspannung an.
3: Ab 4,9 eV kann das Atom die Energie aufnehmen, und zwar genau diese Portion. Das Elektron steht danach fast still und schafft die kleine Gegenspannung nicht mehr.
4: Bei doppelter Spannung hat das Elektron nach dem ersten Stoß noch genug Strecke, um wieder 4,9 eV zu sammeln. Es stößt also zweimal, und der Strom bricht erneut ein.
X: Die Elektronen werden vom Gas verschluckt.
R: Sie sind noch da, haben aber ihre Energie abgegeben und kommen nicht mehr gegen die Gegenspannung an.
M: Atome nehmen Energie nur in festen Portionen.

## nuc-well
T: Die Gitarrensaite im Atommaßstab
A: Auf einer Saite passen nur Schwingungen, die an beiden Enden stillstehen. Ein eingesperrtes Elektron hat genau dasselbe Problem, und deshalb darf es nur bestimmte Energien haben.
F: Warum kann ein eingesperrtes Teilchen niemals ganz stillstehen?
1: Außerhalb der Wände darf das Teilchen nicht sein, also muss die Welle am Rand null sein. Dazwischen passen nur ganze halbe Wellen.
2: Jede Wellenlänge gehört zu genau einem Impuls. Wenn nur bestimmte Wellenlängen passen, gibt es auch nur bestimmte Impulse.
3: Energie geht mit dem Quadrat des Impulses, deshalb liegen die Stufen bei $1, 4, 9 \ldots$ Eine halbe Welle ist das Minimum, null Energie ist also nicht möglich.
X: Im Grundzustand hat das Teilchen keine Energie.
R: Auch für $n = 1$ ist $E_1 > 0$. Energie null hieße keine Welle, also kein Teilchen.
M: Einsperren macht Stufen. Enger Topf, höhere Stufen.

## nuc-laser
T: Der Schneeball-Effekt
A: Ein Laserpointer ist schwächer als eine Glühlampe, trifft aber noch in 100 m Entfernung einen kleinen Punkt. Weil alle Photonen exakt dasselbe tun.
F: Was unterscheidet Laserlicht von normalem Licht?
1: Von allein sitzen die meisten Atome unten. Pumpt man genug Energie hinein, sitzen mehr oben als unten. Nur dann löst ein Photon öfter ein neues aus, als dass es verschluckt wird.
2: Kommt ein passendes Photon an einem angeregten Atom vorbei, gibt dieses ein identisches ab. Aus eins werden zwei, vier, acht, und alle schwingen im Gleichtakt.
3: Nur Licht genau entlang der Achse wird immer wieder zurückgeworfen und weiter verstärkt. Alles Schräge geht seitlich verloren, darum ist der Strahl so gerade.
X: Laser ist einfach nur besonders helles Licht.
R: Besonders ist die Ordnung: eine Farbe, eine Richtung, ein Takt.
M: Pumpen, Lawine, Spiegel: fertig ist der Laser.

## nuc-radiation
T: Papier, Alu, Blei
A: Alphastrahlung stoppt ein Blatt Papier, Beta ein paar Millimeter Alu, für Gamma braucht man dicke Bleiwände. Warum das so ist, verrät viel über die Teilchen.
F: Warum kommt ausgerechnet die Strahlung ohne Ladung am weitesten?
1: Alpha ist positiv, Beta negativ, Gamma neutral. Das Magnetfeld lenkt die ersten beiden in verschiedene Richtungen. Alpha ist so schwer, dass es fast geradeaus fliegt.
2: Geladene Teilchen reißen ständig Elektronen aus Atomen und verlieren dabei Energie. Das große, langsame Alpha macht das am heftigsten und ist schnell am Ende. Gamma trifft nur zufällig, deshalb nimmt es exponentiell ab.
3: Ein einziges herausgeschlagenes Elektron wird im Zählrohr beschleunigt und schlägt weitere heraus. Aus einem Teilchen wird eine Lawine, die man als Knacken hört.
X: Ein bestrahlter Gegenstand wird selbst radioaktiv.
R: Durch Alpha, Beta und Gamma normalerweise nicht. Gefährlich ist es, wenn radioaktive Stoffe selbst hängen bleiben oder in den Körper gelangen.
M: Alpha Papier, Beta Alu, Gamma Blei.

## nuc-decay
T: Popcorn im Topf
A: Du kannst nicht sagen, welches Korn als Nächstes platzt. Aber du weißt ziemlich genau, wann die Hälfte geplatzt ist. Mit Atomkernen geht das noch viel besser.
F: Wie kann etwas völlig Zufälliges eine so genaue Uhr sein?
1: Ein Kern altert nicht. Die Chance zu zerfallen ist in jeder Sekunde gleich, egal wie lange er schon existiert.
2: Je weniger Kerne übrig sind, desto weniger zerfallen pro Sekunde. Wenn die Abnahme immer proportional zum Rest ist, ergibt das eine Exponentialkurve.
3: Die Aktivität zählt Zerfälle pro Sekunde und ist damit proportional zur Zahl der übrigen Kerne. Sie halbiert sich also im selben Takt.
X: Nach zwei Halbwertszeiten ist alles zerfallen.
R: Es ist noch ein Viertel da. Pro Halbwertszeit verschwindet die Hälfte vom Rest, nicht vom Anfang.
M: Einzelner Kern Zufall, viele Kerne Uhrwerk.

## nuc-cloud-chamber
T: Kondensstreifen am Himmel
A: Das Flugzeug selbst siehst du kaum, seinen Streifen aber sehr gut. In der Nebelkammer ziehen einzelne Teilchen solche Streifen, sogar in der Küche nachbaubar.
F: Was verrät die Form der Spur über das Teilchen?
1: Geladene Teilchen lassen unterwegs geladene Atome zurück, an denen sich Nebeltröpfchen bilden. Ein Photon ist neutral und bleibt unsichtbar, bis es ein Teilchenpaar erzeugt.
2: Das Magnetfeld lenkt positive und negative Ladungen genau entgegengesetzt ab. Aus der Richtung der Kurve liest man deshalb das Vorzeichen ab.
3: Viel Impuls heißt schwer ablenkbar, also großer Radius. Weil das Teilchen unterwegs Energie verliert, wird der Kreis immer enger und zur Spirale.
X: In der Nebelkammer sieht man die Teilchen selbst.
R: Man sieht nur die Nebelspur, die sie hinterlassen.
M: Kurve links oder rechts: Ladung. Kurve eng oder weit: Impuls.

## nuc-fission
T: Dominosteine, die mehr Dominosteine umwerfen
A: Ein Neutron spaltet einen Urankern, dabei werden zwei bis drei neue frei. Jedes davon kann den nächsten spalten. Im Kraftwerk sorgt man dafür, dass es genau eins tut.
F: Woher kommt die riesige Energie, wenn hinterher genauso viele Kernteilchen da sind wie vorher?
1: Beim Zusammenbau eines Kerns wird Energie frei, und Energie hat Masse. Der fertige Kern ist deshalb leichter als seine Einzelteile.
2: In mittelgroßen Kernen sind die Teilchen am festesten gebunden. Wer sich diesem Gipfel nähert, ob von links oder rechts, gibt Energie ab.
3: Langsame Neutronen bleiben länger beim Kern und werden eher eingefangen, deshalb der Moderator. Steuerstäbe schlucken überzählige Neutronen, damit die Kette weder abreißt noch explodiert.
X: Der Moderator bremst die Kettenreaktion.
R: Er bremst die Neutronen und macht die Spaltung dadurch erst wahrscheinlich. Gebremst wird die Reaktion von den Steuerstäben.
M: Moderator macht Neutronen langsam, Steuerstäbe machen sie weniger.

## nuc-fusion
X: Fusion ist dasselbe wie Kernspaltung, nur stärker.
R: Bei der Fusion verschmelzen leichte Kerne, bei der Spaltung zerbrechen schwere. Beide Male rückt man näher an das fest gebundene Eisen.
M: Leicht plus leicht oder schwer entzwei: Richtung Eisen gibt es Energie.

## nuc-standard-model
T: Lego mit wenigen Steinen
A: Alles um dich herum besteht aus nur drei Bausteinen: Up-Quark, Down-Quark, Elektron. Beim Betazerfall wird ein Stein in einen anderen umgewandelt.
F: Wie wird aus einem Neutron plötzlich ein Proton?
1: Im Neutron verwandelt sich ein Down- in ein Up-Quark. Die Ladung steigt dabei um eins, also muss etwas mit Ladung minus eins weggehen. Das übernimmt das W-Boson.
2: Das W-Boson ist rund 85-mal schwerer als ein Proton und existiert nur für einen unvorstellbar kurzen Moment. Übrig bleiben Elektron und Antineutrino.
3: Gäbe es nur das Elektron, hätte es immer dieselbe Energie. Gemessen wird aber alles von null bis zum Maximum, also muss ein unsichtbarer Partner den Rest mitnehmen.
X: Das Elektron beim Betazerfall kommt aus der Atomhülle.
R: Es entsteht erst im Moment des Zerfalls im Kern.
M: Ladung, Baryonen, Leptonen: Vorher gleich nachher.

## app-mri-pet
T: Antimaterie im Krankenhaus
A: Klingt nach Science-Fiction, ist aber Alltag: Patienten bekommen leicht radioaktiven Zucker. Dort, wo er zerfällt, zerstrahlt echte Antimaterie, und daraus entsteht das Bild.
F: Wie findet man einen Tumor, ohne hineinzusehen?
1: Tumore verbrauchen besonders viel Zucker. Also sammelt sich der markierte Zucker dort und zerfällt dort auch am häufigsten.
2: Treffen Positron und Elektron zusammen, wird ihre ganze Masse zu Strahlung. Weil der Impuls vorher fast null war, müssen zwei Photonen in genau entgegengesetzte Richtungen fliegen.
3: Sprechen zwei Detektoren gleichzeitig an, lag die Quelle irgendwo auf der Linie dazwischen. Viele solcher Linien kreuzen sich im Tumor.
X: Beim Zerstrahlen entsteht ein einzelnes Photon.
R: Es müssen mindestens zwei sein, sonst wäre der Impuls nicht erhalten.
M: Zwei Photonen, 180 Grad, eine Linie. Viele Linien, ein Ort.

## app-mrt-scanner
T: Stimmgabeln im Körper
A: Singst du neben einer Gitarre den richtigen Ton, schwingt die passende Saite mit. Das MRT singt mit Radiowellen, und die Wasserstoffkerne in deinem Körper antworten.
F: Wie macht man Bilder vom Gehirn ganz ohne Röntgenstrahlung?
1: Wasserstoffkerne sind winzige Magnete. Im starken Feld stellen sie sich darin auf, und ein kleiner Überschuss zeigt in Feldrichtung. Der reicht für ein Signal.
2: Der Kern kippt nicht einfach um, sondern kreiselt um die Feldrichtung. Ein stärkeres Feld dreht stärker, also kreiselt er schneller.
3: Nur eine Radiowelle mit genau diesem Takt kann die Kerne umkippen, wie beim Schaukeln. Danach kreiseln sie gemeinsam weiter und senden selbst eine messbare Welle.
X: Das MRT arbeitet mit Radioaktivität, weil Kernspin im Namen steckt.
R: Es ist ganz ohne ionisierende Strahlung. Genutzt werden nur Magnetfeld und Radiowellen.
M: Feld gibt den Takt vor, Radiowelle trifft ihn, Körper antwortet.

## cap-cern-detector
T: Spuren im Schnee lesen
A: Jäger erkennen Tiere an ihren Spuren. Physiker am CERN machen dasselbe: Jede Teilchensorte hinterlässt in den Schichten des Detektors ihr eigenes Muster.
F: Wie erkennt man ein Teilchen, das nur einen winzigen Moment existiert?
1: Nur geladene Teilchen hinterlassen hier Punkte, und das Magnetfeld biegt ihre Bahn. Wenig gebogen heißt viel Impuls.
2: Elektronen und Photonen lösen im ersten dichten Material eine Lawine aus und bleiben stecken. Protonen und Neutronen kommen weiter und brauchen die nächste, dickere Schicht.
3: Myonen sind schwer genug, um kaum Strahlung zu verlieren, und spüren die Kernkraft nicht. Deshalb kommen sie als einzige sichtbare Teilchen ganz außen an.
X: Neutrinos sieht man in den äußersten Kammern.
R: Sie fliegen spurlos durch. Man bemerkt sie nur daran, dass in der Summe Impuls fehlt.
M: Wo es steckenbleibt, verrät, was es ist.

## cap-medical-imaging
T: Drei Werkzeuge, ein Körper
A: Gebrochener Arm: Röntgen. Baby im Bauch: Ultraschall. Kreuzband: MRT. Jedes Gerät fragt den Körper etwas anderes.
F: Warum braucht ein Krankenhaus drei verschiedene Geräte?
1: Röntgenlicht wird umso stärker verschluckt, je schwerer die Atome sind. Kalzium im Knochen schluckt viel, Weichteile wenig, darum sind Knochen im Bild hell.
2: Schall wird an Grenzen zurückgeworfen. Zwischen Luft und Haut ist der Unterschied so groß, dass ohne Gel fast nichts in den Körper gelangt.
3: Das MRT misst die Wasserstoffkerne. Weichteile enthalten viel Wasser, und zwar unterschiedlich gebunden, daher der gute Kontrast.
X: MRT-Bilder sind bessere Röntgenbilder.
R: Beide messen völlig Verschiedenes. Knochenbrüche zeigt Röntgen schneller, Bänder und Gehirn zeigt das MRT besser.
M: Röntgen fragt nach schwer, Ultraschall nach Grenzen, MRT nach Wasser.
`;
