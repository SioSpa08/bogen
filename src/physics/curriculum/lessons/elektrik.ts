/** Lerntexte Elektrizität & Magnetismus. Format siehe lessonFormat.ts. */
export const LESSONS_ELEKTRIK = String.raw`
## found-ohm-water
T: Der Gartenschlauch
A: Drehst du den Hahn weiter auf, kommt mehr Wasser. Drückst du den Schlauch zusammen, kommt weniger. Druck ist wie Spannung, Wassermenge wie Strom, die Engstelle wie der Widerstand.
F: Wenn der Strom im Kreis läuft und nichts verloren geht: Was bezahlen wir dann eigentlich beim Strom?
1: Spannung sagt, wie viel Energie jede Ladung mitbekommt. Mehr Energie pro Ladung heißt mehr Antrieb, wie höherer Druck in der Leitung.
2: Im Leiter stoßen Elektronen ständig an schwingende Atome. Je mehr Hindernisse, desto weniger kommt pro Sekunde durch. Bei gleicher Spannung halbiert doppelter Widerstand den Strom.
3: Jede Ladung gibt beim Durchlaufen Energie ab ($U$), und pro Sekunde kommen $I$ Ladungen vorbei. Energie pro Ladung mal Ladung pro Zeit ist Energie pro Zeit, also Leistung.
X: Die Lampe verbraucht Strom, dahinter fließt weniger.
R: Vor und hinter der Lampe fließt genau gleich viel. Umgewandelt wird Energie, nicht Ladung.
M: U treibt, R bremst, I fließt.

## found-current
T: Die Fahrradkette
A: Trittst du in die Pedale, bewegt sich die ganze Kette sofort, obwohl jedes Glied langsam wandert. So ist es auch im Kabel: Die Elektronen kriechen mit weniger als 1 mm pro Sekunde, das Licht geht trotzdem sofort an.
F: Warum fliegt bei einem Kurzschluss die Sicherung raus?
1: Die Batterie trennt durch chemische Reaktionen Ladungen und hält so den Unterschied zwischen Plus und Minus aufrecht. Ohne diesen Unterschied hätte kein Elektron einen Grund loszulaufen.
2: Im ganzen Kreis stehen Elektronen Schlange. Der Gesamtwiderstand bestimmt, wie zügig sie gemeinsam vorankommen, deshalb zählt immer der ganze Kreis.
3: Ohne Verbraucher bleibt nur der winzige Leitungswiderstand, also wird $I$ riesig. Die Wärme wächst mit $I^2$. Der dünne Draht der Sicherung schmilzt, bevor die Wand brennt.
X: Elektronen flitzen mit Lichtgeschwindigkeit durch das Kabel.
R: Nur das elektrische Feld breitet sich fast mit Lichtgeschwindigkeit aus. Die Elektronen selbst wandern sehr langsam.
M: Strom läuft im Kreis und wird nirgends verbraucht.

## found-circuit-2d
T: Wasserzähler und Druckmesser
A: Ein Wasserzähler muss in die Leitung eingebaut werden, sonst läuft kein Wasser durch. Einen Druckunterschied misst man dagegen an zwei Stellen von außen.
F: Warum gehört das Amperemeter in die Leitung und das Voltmeter daneben?
1: Strom ist, was durch eine Stelle fließt. Also muss alles durch das Messgerät hindurch. Damit es nicht selbst bremst, muss sein Widerstand fast null sein.
2: Spannung ist ein Unterschied zwischen zwei Punkten, also braucht man zwei Abgriffe. Damit kein Strom abgezweigt wird, muss der Widerstand riesig sein.
3: Parallel ist das Amperemeter eine Abkürzung ohne Widerstand, also ein Kurzschluss. In Reihe ist das Voltmeter eine fast unüberwindbare Sperre, die Lampe bleibt aus.
X: Es ist egal, wie man ein Multimeter anschließt, Hauptsache der Messbereich stimmt.
R: Ein parallel angeschlossenes Amperemeter erzeugt einen Kurzschluss und brennt durch.
M: Ampere in die Reihe, Volt daneben.

## em-kirchhoff
T: Die Straßenkreuzung
A: An einer Kreuzung fahren pro Minute genauso viele Autos rein wie raus, sonst würden sie sich stapeln. Im Stromkreis gilt dasselbe für Ladungen.
F: Warum sinkt die Spannung am Spannungsteiler, sobald man etwas anschließt?
1: Ladung kann sich im Knoten nicht ansammeln und nicht verschwinden. Was hineinfließt, muss auch wieder herausfließen.
2: Der Verbraucher bietet einen zweiten Weg neben $R_2$. Zwei Wege zusammen haben weniger Widerstand als einer, also fällt an diesem Teil auch weniger Spannung ab.
3: Teilen beide Zweige die Spannung im selben Verhältnis, liegt an beiden Mittelpunkten dasselbe Potential. Dann fließt durch die Brücke nichts, egal wie groß $U_0$ ist.
X: In einer Parallelschaltung addieren sich die Widerstände.
R: Dort addieren sich die Kehrwerte. Der Gesamtwiderstand ist immer kleiner als der kleinste Einzelwiderstand.
M: Knoten: Ströme rein gleich raus. Masche: Spannungen rundherum null.

## em-coulomb
T: Der Luftballon am Pulli
A: Reibst du einen Luftballon am Pulli, bleibt er an der Wand kleben. Eine Kraft, die einfach durch die Luft wirkt, ganz ohne Seil oder Berührung.
F: Woher weiß eine Ladung, dass da drüben eine andere ist?
1: Jede Ladung verändert den Raum um sich herum. Dieses „Feld“ beschreibt, welche Kraft eine Probeladung an jeder Stelle spüren würde. Vereinbart ist: Pfeile zeigen von plus nach minus.
2: Die Felder stören sich nicht gegenseitig. An jedem Punkt wirkt einfach die Summe beider Pfeile, so wie zwei Leute gleichzeitig an einem Seil ziehen können.
3: Das Feld verteilt sich mit dem Abstand auf eine immer größere Kugelfläche. Diese wächst mit $r^2$, also wird die Wirkung pro Fläche mit $1/r^2$ kleiner.
X: Feldlinien sind die Bahnen, auf denen sich Ladungen bewegen.
R: Sie zeigen die Kraftrichtung an jedem Punkt. Eine Ladung mit Anfangstempo fliegt meist eine andere Bahn.
M: Doppelter Abstand, viertel Kraft.

## em-capacitor
T: Der Blitz im Smartphone
A: Der Akku eines Handys kann den hellen Fotoblitz nicht direkt liefern. Ein Kondensator sammelt die Energie und gibt sie in einem Augenblick wieder ab.
F: Warum passt mehr Ladung hinein, wenn man Glas zwischen die Platten schiebt?
1: Die Ladungen verteilen sich gleichmäßig auf den großen Platten. Dadurch ist das Feld dazwischen überall gleich stark und gleich gerichtet, eben homogen.
2: Mehr Fläche bietet mehr Platz für Ladung. Ein kleiner Abstand lässt sich plus und minus stärker anziehen. Im Isolator richten sich Moleküle aus und schwächen das Feld, also passt bei gleicher Spannung mehr Ladung drauf.
3: Hängt das Netzteil noch dran, hält es $U$ fest und liefert Ladung nach. Ist es abgeklemmt, kann keine Ladung weg oder dazu, $Q$ ist gefangen. Dann muss sich $U$ ändern.
X: Der Kondensator ist nach dem Aufladen insgesamt elektrisch geladen.
R: Eine Platte ist genauso stark positiv wie die andere negativ. Gespeichert wird Energie im Feld.
M: Erst fragen: Netzteil dran oder ab? Dran heißt U fest, ab heißt Q fest.

## em-millikan
X: Beim Drehen an der Spannung ändert sich die Ladung des Tröpfchens.
R: Die Ladung bleibt gleich. Man verändert nur die Kraft und sucht die Spannung, bei der das Tröpfchen schwebt.
M: Ladung gibt es nur in ganzen Portionen: 1e, 2e, 3e, nie 2,5e.

## em-rc-rl
X: Nach der Zeit $\tau$ ist der Kondensator voll.
R: Nach $\tau$ sind es 63 Prozent. Praktisch voll ist er erst nach etwa $5\tau$.
M: Je voller, desto langsamer. Nach fünf Tau ist Schluss.

## found-magnet
T: Der zerbrochene Magnet
A: Brichst du einen Stabmagneten in der Mitte durch, bekommst du nicht einen Nord- und einen Südpol, sondern zwei komplette kleine Magnete. Egal wie oft du weiterbrichst.
F: Warum kann man einen Nordpol nie allein in der Hand halten?
1: Im Eisen steckt ein Heer winziger Magnete. Zeigen alle in dieselbe Richtung, addieren sie sich nach außen. Durcheinander heben sie sich auf, dann ist das Eisen unmagnetisch.
2: Eine Kompassnadel ist selbst ein kleiner Magnet. Das Feld dreht sie so lange, bis sie in Feldrichtung zeigt. Fährt man ihr immer nach, zeichnet man eine Feldlinie.
3: Stehen sich zwei Nordpole gegenüber, zeigen ihre Felder in der Mitte genau gegeneinander und löschen sich dort aus.
X: Magnete ziehen alle Metalle an.
R: Stark angezogen werden nur Eisen, Nickel, Kobalt und einige Legierungen. Kupfer und Aluminium nicht.
M: Halber Magnet, wieder zwei Pole. Feldlinien laufen außen von Nord nach Süd.

## em-leiterschaukel
T: Das Prinzip in jedem Elektromotor
A: In Mixer, Bohrmaschine und E-Auto steckt dieselbe Idee: Ein Draht im Magnetfeld bekommt einen Stoß, sobald Strom fließt. Die Leiterschaukel zeigt sie in Reinform.
F: Der Draht ist aus Kupfer und gar nicht magnetisch. Wieso bewegt er sich trotzdem?
1: Strom sind bewegte Elektronen. Ein Magnetfeld lässt ruhende Ladungen in Ruhe, auf bewegte wirkt es aber.
2: Jedes Elektron wird quer zu Bewegung und Feld abgelenkt. Es kann den Draht nicht verlassen und nimmt ihn deshalb über Stöße mit. Mehr Strom, längerer Draht oder stärkeres Feld bedeuten mehr Kraft.
3: Je weiter die Schaukel ausschlägt, desto stärker zieht das Gewicht sie zurück. Sie bleibt schräg stehen, wo sich beide Wirkungen die Waage halten.
X: Der Draht wird vom Nord- oder Südpol angezogen.
R: Die Kraft steht senkrecht zum Feld. Der Draht weicht zur Seite aus, nicht zu einem Pol hin.
M: Drei Finger: Daumen Strom, Zeigefinger Feld, Mittelfinger Kraft.

## em-hall-coil
T: Die Handyhülle, die das Display ausschaltet
A: Klappst du die Hülle zu, geht das Display aus. Ein kleiner Magnet in der Hülle und ein Hall-Sensor im Gerät machen das möglich.
F: Wie kann ein Stück Halbleiter merken, wie stark ein Magnetfeld ist?
1: Durch das Plättchen fließt Strom, also bewegen sich darin Ladungen. Nur weil sie sich bewegen, kann das Magnetfeld auf sie wirken.
2: Die Lorentzkraft schiebt die Ladungen zur Seite, ähnlich wie Seitenwind Radfahrer an den Straßenrand drückt.
3: An einem Rand sammeln sich Elektronen, am anderen fehlen sie. So entsteht quer zum Strom eine Spannung, die neue Elektronen zurückdrängt.
4: Irgendwann drückt das entstandene Feld genauso stark zurück wie das Magnetfeld hin. Dann bleibt $U_H$ konstant, und weil sie proportional zu $B$ ist, hat man ein Messgerät.
X: Die Hall-Spannung wächst immer weiter, solange Strom fließt.
R: Sie stellt sich in Sekundenbruchteilen auf den Wert ein, bei dem sich beide Kräfte aufheben.
M: Magnetfeld schiebt zur Seite, Spannung schiebt zurück.

## em-braun
X: Die Elektronen fliegen auch hinter den Platten auf einer Parabel weiter.
R: Außerhalb der Platten wirkt keine Kraft mehr, also fliegen sie geradeaus weiter.
M: Im Feld Parabel, danach gerade. Wie der waagerechte Wurf, nur mit Spannung.

## em-fadenstrahl
T: Hammerwerfen ohne Seil
A: Beim Hammerwerfen hält das Seil die Kugel auf der Kreisbahn. Elektronen im Magnetfeld laufen auch im Kreis, aber das Seil ist unsichtbar: Es ist die Lorentzkraft.
F: Warum wird aus dem geraden Elektronenstrahl ausgerechnet ein perfekter Kreis?
1: Im glühenden Draht zittern die Elektronen so heftig, dass einige herausfliegen. Der negativ geladene Zylinder drumherum stößt sie zur Mitte und bündelt sie zum Strahl.
2: Die Spannung gibt jedem Elektron dieselbe Energie $e U_B$. Unterwegs stößt es Gasatome an, die dann leuchten. Man sieht also nicht die Elektronen, sondern ihre Spur.
3: Die Lorentzkraft steht immer quer zur Bewegung. Sie macht nicht schneller, nur krummer. Gleich starke Krümmung an jeder Stelle ergibt einen Kreis, die Kraft ist hier die Zentripetalkraft.
4: Elektrische Kraft und Lorentzkraft ziehen in entgegengesetzte Richtungen. Nur die Lorentzkraft hängt vom Tempo ab, also gibt es genau ein Tempo, bei dem beide gleich sind.
X: Das Magnetfeld macht die Elektronen schneller.
R: Die Kraft steht immer senkrecht auf der Bewegung, deshalb bleibt das Tempo gleich. Nur die Richtung ändert sich.
M: Magnetfelder lenken, elektrische Felder beschleunigen.

## em-mass-spec
T: Die Waage für Atome
A: Wirft man Tischtennisball und Golfball gleich schnell in den Seitenwind, wird der leichte stärker abgelenkt. So sortiert ein Massenspektrometer Atome, etwa bei Dopingkontrollen.
F: Wie wiegt man etwas, das man nicht auf eine Waage legen kann?
1: Damit die Kurve nur noch von der Masse abhängt, müssen alle gleich schnell sein. Der Filter lässt nur das Tempo durch, bei dem sich elektrische und magnetische Kraft aufheben.
2: Alle haben gleiches Tempo und gleiche Ladung, spüren also dieselbe Kraft. Schwere Ionen sind träger und lassen sich schlechter umlenken, ihr Kreis wird größer.
3: Nach einem Halbkreis liegen die Auftreffpunkte um $2r$ entfernt. Unterschiedliche Massen landen an unterschiedlichen Stellen und lassen sich einzeln zählen.
X: Isotope unterscheiden sich in ihrer Ladung.
R: Sie haben gleich viele Protonen, aber verschieden viele Neutronen. Unterschiedlich ist nur die Masse.
M: Erst gleich schnell machen, dann in die Kurve schicken. Schwer fliegt außen.

## em-cyclotron
T: Schaukel anschubsen im richtigen Takt
A: Eine Schaukel wird mit kleinen Schubsern riesig hoch, wenn du immer im richtigen Moment schubst. Das Zyklotron schubst Protonen bei jeder halben Runde und braucht dafür nur eine kleine Spannung.
F: Die Teilchen werden immer schneller. Wieso stimmt der Takt trotzdem?
1: Nur im Spalt gibt es ein elektrisches Feld, und nur dort bekommt das Teilchen Energie. Die Spannung wird gerade rechtzeitig umgepolt, damit es jedes Mal ein Schubs nach vorn ist.
2: In den Metallhälften gibt es kein elektrisches Feld, dort lenkt nur der Magnet. Schnellere Teilchen lassen sich schwerer umlenken, also wird der Kreis größer.
3: Doppeltes Tempo macht doppelten Radius und damit doppelten Weg. Doppelter Weg bei doppeltem Tempo dauert gleich lang. Deshalb reicht ein fester Takt.
4: Nahe der Lichtgeschwindigkeit wird das Teilchen träger, es braucht länger pro Runde. Der Schubs kommt dann zu früh und bremst irgendwann sogar.
X: Das Magnetfeld beschleunigt die Teilchen im Zyklotron.
R: Es hält sie nur auf der Kreisbahn. Schneller werden sie allein im Spalt durch das elektrische Feld.
M: Spalt schubst, Magnet lenkt.

## em-electron-microscope
T: Zu grobe Finger für feine Schrift
A: Mit Skihandschuhen kannst du keine Blindenschrift lesen, die Finger sind zu dick. Licht ist für Atome genauso zu grob: Seine Wellenlänge ist tausendmal größer als ein Atom.
F: Warum sieht man mit Elektronen kleinere Dinge als mit Licht?
1: Schnelle Elektronen haben viel Impuls, und nach de Broglie heißt viel Impuls kleine Wellenlänge. Sie wird rund hunderttausendmal kleiner als bei sichtbarem Licht.
2: Glaslinsen würden Elektronen verschlucken. Ein Magnetfeld, das außen stärker ablenkt als innen, bündelt sie dagegen wie eine Sammellinse. Mehr Spulenstrom heißt stärkere Linse.
3: Auflösen kann man nur, was größer ist als etwa die benutzte Wellenlänge. Ist sie winzig genug, werden sogar Atomreihen sichtbar.
X: Man müsste ein Lichtmikroskop nur stark genug vergrößern.
R: Die Beugung des Lichts setzt eine harte Grenze bei etwa 0,2 Mikrometern. Mehr Vergrößerung macht das Bild nur größer, nicht schärfer.
M: Kleine Welle, kleine Details.

## em-induction
T: Der Fahrraddynamo
A: Trittst du schneller, wird die Lampe heller. Schaltest du sie ein, wird das Treten schwerer. In beidem steckt die ganze Induktion.
F: Warum entsteht Spannung nur, solange sich etwas ändert?
1: Je nach Drehwinkel gehen mehr oder weniger Feldlinien durch die Spule. Quer zum Feld ist die offene Fläche maximal, längs dazu null.
2: Der Fluss ist einfach „Feld mal offene Fläche“. Dreht sich die Spule gleichmäßig, schwankt diese Fläche wie ein Kosinus.
3: Spannung entsteht durch Änderung. Am Maximum des Flusses ändert sich kurz nichts, also ist dort $U = 0$. Beim Nulldurchgang ändert er sich am schnellsten, dort ist $U$ maximal.
4: Der induzierte Strom erzeugt selbst ein Magnetfeld, das die Drehung bremst. Würde es sie antreiben, liefe der Generator von allein immer schneller, also Energie aus dem Nichts.
X: Ein starkes Magnetfeld in der Spule erzeugt automatisch Spannung.
R: Ein konstantes Feld bewirkt nichts, egal wie stark. Nur eine Änderung des Flusses induziert Spannung.
M: Kein Wechsel, keine Spannung.

## em-thomson-ring
T: Der springende Ring
A: Legt man einen Aluring auf eine Spule und schaltet den Wechselstrom ein, schießt der Ring in die Höhe. Sägt man einen Schlitz hinein, passiert gar nichts.
F: Aluminium ist nicht magnetisch. Was stößt den Ring dann ab?
1: Der Strom in der Spule wechselt 50-mal pro Sekunde die Richtung. Damit ändert sich auch das Magnetfeld im Eisenkern ständig, und Änderung ist genau das, was Induktion braucht.
2: Der Ring ist wie eine Spule mit einer einzigen, kurzgeschlossenen Windung. Kleine Spannung, aber fast kein Widerstand, das ergibt einen riesigen Strom. Der Schlitz unterbricht ihn.
3: Der Ringstrom macht den Ring selbst zum Elektromagneten, und zwar so gepolt, dass er sich gegen die Änderung wehrt. Gleiche Pole stehen sich gegenüber und stoßen sich ab.
X: Der Ring wird magnetisiert wie ein Stück Eisen.
R: Magnetisch macht ihn nur der induzierte Strom. Ohne geschlossenen Ring gibt es keinen Strom und keine Kraft.
M: Lenz ist ein Querkopf: Der induzierte Strom arbeitet immer gegen seine Ursache.

## em-transformer
X: Ein Trafo erzeugt aus wenig Spannung zusätzliche Energie.
R: Steigt die Spannung, sinkt der Strom im selben Verhältnis. Die Leistung bleibt (abzüglich Verlusten) gleich.
M: Viele Windungen, viel Spannung, wenig Strom.

## app-induction-cooktop
T: Heiße Pfanne, kalte Platte
A: Auf dem Induktionsfeld kocht das Wasser, aber das Glas daneben bleibt fast kalt. Legst du ein Blatt Papier zwischen Feld und Topf, brennt es nicht.
F: Wie wird der Topf heiß, wenn die Platte es gar nicht ist?
1: Unter dem Glas liegt nur eine flache Spule. Durch sie fließt Strom, der viele tausend Mal pro Sekunde die Richtung wechselt. Schneller Wechsel heißt starke Induktion.
2: Der Topfboden ist ein Leiter im wechselnden Magnetfeld. Darin kreisen Ströme wie in vielen kurzgeschlossenen Ringen.
3: In Eisen werden die Ströme in eine hauchdünne Schicht gedrängt. Dünne Schicht heißt großer Widerstand, und starker Strom durch großen Widerstand macht viel Wärme.
X: Die Platte wird heiß und gibt die Wärme an den Topf ab.
R: Die Wärme entsteht direkt im Topfboden. Das Glas wird nur vom Topf mitgewärmt.
M: Der Topf ist selbst die Herdplatte.

## app-ice-brake
T: Bremsen ohne Berührung
A: Fällt ein starker Magnet durch ein Kupferrohr, sinkt er wie in Honig, obwohl er das Rohr nicht berührt. Der ICE bremst mit genau diesem Trick.
F: Wie bremst man einen Zug, ohne dass irgendetwas reibt?
1: Über der Schiene sitzen abwechselnd Nord- und Südpole. Für ein Stück Schiene kommen beim Vorbeifahren also ständig wechselnde Felder vorbei.
2: Der Zug ist schnell, also ändert sich der Fluss in der Schiene schnell. Das induziert kräftige Kreisströme im Stahl.
3: Nach Lenz wehren sich diese Ströme gegen die Bewegung und ziehen am Zug zurück. Die Bewegungsenergie landet als Wärme in der Schiene.
4: Langsamer Zug heißt langsame Änderung, also schwache Ströme und kaum Bremskraft. Zum Anhalten braucht man deshalb am Schluss normale Bremsen.
X: Die Wirbelstrombremse kann den Zug auch im Stand festhalten.
R: Ohne Bewegung keine Flussänderung, also keine Kraft. Im Stand hält nur die Reibungsbremse.
M: Je schneller, desto besser bremst sie. Im Stand gar nicht.

## em-bldc-motor
T: Dem Magneten hinterherlaufen
A: Halte einen Magneten neben eine Kompassnadel und führe ihn im Kreis. Die Nadel läuft hinterher. Im Motor kreist aber kein Magnet, sondern nur sein Feld.
F: Wie dreht sich ein Magnetfeld, wenn alle Spulen fest stehen?
1: Drei Spulen bekommen den Strom zeitlich versetzt. Erst ist die eine am stärksten, dann die nächste. Die Summe der drei Felder zeigt reihum in eine andere Richtung.
2: Der Rotor hat selbst Pole und wird vom Drehfeld mitgezogen. Je weiter er hinterherhängt, desto stärker ist der Zug.
3: Beim Asynchronmotor muss der Rotor etwas langsamer sein. Liefe er gleich schnell, änderte sich für ihn das Feld nicht und es gäbe keinen Induktionsstrom, also auch keine Kraft.
X: Ein Asynchronmotor erreicht unbelastet genau die Drehzahl des Drehfelds.
R: Er bleibt immer etwas darunter. Dieser Schlupf ist nötig, damit überhaupt ein Rotorstrom entsteht.
M: Das Feld läuft vor, der Rotor läuft nach.

## em-rlc-ac
T: Radiosender einstellen
A: In der Antenne kommen hunderte Sender gleichzeitig an. Ein Schwingkreis aus Spule und Kondensator lässt genau einen laut werden und dämpft die anderen.
F: Warum reagiert die Schaltung bei einer bestimmten Frequenz besonders stark?
1: Die Spule wehrt sich gegen Stromänderung, schnelle Wechsel mag sie nicht. Der Kondensator lädt sich bei schnellen Wechseln kaum auf und lässt sie durch. Beide verhalten sich genau gegensätzlich.
2: An Spule und Kondensator liegen die Spannungen genau gegenphasig. Man darf sie deshalb nicht einfach addieren, sondern muss Pfeile zeichnen. Bei Resonanz heben sie sich auf.
3: Je nachdem, wo man abgreift, sieht man das Bauteil, das tiefe, hohe oder mittlere Frequenzen bevorzugt.
X: Bei Resonanz ist der Widerstand unendlich groß.
R: In der Reihenschaltung ist er dort am kleinsten. Übrig bleibt nur der ohmsche Anteil $R$, der Strom ist maximal.
M: Spule mag langsam, Kondensator mag schnell. In der Mitte treffen sie sich.

## elec-pn-diode
T: Das Ventil im Fahrradschlauch
A: Luft geht rein, aber nicht raus. Eine Diode macht dasselbe mit Strom. In jedem Ladegerät sorgen vier davon dafür, dass aus Wechselstrom Gleichstrom wird.
F: Warum lässt ein Stück Silizium den Strom nur in eine Richtung?
1: An der Grenze wandern Elektronen in die Löcher der anderen Seite. Zurück bleiben geladene Atome, deren Feld weitere Elektronen aufhält. So entsteht eine Zone ohne bewegliche Ladungen.
2: Richtig gepolt drückt die Spannung die Ladungen gegen die Sperrschicht, bis sie verschwindet. Falsch gepolt zieht sie die Ladungen weg und macht die Schicht nur breiter.
3: Von den vier Dioden leiten immer genau die zwei, die gerade richtig gepolt sind. Am Ausgang ist plus dadurch immer an derselben Stelle. Der Kondensator füllt die Lücken.
X: Eine Diode ist ein Widerstand, der in eine Richtung kleiner ist.
R: Sie hat eine Schwelle: Unter etwa 0,7 V fließt fast nichts, darüber steigt der Strom extrem steil an.
M: Der Pfeil im Schaltzeichen zeigt, wohin der Strom darf.

## elec-transistor
T: Der Wasserhahn mit Fernbedienung
A: Ein leichter Dreh am Hahn steuert einen kräftigen Wasserstrahl. Beim Transistor dreht eine kleine Spannung den Hahn. In deinem Handy sitzen davon viele Milliarden.
F: Wie kann eine Spannung einen Strom steuern, ohne dass sie sich berühren?
1: Das Gate ist durch eine hauchdünne Isolierschicht getrennt. Sein Feld reicht aber hindurch und zieht Elektronen an die Oberfläche. Ab der Schwellenspannung bilden sie eine durchgehende Brücke.
2: Eine kleine Änderung am Gate macht den Kanal deutlich breiter oder schmaler. Der große Laststrom ändert sich entsprechend mit. Die Energie dafür kommt aus der Stromversorgung.
3: Zwei Schalter hintereinander ergeben „nur wenn beide an sind“. Daraus lässt sich jede andere Verknüpfung bauen, und daraus wiederum Rechnen und Speichern.
X: Ein Transistor macht aus wenig Energie mehr Energie.
R: Er steuert nur, wie viel Energie aus der Versorgung durchgelassen wird.
M: Kleine Spannung öffnet das Tor für großen Strom.

## em-superconductor
T: Der schwebende Magnet
A: Ein Magnet schwebt über einer schwarzen Scheibe, aus der weißer Nebel quillt. Man kann ihn anstupsen, er dreht sich fast endlos. Keine Schnur, kein Trick.
F: Warum schwebt der Magnet erst, wenn die Scheibe kalt genug ist?
1: Normalerweise stoßen einzelne Elektronen an Atome und verlieren Energie. Bei großer Kälte bilden sie Paare, die sich alle im Gleichschritt bewegen. Einzelne Stöße können diesen Zustand nicht mehr stören.
2: An der Oberfläche entstehen von selbst Ströme, deren Magnetfeld das äußere innen genau aufhebt. Weil sie ohne Widerstand fließen, hören sie nie auf.
3: In manchen Supraleitern dringt das Feld in feinen Schläuchen ein und bleibt an Kristallfehlern hängen. Verschiebt man den Magneten, müssten die Schläuche mit, das hält ihn fest.
X: Ein Supraleiter ist einfach ein sehr guter Leiter.
R: Er verdrängt zusätzlich das Magnetfeld aus seinem Inneren. Ein nur perfekter Leiter würde es einfach einfrieren.
M: Kalt genug: kein Widerstand und kein Magnetfeld im Inneren.

## cap-ev-powertrain
T: Laden in der Kaffeepause
A: Am Schnelllader kommen in 20 Minuten 300 km dazu. Ab 80 Prozent wird es aber plötzlich quälend langsam, und im Winter dauert alles länger.
F: Warum bauen Hersteller auf 800 V um, wenn die Leistung doch dieselbe ist?
1: Dieselbe Leistung geht mit viel Strom oder mit viel Spannung. Verluste entstehen aber durch den Strom, und zwar quadratisch. Halber Strom heißt ein Viertel Abwärme.
2: In der Kälte wandern Ionen im Akku zäher, der Innenwiderstand steigt. Volle Leistung würde ihn beschädigen, deshalb bremst die Elektronik, bis er warm ist.
3: Die Leistung gegen den Luftwiderstand ist Kraft mal Tempo, also $v^2 \cdot v$. Bergab dreht sich das Prinzip um: Die Räder treiben den Motor an, er wird zum Generator.
X: Beim Rekuperieren bekommt man die ganze Energie zurück.
R: Ein Teil geht in Motor, Elektronik und Akku als Wärme verloren. Zurück kommen grob zwei Drittel.
M: Doppelte Spannung, halber Strom, viertel Verlust.

## cap-powergrid
T: Warum Strommasten so riesig sind
A: Aus der Steckdose kommen 230 V, auf der großen Leitung sind es 380 000 V. Das ist gefährlich und braucht riesige Masten. Trotzdem lohnt es sich.
F: Warum transportiert man Strom mit einer so extremen Spannung?
1: Für dieselbe Leistung reicht bei hoher Spannung ein kleiner Strom. Da die Wärme in der Leitung mit $I^2$ wächst, spart das fast den ganzen Verlust.
2: Strom kann man im Netz nicht lagern. Also hebt man mit dem Überschuss Wasser den Berg hinauf und lässt es bei Bedarf durch Turbinen wieder herunter.
3: Alle Generatoren drehen im selben Takt. Wird mehr verbraucht als erzeugt, holt sich das Netz die Energie aus ihrer Drehung, und sie werden langsamer. Die Frequenz verrät deshalb sofort, ob es passt.
X: Das Stromnetz speichert Strom für später.
R: In jedem Moment muss genau so viel erzeugt werden, wie verbraucht wird. Speichern kann man nur in Form anderer Energie.
M: Hohe Spannung spart Verluste, 50 Hz zeigen das Gleichgewicht.

## cap-aurora
T: Neonröhre am Himmel
A: In einer Neonröhre stoßen Elektronen auf Gas und es leuchtet. Das Polarlicht ist dasselbe, nur 100 km über dir und hunderte Kilometer breit.
F: Warum gibt es Polarlichter fast nur an den Polen, und warum sind sie meistens grün?
1: Die Sonne schleudert ständig geladene Teilchen ins All. Zeigt ihr mitgeführtes Magnetfeld nach Süden, verbindet es sich mit dem Erdfeld und öffnet eine Art Tür.
2: Quer zum Magnetfeld werden die Teilchen auf Kreise gezwungen, entlang der Feldlinien kommen sie frei voran. Und die Feldlinien tauchen bei den Polen in die Luft ein.
3: Ein Stoß hebt ein Elektron im Atom auf ein höheres Niveau. Beim Zurückfallen gibt es genau die Energiedifferenz als Licht ab. Bei Sauerstoff in etwa 110 km Höhe ist das Grün.
X: Polarlicht ist Sonnenlicht, das am Eis reflektiert wird.
R: Es ist eigenes Licht von angeregten Atomen hoch in der Atmosphäre.
M: Sonne liefert, Magnetfeld lenkt, Atome leuchten.
`;
