/** Lerntexte Thermodynamik, Astrophysik, Strömung. Format siehe lessonFormat.ts. */
export const LESSONS_WAERME_ASTRO_STROEMUNG = `
## th-ideal-gas
T: Der Reifendruck im Winter
A: Beim ersten Frost meldet das Auto plötzlich zu wenig Reifendruck. Es ist keine Luft entwichen, die Teilchen sind nur langsamer geworden.
F: Was drückt da eigentlich von innen gegen den Reifen?
1: Temperatur ist nichts anderes als die mittlere Bewegungsenergie der Teilchen. Heißer heißt schneller, und bei 0 Kelvin ginge es nicht mehr langsamer.
2: Jedes Teilchen, das abprallt, gibt der Wand einen kleinen Stoß. Milliarden davon pro Sekunde fühlen sich wie ein gleichmäßiger Druck an. Weniger Platz heißt häufigere Treffer.
3: Mehr Teilchen, mehr Temperatur oder weniger Raum: Alles drei erhöht die Stöße. Die Gasgleichung fasst das in einer Zeile zusammen.
X: Verdoppelt man die Temperatur von 20 auf 40 Grad Celsius, verdoppelt sich der Druck.
R: Man muss in Kelvin rechnen. Von 293 K auf 313 K sind es nur 7 Prozent mehr.
M: Druck ist Trommelfeuer. Immer in Kelvin rechnen.

## th-phase-diagram
T: Nudeln kochen auf dem Mount Everest
A: Auf dem Everest kocht Wasser schon bei etwa 70 Grad, die Nudeln werden nicht gar. Im Schnellkochtopf ist es umgekehrt: 120 Grad und in Minuten fertig.
F: Warum hängt der Siedepunkt vom Druck ab?
1: Zum Sieden müssen sich Dampfblasen gegen den Druck von außen behaupten. Weniger Luftdruck heißt, sie schaffen es schon bei niedrigerer Temperatur.
2: An einem einzigen Punkt sind Schmelzen, Verdampfen und Sublimieren im Gleichgewicht. Weil er so eindeutig ist, hat man damit lange die Temperaturskala festgelegt.
3: Mit steigendem Druck wird Dampf immer dichter, die Flüssigkeit dagegen dünner. Irgendwann sind beide gleich dicht, dann gibt es keinen Unterschied mehr.
X: Kochendes Wasser wird heißer, wenn man die Platte hochdreht.
R: Es bleibt bei der Siedetemperatur. Die Zusatzenergie macht nur mehr Dampf.
M: Weniger Druck, früher Blasen.

## found-heat-conduction
T: Löffel im heißen Tee
A: Der Metalllöffel wird oben heiß, der Holzlöffel nicht. Und eine Metallbank fühlt sich kälter an als eine Holzbank, obwohl beide gleich warm sind.
F: Wie kommt die Wärme durch den Löffel, obwohl sich kein Material bewegt?
1: Heiß heißt, dass die Atome stark wackeln. Sie stoßen ihre Nachbarn an und geben die Bewegung weiter. In Metallen helfen freie Elektronen und transportieren die Energie viel schneller.
2: Je größer der Temperaturunterschied auf kurzer Strecke, desto mehr Energie wird pro Sekunde weitergereicht. Mehr Querschnitt heißt mehr parallele Wege.
X: Metall ist kälter als Holz.
R: Beide haben Raumtemperatur. Metall zieht nur die Wärme schneller aus deiner Hand.
M: Du fühlst nicht Temperatur, sondern wie schnell Wärme abfließt.

## th-heat-transfer
T: Zwei dünne Pullis
A: Zwei dünne Pullis übereinander halten wärmer als ein dicker. Die Luft dazwischen dämmt. Genau so funktioniert auch eine Hauswand.
F: Warum bringen 12 cm Dämmung mehr als ein Meter Ziegel?
1: Der Wärmestrom ist durch alle Schichten gleich groß. Wo er schwer durchkommt, braucht es einen großen Temperaturunterschied, deshalb fällt die Temperatur in der Dämmung am steilsten.
2: Der U-Wert sagt, wie viele Watt pro Quadratmeter und Grad Unterschied verloren gehen. Mehr Fläche oder mehr Kälte draußen vergrößert den Verlust im gleichen Verhältnis.
3: Eine Betonplatte, die durch die Dämmung geht, ist wie ein Loch im Pulli. Innen wird die Stelle kalt, Luftfeuchtigkeit schlägt sich nieder, und es schimmelt.
X: Dämmung macht das Haus warm.
R: Sie erzeugt keine Wärme, sie lässt sie nur langsamer hinaus. Im Sommer hält sie sie genauso draußen.
M: Dämmung bremst, sie heizt nicht.

## th-pv-process
T: Die heiße Luftpumpe
A: Pumpst du kräftig einen Fahrradreifen auf, wird die Pumpe unten heiß. Nicht durch Reibung, sondern weil du die Luft zusammendrückst.
F: Wohin geht die Arbeit, wenn man Gas zusammendrückt?
1: Arbeit ist Kraft mal Weg. Beim Kolben wird daraus Druck mal Volumenänderung, und das ist genau die Fläche unter der Kurve im p-V-Diagramm.
2: Im idealen Gas ziehen sich die Teilchen nicht an, also steckt die gesamte Energie in ihrer Bewegung. Und deren Maß ist allein die Temperatur.
3: Energie kommt nicht aus dem Nichts. Steckt man Arbeit hinein und lässt keine Wärme hinaus, muss das Gas heißer werden.
X: Wärme und Temperatur sind dasselbe.
R: Temperatur beschreibt den Zustand, Wärme ist Energie, die übertragen wird. Gas kann heißer werden ganz ohne Wärmezufuhr, nur durch Arbeit.
M: Was reinkommt, ob Arbeit oder Wärme, landet in der inneren Energie.

## th-heat-pump
T: Der Kühlschrank andersherum
A: Hinter dem Kühlschrank ist es warm: Er schafft Wärme von drinnen nach draußen. Eine Wärmepumpe macht dasselbe, nur kühlt sie den Garten und heizt dein Zimmer.
F: Wie kann man aus 1 kWh Strom 4 kWh Wärme bekommen, ohne die Physik zu betrügen?
1: Das Kältemittel siedet schon weit unter null Grad. Selbst kalte Außenluft ist für es noch warm und bringt es zum Verdampfen. Dabei nimmt es Energie auf.
2: Zusammendrücken macht Gas heiß, wie bei der Luftpumpe. Danach ist es wärmer als das Heizungswasser, und nur dann fließt die Wärme von selbst dorthin.
3: Es kondensiert und gibt alles wieder ab: die Wärme von draußen und den Strom obendrauf. Deshalb kommt mehr Wärme heraus, als Strom hineinging.
X: Ein COP von 4 heißt 400 Prozent Wirkungsgrad, also Energie aus dem Nichts.
R: Drei Viertel der Wärme kommen aus der Umgebung. Der Strom transportiert sie nur.
M: Strom pumpt, Umwelt liefert. Kleiner Temperaturunterschied, wenig Strom.

## th-entropy
T: Das Zimmer räumt sich nicht von selbst auf
A: Es gibt unendlich viele Arten, wie dein Zimmer unordentlich sein kann, aber nur wenige, wie es ordentlich ist. Zufall führt deshalb immer zur Unordnung.
F: Warum läuft die Zeit nur in eine Richtung?
1: Es gibt nur eine Möglichkeit, dass alle Teilchen links sind, aber riesig viele, bei denen sie sich ungefähr gleich verteilen. Jede einzelne ist gleich wahrscheinlich.
2: Das Gas „will“ nichts. Es wechselt zufällig den Zustand und landet fast immer dort, wo es die meisten Möglichkeiten gibt. Ein Rückweg wäre erlaubt, nur unvorstellbar unwahrscheinlich.
3: Ein Dämon, der sortiert, muss sich merken, welches Teilchen wohin gehört. Seinen Speicher wieder zu löschen, erzeugt mindestens so viel Entropie, wie er gespart hat.
X: Entropie kann niemals abnehmen.
R: In einem Teil schon, etwa im Kühlschrank. Nur insgesamt, mit der Umgebung zusammen, nimmt sie nie ab.
M: Die Natur geht dorthin, wo es die meisten Möglichkeiten gibt.

## th-blackbody
T: Vom Herdplatten-Rot zum Sternen-Blau
A: Eine Herdplatte glüht rot, ein Schweißbrenner bläulich weiß. An der Farbe allein kann man ablesen, wie heiß etwas ist, sogar bei Sternen.
F: Warum glühen heiße Dinge erst rot und nicht gleich blau?
1: Temperatur heißt zitternde Ladungen, und zitternde Ladungen senden elektromagnetische Wellen aus. Deshalb strahlt alles, auch du, nur im unsichtbaren Infrarot.
2: Die alte Physik gab jeder möglichen Welle gleich viel Energie. Kurze Wellen gibt es unendlich viele, also käme unendlich viel Energie heraus. Dann würde dich jeder Ofen mit UV grillen.
3: Planck erlaubte nur ganze Portionen $h f$. Für kurze Wellen sind die Portionen so groß, dass die Wärme sie kaum bezahlen kann. Die Kurve fällt also wieder ab.
X: Schwarze Körper senden kein Licht aus.
R: Sie verschlucken alles, strahlen aber selbst besonders gut. Die Sonne ist fast ein perfekter schwarzer Körper.
M: Heißer heißt heller und blauer.

## th-greenhouse
T: Die Bettdecke der Erde
A: Unter der Bettdecke wird es warm, obwohl sie nicht heizt. Sie lässt die Wärme nur langsamer weg. CO₂ macht das mit der Erde.
F: Wie kann ein Gas, das man nicht sieht, einen ganzen Planeten wärmen?
1: Wolken, Eis und Wüsten werfen etwa 30 Prozent des Sonnenlichts zurück. Der Rest wird verschluckt. Der Faktor 4 kommt daher, dass die Sonne eine Scheibe trifft, die Erde aber als Kugel abstrahlt.
2: Ein Körper wird so lange wärmer, bis er genauso viel abstrahlt, wie er bekommt. Ohne Atmosphäre wäre dieses Gleichgewicht schon bei minus 18 Grad erreicht.
3: Sonnenlicht kommt fast ungehindert durch, die Wärmestrahlung der Erde dagegen nicht. Treibhausgase verschlucken sie und strahlen einen Teil zurück nach unten.
X: Der Treibhauseffekt ist durch das Ozonloch entstanden.
R: Das sind zwei verschiedene Dinge. Ozon hält UV-Strahlung ab, Treibhausgase halten Wärmestrahlung zurück.
M: Licht rein, Wärme schwer raus.

## cap-climate-albedo
T: Schwarzes T-Shirt im Sommer
A: Im schwarzen T-Shirt schwitzt du mehr als im weißen. Schmilzt helles Eis, trägt die Erde plötzlich Schwarz, und zwar genau dann, wenn es ohnehin schon wärmer wird.
F: Was ist ein Kipppunkt, und warum kommt man nicht einfach zurück?
1: Mehr CO₂ lässt weniger Wärmestrahlung entkommen. Es kommt also mehr herein als hinaus, bis die Erde warm genug ist, um das auszugleichen.
2: Weniger Eis heißt weniger Spiegel, also mehr verschluckte Sonne, also noch weniger Eis. Die Wirkung verstärkt ihre eigene Ursache.
3: Wasser braucht extrem viel Energie zum Erwärmen. Die Ozeane schlucken den Großteil der Wärme und verzögern alles. Wir spüren deshalb heute noch nicht die volle Wirkung.
X: Stoppen wir den CO₂-Ausstoß, wird es sofort wieder kühler.
R: Das CO₂ bleibt sehr lange in der Luft und der Ozean reagiert träge. Die Erwärmung stoppt, geht aber nur sehr langsam zurück.
M: Weniger Eis, weniger Spiegel, noch weniger Eis.

## th-car-brake
T: Glühende Bremsen am Pass
A: Wer den Alpenpass nur mit der Bremse hinunterfährt, riecht irgendwann verbrannte Bremsbeläge, und das Pedal wird weich. Fahrlehrer sagen deshalb: Gang runter.
F: Wohin verschwindet die Energie von zwei Tonnen Auto?
1: Bewegungsenergie wächst mit $v^2$. Doppeltes Tempo heißt viermal so viel Energie, die beim Bremsen weg muss.
2: Die Bremsscheibe wiegt nur wenige Kilo und muss alles aufnehmen. Wird sie zu heiß, verdampft Material im Belag, und dieses Gas wirkt wie ein Schmierfilm.
3: Der Elektromotor kann andersherum laufen. Dann macht er aus Bewegung wieder Strom statt Wärme, und die Bremse bleibt kühl.
X: Gute Bremsen vernichten Energie.
R: Sie wandeln sie nur in Wärme um. Deshalb müssen sie vor allem Wärme loswerden können.
M: Bremsen heißt heizen.

## ast-rocket
T: Der losgelassene Luftballon
A: Lässt du einen aufgeblasenen Ballon los, saust er davon. Er stößt sich nicht an der Luft im Zimmer ab, sondern an der, die er selbst hinauswirft. Darum funktioniert das auch im All.
F: Warum besteht eine Rakete zu rund 90 Prozent aus Treibstoff?
1: Das Gas wird nach unten geschleudert, die Rakete bekommt denselben Impuls nach oben. Abheben kann sie nur, wenn dieser Schub größer ist als ihr Gewicht.
2: Unten ist die Luft dicht, aber die Rakete langsam. Oben ist sie schnell, aber die Luft dünn. Dazwischen gibt es einen Moment, in dem die Belastung am größten ist.
3: Leere Tanks sind nutzloses Gewicht, das man mitbeschleunigen müsste. Wirft man sie ab, bringt derselbe Treibstoff viel mehr Tempo.
X: Die Rakete drückt sich vom Boden oder der Luft ab.
R: Sie stößt sich von ihrem eigenen Treibstoff ab. Im Vakuum funktioniert sie sogar besser.
M: Gas nach hinten, Rakete nach vorn. Ballast abwerfen.

## ast-hohmann
T: Umspuren auf der Kreisbahn
A: Um zum Mars zu kommen, zielt man nicht auf den Mars. Man gibt einmal kräftig Gas, segelt dann acht Monate ohne Antrieb und bremst sich nicht ab, sondern gibt am Ende noch einmal Gas.
F: Warum fliegt man zum Mars nicht einfach geradeaus?
1: Auf der Kreisbahn passt das Tempo genau: Die Sonde fällt so schnell um die Sonne herum, wie sie an ihr vorbeifliegt.
2: Mehr Tempo als nötig trägt sie weiter nach außen, die Bahn wird zur Ellipse. Unterwegs wird sie langsamer, weil die Gravitation an ihr zieht, genau wie ein hochgeworfener Ball.
3: Oben angekommen ist sie zu langsam für die äußere Kreisbahn und würde zurückfallen. Ein zweiter Schub hält sie dort.
X: Weiter außen kreisende Planeten sind schneller, weil ihr Weg länger ist.
R: Sie sind langsamer. Weiter weg ist die Anziehung schwächer, also reicht weniger Tempo.
M: Zweimal kurz Gas geben, dazwischen gleiten.

## ast-swingby-lagrange
T: Tennisball gegen fahrenden Zug
A: Wirfst du einen Tennisball gegen die Front eines fahrenden Zuges, kommt er viel schneller zurück. Der Zug merkt nichts davon. So holen sich Raumsonden Schwung bei Jupiter.
F: Woher nimmt die Sonde das zusätzliche Tempo ganz ohne Treibstoff?
1: Von Jupiter aus gesehen kommt die Sonde genauso schnell wieder heraus, wie sie hineinkam, nur in anderer Richtung. Jupiter bewegt sich aber selbst, und dieses Tempo kommt aus Sicht der Sonne obendrauf.
2: Was die Sonde an Impuls gewinnt, verliert Jupiter. Er ist so unvorstellbar schwer, dass man davon nichts merkt.
3: An fünf Stellen passen die Anziehung von Sonne und Erde genau zur Kreisbewegung. Dort kann ein Teleskop mit der Erde mitlaufen, fast ohne Treibstoff.
X: Jupiters Anziehung beschleunigt die Sonde dauerhaft.
R: Beim Entfernen bremst sie genauso stark wieder ab. Der Gewinn kommt allein aus Jupiters eigener Bewegung.
M: Schwung borgen beim Planeten.

## cap-rocket-orbit
T: Nicht hoch, sondern schnell
A: Bis ins All sind es nur 100 km, das ist näher als die nächste Großstadt. Schwer ist nicht die Höhe, sondern das Tempo: 28 000 km/h zur Seite, damit man nicht wieder herunterfällt.
F: Warum kippt die Rakete schon kurz nach dem Start zur Seite?
1: Das Tempo steigt, die Luft wird dünner. Das Produkt aus beiden hat dazwischen ein Maximum, dort wird der Schub oft kurz gedrosselt.
2: Die leere erste Stufe wäre nur noch Ballast. Ohne sie muss die zweite viel weniger Masse beschleunigen.
3: Man fällt immer, auch im Orbit. Ist man schnell genug, krümmt sich die Erde unter einem genauso schnell weg. Dafür braucht man Tempo zur Seite, nicht nach oben.
X: Im Orbit wirkt keine Schwerkraft mehr.
R: Sie wirkt fast so stark wie am Boden und hält die Kapsel auf der Kreisbahn.
M: Orbit heißt: so schnell seitlich, dass du die Erde beim Fallen verfehlst.

## ast-tides-roche
T: Ebbe und Flut
A: An der Nordsee kommt die Flut zweimal am Tag, nicht einmal. Dabei steht der Mond doch nur auf einer Seite.
F: Warum gibt es auch auf der mondabgewandten Seite einen Flutberg?
1: Der Mond zieht an der nahen Seite stärker als an der Erdmitte und an der fernen schwächer. Entscheidend ist der Unterschied zur Mitte, und der zeigt auf beiden Seiten nach außen.
2: Auf der nahen Seite wird das Wasser stärker gezogen als die Erde, auf der fernen Seite bleibt es zurück. Die Erde dreht sich unter beiden Bergen hindurch.
3: Kommt ein Mond zu nah, wird dieser Unterschied größer als seine eigene Schwerkraft. Dann hält ihn nichts mehr zusammen, und aus dem Mond werden Ringe.
X: Der zweite Flutberg entsteht durch die Fliehkraft allein.
R: Entscheidend ist, dass die Anziehung mit dem Abstand abnimmt. Wäre sie überall gleich, gäbe es gar keine Gezeiten.
M: Gezeiten sind Unterschiede: nah wird gezogen, fern bleibt zurück.

## ast-exoplanet
T: Eine Mücke vor dem Scheinwerfer
A: Fliegt eine Mücke vor einem Scheinwerfer in vielen Kilometern Entfernung vorbei, wird er minimal dunkler. So findet man Planeten, die niemand je gesehen hat.
F: Wie entdeckt man einen Planeten, der im Licht seines Sterns völlig untergeht?
1: Nur wenn wir genau auf die Kante der Bahn schauen, zieht der Planet vor dem Stern vorbei. Bei den meisten Systemen ist das leider nicht so.
2: Der Planet verdeckt eine kleine Kreisscheibe. Wie viel Licht fehlt, ist das Verhältnis der Flächen, also der Radien im Quadrat.
3: Auch der Stern bewegt sich ein wenig, weil beide um den gemeinsamen Schwerpunkt kreisen. Kommt er auf uns zu, wird sein Licht etwas blauer, entfernt er sich, etwas röter.
X: Man sieht den Planeten als dunklen Punkt.
R: Man sieht nur, dass das Licht insgesamt minimal schwächer wird. Der Stern bleibt ein Punkt.
M: Schatten verrät die Größe, Wackeln verrät die Masse.

## ast-hrd
T: Ein Klassenfoto der Sterne
A: Fotografiert man alle Menschen einer Stadt, sieht man Babys, Kinder und Alte gleichzeitig und versteht, wie ein Leben abläuft. Genauso liest man das Leben der Sterne aus einem Diagramm.
F: Kein Mensch lebt lang genug, um einen Stern altern zu sehen. Woher wissen wir es trotzdem?
1: Die Farbe verrät die Temperatur. Blau ist heiß, rot ist kühl, genau wie bei glühendem Metall.
2: Mehr Masse drückt stärker auf den Kern, dort wird es heißer und die Fusion läuft rasend schnell. Große Sterne leuchten deshalb gewaltig, leben aber kurz.
3: Ist im Kern der Wasserstoff aufgebraucht, schrumpft er und wird heißer, die Hülle bläht sich auf. Am Ende bleibt bei Sternen wie der Sonne nur der heiße, winzige Kern.
X: Große Sterne leben länger, weil sie mehr Brennstoff haben.
R: Sie verbrauchen ihn unverhältnismäßig schneller und leben deshalb viel kürzer.
M: Schwer heißt hell, heiß und kurzlebig.

## ast-redshift
T: Punkte auf dem Luftballon
A: Male Punkte auf einen Luftballon und puste ihn auf. Jeder Punkt entfernt sich von jedem anderen, und die weit entfernten am schnellsten. Keiner ist die Mitte.
F: Woher wissen wir, dass das Universum größer wird?
1: Wasserstoff leuchtet überall mit denselben Farben. Kennt man das Muster, erkennt man es auch dann wieder, wenn es verschoben ist.
2: Das Licht reist durch einen Raum, der unterwegs wächst. Die Welle wird mitgedehnt, wie eine aufgemalte Welle auf dem Ballon.
3: Doppelt so viel Raum dazwischen heißt doppelt so viel neuer Raum pro Sekunde. Darum wächst die Fluchtgeschwindigkeit mit der Entfernung.
X: Die Galaxien fliegen vom Ort des Urknalls weg.
R: Der Raum selbst dehnt sich überall aus. Es gibt keinen Mittelpunkt.
M: Weiter weg, röter, schneller.

## ast-blackhole
T: Der Wasserfall ohne Zurück
A: Ein Schwimmer vor einem Wasserfall kommt ab einer bestimmten Stelle nicht mehr dagegen an, egal wie schnell er schwimmt. Beim schwarzen Loch ist sogar das Licht zu langsam.
F: Wie kann Licht gefangen sein, obwohl es keine Masse hat?
1: Je kleiner man eine Masse zusammendrückt, desto höher wird an ihrer Oberfläche die Fluchtgeschwindigkeit. Bei einem bestimmten Radius erreicht sie $c$, und schneller geht nicht.
2: Etwas weiter außen ist die Raumzeit so gekrümmt, dass Licht im Kreis laufen könnte. Die kleinste Störung lässt es aber hineinfallen oder entkommen.
3: Masse krümmt den Raum, und Licht nimmt darin den geradesten Weg. Von außen sieht dieser Weg gebogen aus, deshalb wirkt ein schwarzes Loch wie eine Linse.
X: Schwarze Löcher saugen alles in ihrer Umgebung ein.
R: Aus der Ferne wirken sie wie jede andere gleich schwere Masse. Würde die Sonne zum schwarzen Loch, kreiste die Erde unverändert weiter.
M: Ab dem Horizont führt jeder Weg nach innen.

## fluid-archimedes
T: Stahl geht unter, Stahlschiffe nicht
A: Ein Nagel versinkt, ein Containerschiff aus Stahl schwimmt. Der Unterschied ist nicht das Material, sondern wie viel Wasser zur Seite gedrückt wird.
F: Warum wird man im Wasser leichter?
1: Tiefer unten lastet mehr Wasser über einem. Pro 10 Meter kommt etwa so viel Druck dazu, wie die gesamte Lufthülle ausübt.
2: Von unten drückt das Wasser stärker als von oben, weil es dort tiefer ist. Dieser Überschuss ist der Auftrieb. Er ist genau so groß wie das Gewicht des verdrängten Wassers.
3: Wiegt der Körper weniger als das Wasser, das er verdrängt, steigt er. Wiegt er mehr, sinkt er. Das hängt allein an der mittleren Dichte.
X: Schwere Dinge gehen unter, leichte schwimmen.
R: Es zählt die Dichte, nicht das Gewicht. Ein Baumstamm schwimmt, ein Kieselstein nicht.
M: Auftrieb gleich Gewicht des verdrängten Wassers.

## fluid-venturi
T: Daumen auf dem Gartenschlauch
A: Hältst du den Daumen halb auf den Schlauch, schießt das Wasser viel weiter. In der Engstelle muss es schneller werden, und erstaunlicherweise sinkt dort der Druck.
F: Warum ist der Druck ausgerechnet an der engsten Stelle am kleinsten?
1: Wasser lässt sich nicht zusammendrücken. Pro Sekunde muss durch die Engstelle dieselbe Menge wie überall, also muss es dort schneller fließen. Halber Durchmesser heißt ein Viertel Fläche.
2: Schneller werden kostet Energie, und die kommt aus dem Druck. Weil Bewegungsenergie mit $v^2$ wächst, sinkt der Druck sehr deutlich.
3: Sinkt der Druck weit genug, kocht das Wasser sogar bei Zimmertemperatur. Die Dampfblasen stürzen danach wieder zusammen und schlagen winzige Löcher in Metall.
X: In der Engstelle wird das Wasser zusammengepresst, der Druck steigt.
R: Der Druck sinkt dort. Er wird gebraucht, um das Wasser zu beschleunigen.
M: Schneller heißt weniger Druck.

## fluid-reynolds
T: Dellen im Golfball
A: Ein glatter Golfball flöge nur etwa halb so weit wie einer mit Dellen. Eine raue Oberfläche kann also besser sein als eine glatte.
F: Wann strömt Luft ruhig, und wann wird sie wild?
1: Zähigkeit hält die Strömung zusammen wie Honig, Trägheit reißt sie auseinander. Die Reynolds-Zahl vergleicht beide. Klein heißt ruhig, groß heißt wirbelig.
2: Hinter einem stumpfen Körper kann die Luft der Form nicht folgen. Es entsteht ein Bereich mit wenig Druck, der den Körper nach hinten zieht.
3: Kleine Wirbel an der Oberfläche mischen schnelle Luft nach innen. Dadurch bleibt die Strömung länger anliegen, der Sog dahinter wird kleiner.
X: Turbulenz erhöht immer den Widerstand.
R: Direkt an der Oberfläche kann sie ihn senken, weil sich die Strömung später ablöst.
M: Nicht die Spitze zählt, sondern das Heck.

## aero-airfoil
T: Die Hand aus dem Autofenster
A: Halte die Hand flach aus dem Fenster und kippe sie leicht: Sie wird nach oben gedrückt. Kippst du sie zu steil, wird sie nur noch nach hinten gerissen.
F: Wie trägt Luft ein 70 Tonnen schweres Flugzeug?
1: Der Flügel lenkt Luft nach unten ab. Wer etwas nach unten schiebt, wird selbst nach oben geschoben. Gleichzeitig strömt die Luft oben schneller und hat dort weniger Druck.
2: Mehr Tempo heißt mehr Luft pro Sekunde, und jede Portion wird stärker abgelenkt. Beides wächst mit $v$, zusammen also mit $v^2$.
3: Bei zu steilem Winkel kann die Luft der Oberseite nicht mehr folgen und reißt ab. Der Unterdruck verschwindet, und das Flugzeug sackt durch.
X: Die Luft oben muss schneller sein, um gleichzeitig hinten anzukommen.
R: Sie kommt sogar früher an. Es gibt keinen Grund, dass sich die Teilchen hinten wieder treffen.
M: Luft nach unten, Flügel nach oben. Zu steil reißt ab.

## fluid-magnus
T: Die Bananenflanke
A: Ein Freistoß fliegt an der Mauer vorbei und dreht sich dann ins Tor. Ohne Drall wäre er am Pfosten vorbeigegangen.
F: Was zieht den Ball mitten in der Luft zur Seite?
1: Der rotierende Ball nimmt durch Reibung eine dünne Luftschicht mit. Auf einer Seite läuft sie mit dem Fahrtwind, auf der anderen dagegen.
2: Auf der mitlaufenden Seite löst sich die Luft später ab und strömt schneller, dort ist weniger Druck. Insgesamt wird die Luft zur einen Seite gelenkt, der Ball zur anderen.
3: Die Kraft steht immer quer zur Flugrichtung, also wird die Bahn gebogen. Dieselbe Kraft an riesigen drehenden Zylindern schiebt Schiffe an.
X: Der Ball wird vom Wind weggedrückt.
R: Es geht auch bei völliger Windstille. Entscheidend sind Drall und eigene Geschwindigkeit.
M: Drall plus Tempo gleich Kurve.

## cap-wind-turbine
T: Warum Windräder so riesig sind
A: Ein großes Windrad überstreicht mehr Fläche als zwei Fußballfelder. Und schon etwas mehr Wind macht einen gewaltigen Unterschied.
F: Warum kann ein Windrad niemals die ganze Windenergie nutzen?
1: Doppelter Wind bringt doppelt so viel Luft pro Sekunde, und jedes Kilo hat viermal so viel Energie. Zwei mal vier ergibt acht.
2: Würde das Rad die Luft ganz stoppen, staute sie sich und nichts käme nach. Nimmt es zu wenig, geht Energie verloren. Der beste Kompromiss lässt ein Drittel des Tempos übrig.
3: Im Generator dreht sich ein Magnet zwischen drei versetzten Spulen. Der Fluss ändert sich ständig, und das induziert drei zeitlich versetzte Wechselspannungen.
X: Mit besserer Technik schafft man irgendwann 100 Prozent.
R: Die Grenze von 59 Prozent kommt aus Energie- und Impulserhaltung, nicht aus der Technik.
M: Doppelter Wind, achtfache Leistung. Mehr als 59 Prozent geht nie.

## cap-highspeed-train
T: Mit 300 in den Gegenwind
A: Bei 300 km/h spürst du im ICE fast nichts. Draußen arbeitet der Zug aber fast nur noch gegen die Luft, die er zur Seite schieben muss.
F: Warum braucht ein ICE bei 300 so viel mehr Energie als bei 200?
1: Bei fester Leistung gilt Kraft gleich Leistung durch Tempo. Je schneller, desto weniger Zugkraft bleibt übrig, während der Luftwiderstand wächst. Wo beide gleich sind, ist Schluss.
2: In der Kurve braucht der Zug eine Kraft nach innen. Sind die Schienen geneigt, liefert ein Teil des Gewichts sie schon mit. Es drückt weniger auf Schienen und Fahrgäste.
3: Magnete dicht über der Schiene erzeugen darin Wirbelströme, die sich gegen die Bewegung wehren. Gebremst wird ohne Verschleiß, die Energie landet in der Schiene.
X: Der schwere Zug braucht vor allem Energie, um seine Masse zu bewegen.
R: Bei konstantem Tempo zählt fast nur der Luftwiderstand. Die Masse kostet beim Beschleunigen und am Berg.
M: Langsam kämpft gegen Masse, schnell gegen Luft.

## cap-reentry
T: Der Bauchklatscher aus dem All
A: Eine Raumkapsel kommt mit 28 000 km/h zurück. Zu steil, und sie verglüht oder zerbricht. Zu flach, und sie hüpft wieder ab wie ein flacher Stein auf dem Wasser.
F: Warum ist die Kapsel vorne stumpf und nicht spitz?
1: Ein Bremsschub von wenigen Prozent reicht, um in die Atmosphäre einzutauchen. Der Winkel entscheidet dann, wie schnell es dichter wird.
2: Die Luft kann nicht schnell genug ausweichen und wird extrem zusammengedrückt, davon wird sie heiß. Vor einer stumpfen Form bleibt die heiße Schicht auf Abstand, statt direkt anzuliegen.
3: Die Luft wird so heiß, dass Elektronen frei werden. Diese schwingen mit Funkwellen mit und werfen sie zurück, deshalb ist die Kapsel minutenlang nicht erreichbar.
X: Die Hitze entsteht durch Reibung an der Luft.
R: Der größte Teil entsteht durch das Zusammendrücken der Luft vor der Kapsel.
M: Stumpf bremst besser und bleibt kühler.

## aero-ground-effect
T: Pelikane knapp über dem Wasser
A: Pelikane gleiten oft minutenlang direkt über der Wasseroberfläche, ohne mit den Flügeln zu schlagen. Der Boden hilft ihnen dabei.
F: Warum schwebt ein Flugzeug kurz vor dem Aufsetzen noch ein Stück weiter?
1: Unter dem Flügel ist der Druck höher als oben. An den Spitzen strömt die Luft deshalb außen herum nach oben und bildet Wirbel. Diese Wirbel kosten Energie.
2: Bei langen, schmalen Flügeln betrifft das nur einen kleinen Teil. Hochgeklappte Spitzen behindern die Strömung zusätzlich.
3: Dicht am Boden ist kein Platz für große Wirbel. Der Widerstand sinkt, und das Flugzeug gleitet weiter.
X: Unter dem Flügel bildet sich ein Luftkissen wie beim Luftkissenboot.
R: Der Haupteffekt ist, dass die Randwirbel gestört werden und der Widerstand sinkt.
M: Kein Platz für Wirbel, weniger Widerstand.

## aero-supersonic
T: Die Bugwelle am Himmel
A: Ein schnelles Boot zieht eine V-förmige Welle hinter sich her. Ein Überschallflugzeug auch, nur in der Luft. Wenn sie dich erreicht, hörst du den Knall.
F: Hört man den Überschallknall nur in dem Moment, in dem die Schallmauer durchbrochen wird?
1: Über dem Flügel ist die Luft schneller als das Flugzeug selbst. Dort wird die Schallgeschwindigkeit schon erreicht, wenn das Flugzeug noch darunter ist.
2: Der Schall kommt nicht mehr nach vorne weg und wird zu einem Kegel zusammengeschoben. Je schneller das Flugzeug, desto spitzer wird er.
3: An Nase und Heck springt der Luftdruck schlagartig. Beide Sprünge wandern mit dem Flugzeug über das Land, deshalb hört man zwei Schläge.
X: Es knallt genau einmal beim Durchbrechen der Schallmauer.
R: Der Kegel wird die ganze Zeit mitgezogen. Jeder am Boden hört ihn, wenn er über ihn hinwegzieht.
M: Schneller als der eigene Schall, dann zieht man einen Kegel hinter sich her.

## aero-flight-stability
T: Der Papierflieger mit Büroklammer
A: Ein Papierflieger schmiert ab, bis du vorne eine Büroklammer ansteckst. Plötzlich fliegt er ruhig geradeaus.
F: Warum muss das Gewicht beim Flugzeug vorne liegen?
1: Das Gewicht zieht vorne nach unten, der Auftrieb hinten nach oben. Das würde die Nase senken, deshalb drückt das Höhenleitwerk hinten nach unten.
2: Hebt eine Böe die Nase, wächst der Auftrieb hinter dem Schwerpunkt und drückt sie wieder herunter. Liegt der Schwerpunkt zu weit hinten, passiert das Gegenteil.
3: Mit dem Leitwerk stellt man ein, bei welchem Winkel alles im Gleichgewicht ist. So muss der Pilot nicht dauernd gegenhalten.
X: Am besten liegt der Schwerpunkt genau im Auftriebspunkt.
R: Dann gibt es kein rückstellendes Moment. Jede Störung bliebe einfach bestehen.
M: Gewicht nach vorn, Flug wird ruhig.

## aero-turbofan
T: Der große Ventilator
A: Vorne am Triebwerk dreht sich ein Fan mit bis zu drei Metern Durchmesser. Der größte Teil der Luft geht gar nicht durch die Flamme, sondern außen vorbei.
F: Warum schiebt viel langsame Luft besser als wenig schnelle?
1: Zusammengepresste Luft liefert beim Verbrennen viel mehr nutzbare Energie. Deshalb bringt der Verdichter sie vor der Flamme auf etwa den 40-fachen Druck.
2: Das heiße Gas dreht hinten eine Turbine, die über eine Welle vorne den Fan antreibt. Die Verbrennung ist also vor allem der Motor für den Ventilator.
3: Schub hängt am Impuls, der Verbrauch aber an der Energie, und die wächst mit $v^2$. Viel Luft ein bisschen schneller zu machen, ist deshalb günstiger.
X: Der Schub kommt vor allem vom heißen Abgasstrahl.
R: Bei Verkehrsflugzeugen kommen über 80 Prozent vom kalten Luftstrom außen herum.
M: Viel Luft, wenig schneller: leise und sparsam.

## aero-rto-brake
T: Vollbremsung mit 300 Menschen
A: Ein Jet rast mit 250 km/h über die Startbahn, dann leuchtet eine Warnung auf. Bis zu einem bestimmten Tempo kann er noch anhalten. Danach muss er abheben, egal was passiert.
F: Warum klappen beim Bremsen Klappen auf den Flügeln hoch?
1: Solange die Flügel tragen, drücken die Räder kaum auf den Boden. Die Klappen zerstören den Auftrieb, damit das ganze Gewicht auf den Reifen lastet.
2: Mehr Anpressdruck heißt mehr Reibung. Dazu kommen die Triebwerke, die nach vorn blasen, und der Luftwiderstand.
3: Die gesamte Bewegungsenergie landet in den Bremsscheiben. Kohlenstoff verträgt weit über 1000 Grad, Stahl würde weich.
X: Der Pilot kann den Start bis zum Abheben jederzeit abbrechen.
R: Nur bis zur Entscheidungsgeschwindigkeit. Danach reicht die restliche Bahn nicht mehr zum Anhalten.
M: Erst Auftrieb weg, dann bremsen.
`;
