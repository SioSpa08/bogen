/** Lerntexte Mechanik & Relativität. Format siehe lessonFormat.ts. */
export const LESSONS_MECHANIK = String.raw`
## found-uniform-motion
T: Tempomat auf der Autobahn
A: Mit Tempomat 108 km/h schaffst du in jeder Sekunde 30 m. Nicht mal mehr, mal weniger, sondern jede Sekunde genau gleich viel. Genau das heißt „gleichförmig“.
F: Woran erkennt man im Diagramm auf einen Blick, wer schneller ist?
1: Es wirkt keine resultierende Kraft: Antrieb und Reibung heben sich auf. Ohne Kraft gibt es keinen Grund, das Tempo zu ändern (Trägheitsgesetz).
2: Weil in jeder Sekunde dieselbe Strecke dazukommt, wächst $s$ im gleichen Takt wie $t$. Doppelte Zeit heißt doppelte Strecke, also eine Gerade durch den Ursprung.
3: Die Steigung ist $\Delta s / \Delta t$, also „Meter pro Sekunde“. Das ist genau die Definition der Geschwindigkeit. Steiler heißt deshalb schneller.
X: Damit etwas gleich schnell bleibt, muss man es ständig antreiben.
R: Der Antrieb gleicht nur die Reibung aus. Ohne Reibung liefe der Wagen von allein mit konstantem Tempo weiter.
M: Gleiche Zeit, gleiche Strecke. Die Steigung im s-t-Diagramm ist das Tempo.

## found-hooke
T: Die Küchenwaage und der Expander
A: Legst du doppelt so viel Mehl auf eine Federwaage, geht der Zeiger doppelt so weit. Darauf verlässt sich jede Federwaage der Welt.
F: Warum kann man mit einer simplen Feder Kräfte messen?
1: Das Gewichtsstück wird von der Erde mit $F_G = m g$ nach unten gezogen und hängt an der Feder. Die Feder gibt nach, bis sie genauso stark zurückzieht.
2: In der Feder werden die Abstände der Atome minimal vergrößert. Für kleine Abstände wächst die Rückstellkraft im gleichen Verhältnis wie die Verschiebung, also $F \sim s$.
3: Eine harte Feder braucht für denselben Zentimeter mehr Kraft. Die Federkonstante $D = F/s$ ist deshalb die Steigung der Geraden im F-s-Diagramm.
4: Wird die Feder zu weit gezogen, verrutschen Atomschichten dauerhaft. Sie kommt nicht mehr ganz zurück, und das Gesetz gilt nicht mehr.
X: Eine größere Federkonstante bedeutet, dass sich die Feder weiter dehnt.
R: Umgekehrt: Großes $D$ heißt harte Feder, also weniger Dehnung bei gleicher Kraft.
M: Doppelte Kraft, doppelte Dehnung. D sagt, wie hart die Feder ist.

## ef-fall
T: Hammer und Feder auf dem Mond
A: 1971 ließ ein Astronaut auf dem Mond Hammer und Feder gleichzeitig los. Beide schlugen im selben Moment auf. Auf der Erde klappt das nur nicht, weil die Luft die Feder bremst.
F: Der Hammer wird viel stärker angezogen als die Feder. Warum fällt er trotzdem nicht schneller?
1: Hochheben kostet Arbeit. Diese Arbeit steckt jetzt als Lageenergie im Körper und wartet darauf, in Bewegung umgewandelt zu werden.
2: Doppelte Masse heißt doppelte Anziehung, aber auch doppelte Trägheit. Beides hebt sich in $a = F_G/m = g$ exakt auf.
3: Bei konstanter Beschleunigung kommt jede Sekunde gleich viel Tempo dazu. Weil der Körper immer schneller wird, schafft er pro Sekunde immer mehr Weg, und zwar mit $t^2$.
4: Je schneller der Körper, desto mehr Luft muss er pro Sekunde wegschieben und desto stärker jedes Luftteilchen anstoßen. Beides wächst mit $v$, zusammen also mit $v^2$.
X: Schwere Körper fallen schneller als leichte.
R: Im Vakuum fallen alle gleich. In Luft entscheidet das Verhältnis von Gewicht zu Luftwiderstand, nicht die Masse allein.
M: Die Masse zieht und bremst zugleich, deshalb kürzt sie sich raus.

## ef-track
T: Der Einkaufswagen
A: Einen leeren Einkaufswagen bringst du mit einem Schubs in Fahrt. Beim vollen musst du deutlich stärker drücken, um genauso schnell loszukommen.
F: Was macht eine Kraft eigentlich: Tempo oder Tempoänderung?
1: Luft strömt aus kleinen Löchern und trägt den Wagen. Er berührt die Schiene nicht mehr, also gibt es fast nichts, was ihn bremst. So sieht man die reine Wirkung der Zugkraft.
2: Die Anhängemasse zieht mit $m_A g$, muss aber Wagen und sich selbst beschleunigen. Deshalb steht im Nenner die Gesamtmasse: $a = m_A g / (m_A + m_W)$.
3: Eine konstante Kraft liefert eine konstante Beschleunigung. Pro Sekunde kommt also immer gleich viel Tempo dazu, das gibt eine Gerade im v-t-Diagramm.
X: Bewegt sich etwas, muss eine Kraft in Bewegungsrichtung wirken.
R: Eine Kraft braucht man nur zum Ändern der Geschwindigkeit. Ohne Kraft bleibt $v$ einfach konstant.
M: Kraft macht nicht Tempo, Kraft ändert Tempo.

## ef-throw
X: Am höchsten Punkt steht der Ball still und es wirkt keine Kraft.
R: Dort ist nur $v_y = 0$. Der Ball fliegt mit $v_x$ weiter und die Gewichtskraft wirkt unverändert nach unten.
M: Quer und runter sind zwei getrennte Bewegungen, die gleichzeitig laufen.

## ef-incline
T: Die Rutsche im Schwimmbad
A: Auf einer flachen Rutsche bleibst du hängen, auf einer steilen geht es ab. Dein Gewicht ist beide Male dasselbe. Was sich ändert, ist nur, wie viel davon entlang der Rutsche zieht.
F: Ab welchem Winkel fängt ein Klotz an zu rutschen, und warum ist seine Masse dabei egal?
1: Die Erde zieht immer zum Erdmittelpunkt, egal wie die Rampe steht. Der Klotz kann aber nicht senkrecht fallen, weil die Rampe im Weg ist.
2: Wir zerlegen $F_G$ in zwei Richtungen, die etwas bedeuten: entlang der Rampe (macht schnell) und senkrecht dazu (drückt auf). Je steiler, desto größer der Sinus-Anteil.
3: Reibung entsteht, weil raue Oberflächen aufeinandergepresst werden. Mehr Anpressdruck $F_N$ heißt mehr Verhakung, also mehr Reibung. Steiler heißt weniger $F_N$ und damit weniger Reibung.
4: Es bleibt die Differenz aus Hangabtrieb und Reibung. In beiden steckt $m$, deshalb fällt die Masse beim Teilen raus.
X: Die Normalkraft ist immer gleich der Gewichtskraft.
R: Nur auf waagerechtem Boden. Auf der Rampe ist $F_N = F_G \cos\alpha$, also kleiner.
M: Sinus rutscht, Cosinus drückt.

## ef-collision
T: Billard und Autounfall
A: Beim Billard bleibt die weiße Kugel stehen und die andere rollt genauso schnell weiter. Beim Auffahrunfall verkeilen sich beide Autos und rutschen gemeinsam. Beides sind Stöße, aber völlig verschiedene.
F: Was bleibt bei jedem Stoß gleich, egal ob es kracht oder federt?
1: Impuls $p = m v$ misst, wie schwer sich ein Körper aufhalten lässt. Man addiert mit Vorzeichen, weil es auf die Richtung ankommt.
2: Drückt Wagen 1 auf Wagen 2, drückt 2 genauso stark zurück, und zwar gleich lang. Was der eine an Impuls verliert, bekommt der andere exakt dazu.
3: Federt der Stoß, gibt die Feder die gespeicherte Energie zurück. Verbiegt sich etwas, bleibt die Energie als Wärme und Verformung im Material stecken.
X: Beim unelastischen Stoß geht Impuls verloren.
R: Impuls bleibt immer erhalten. Nur Bewegungsenergie wird zum Teil in Wärme und Verformung umgewandelt.
M: Impuls bleibt immer, Bewegungsenergie nur beim elastischen Stoß.

## ef-circle-kepler
X: Der Planet wird nach außen gezogen und die Gravitation hält dagegen.
R: Es wirkt nur eine Kraft, die Gravitation nach innen. Der Planet fällt ständig um die Sonne herum.
M: Kreisbahn heißt: dauernd fallen und dauernd vorbeifallen.

## ef-cavendish
T: Die Waage, die die Erde gewogen hat
A: Auch du und dein Schreibtisch ziehen sich an, nur so schwach, dass du es nie merkst. Cavendish hat diese winzige Kraft 1798 mit einem dünnen Faden gemessen und konnte damit ausrechnen, wie schwer die Erde ist.
F: Wie misst man eine Kraft, die kleiner ist als das Gewicht eines Staubkorns?
1: Jede Masse zieht jede andere an. Bei Laborkugeln ist $G$ so klein, dass nur etwa ein Milliardstel Newton herauskommt.
2: Ein dünner Faden wehrt sich kaum gegen Verdrillen. Deshalb reicht schon die winzige Kraft für eine messbare Drehung, bis die Rückstellung des Fadens genau dagegenhält.
3: Dreht sich der Spiegel um $\theta$, dreht sich der reflektierte Strahl um $2\theta$, weil Einfalls- und Ausfallswinkel beide mitwachsen. Auf einer weit entfernten Wand wird daraus ein gut sichtbarer Weg.
X: Gravitation gibt es nur bei Planeten und Sternen.
R: Alle Massen ziehen sich an. Bei kleinen Massen ist die Kraft nur extrem klein.
M: Wer G kennt, kann die Erde wiegen.

## ef-coriolis
T: Ballwerfen auf dem Karussell
A: Wirfst du auf einem drehenden Karussell einem Freund den Ball zu, geht er immer daneben. Von oben betrachtet fliegt der Ball aber schnurgerade. Ihr habt euch einfach weitergedreht.
F: Wird der Ball wirklich abgelenkt, oder sieht das nur so aus?
1: Auf die rollende Kugel wirkt von außen betrachtet keine seitliche Kraft. Also ändert sich weder Tempo noch Richtung, sie rollt geradeaus.
2: Wer mitdreht, hält sich selbst für ruhend. Dann scheint sich alles andere zu drehen, und aus der geraden Bahn wird eine Kurve.
3: Damit Newtons Gesetze auch auf der Drehscheibe stimmen, muss man zwei Kräfte dazurechnen, die keinen Verursacher haben. Sie heißen deshalb Scheinkräfte.
X: Die Corioliskraft ist eine echte Kraft, die am Ball zieht.
R: Sie entsteht nur durch die Beschreibung im drehenden System. Von außen gibt es sie nicht.
M: Nicht der Ball macht die Kurve, sondern die Scheibe unter ihm.

## app-crumple-zone
T: Warum Autos absichtlich weich sind
A: Alte Autos waren stabil wie Panzer, aber für die Insassen lebensgefährlich. Moderne Autos falten sich vorne zusammen, und die Menschen darin überleben.
F: Warum ist es besser, wenn das Auto beim Unfall kaputtgeht?
1: Masse und Tempo stehen beim Aufprall fest. Damit steht auch fest, wie viel Impuls und Energie wegmüssen. Daran kann die Technik nichts mehr ändern.
2: Energie verschwindet nicht, sie muss irgendwohin. Blech zu verbiegen kostet Arbeit, und genau diese Arbeit trifft dann nicht mehr den Menschen.
3: $\Delta p = F \cdot \Delta t$ ist fest. Dauert der Stoß zehnmal so lang, ist die Kraft nur ein Zehntel so groß.
4: Der Kopf bewegt sich zunächst weiter. Der Airbag gibt ihm zusätzlichen Bremsweg und verteilt die Kraft auf eine große Fläche statt auf die Lenkradkante.
X: Je steifer das Auto, desto sicherer.
R: Nur die Fahrgastzelle muss steif sein. Davor braucht es Weg zum Verformen.
M: Mehr Zeit zum Bremsen, weniger Kraft auf den Körper.

## ef-rotation
T: Die Pirouette
A: Eine Eiskunstläuferin zieht die Arme an und dreht sich plötzlich rasend schnell, ohne sich irgendwo abzustoßen. Probier es auf einem Drehstuhl mit zwei Büchern in den Händen.
F: Woher kommt das zusätzliche Tempo, wenn niemand anschiebt?
1: Außen liegende Masse muss pro Umdrehung einen weiteren Weg zurücklegen und ist deshalb schwerer in Drehung zu bringen. Weil Weg und Hebelarm beide wachsen, zählt der Abstand quadratisch.
2: Um $L$ zu ändern, bräuchte man ein Drehmoment von außen. Auf dem glatten Eis gibt es das kaum. Wird $J$ kleiner, muss $\omega$ also größer werden.
3: Beim Rollen teilt sich die Energie auf Vorwärtsbewegung und Drehung auf. Liegt viel Masse außen wie beim Ring, schluckt die Drehung mehr und für das Tempo bleibt weniger.
X: Bei der Pirouette bleibt auch die Rotationsenergie gleich.
R: Sie nimmt zu. Die Energie kommt aus den Muskeln, die die Arme gegen die Fliehkraft nach innen ziehen.
M: Masse nach innen, Drehung nach oben. L bleibt.

## ef-gyroscope
T: Warum ein Kreisel nicht umfällt
A: Ein stehender Kreisel kippt sofort um. Dreht er sich schnell, weicht er dem Umkippen seitlich aus und wandert im Kreis. Beim fahrenden Fahrrad spürst du etwas Ähnliches.
F: Die Schwerkraft zieht nach unten. Warum bewegt sich der Kreisel zur Seite?
1: Viel Masse weit außen und hohe Drehzahl ergeben einen großen Drehimpuls. Er zeigt entlang der Achse und will seine Richtung behalten.
2: Das Gewicht zieht am Schwerpunkt, gelagert ist der Kreisel aber woanders. Das ergibt ein Drehmoment, dessen Richtung waagerecht und quer zur Achse liegt.
3: Das Drehmoment addiert ständig ein kleines Stück Drehimpuls quer zur Achse. Der Pfeil $\vec L$ wird dadurch nicht kürzer oder länger, sondern dreht sich im Kreis. Ist $L$ groß, fällt das kleine Stück weniger ins Gewicht.
X: Der Kreisel hebt die Schwerkraft auf.
R: Die Schwerkraft wirkt voll. Sie ändert nur die Richtung des Drehimpulses statt den Kreisel umzuwerfen.
M: Schneller Kreisel wandert langsam, langsamer Kreisel wandert schnell.

## ef-looping
T: Kopfüber und trotzdem nicht rausgefallen
A: Im Looping sitzt du kopfüber und wirst trotzdem in den Sitz gedrückt. Das klappt aber nur, wenn die Bahn schnell genug ist.
F: Wie hoch muss man starten, damit der Wagen oben nicht herunterfällt?
1: Oben gespeicherte Lageenergie wird beim Herunterfahren zu Tempo. Ohne Reibung hängt das Tempo nur vom Höhenunterschied ab, nicht von der Form der Bahn.
2: Für die Kreisbahn braucht der Wagen eine Kraft zum Mittelpunkt, und oben liegt der Mittelpunkt unter ihm. Reicht das Gewicht allein genau aus, gilt $m g = m v^2 / R$ und die Schiene drückt gar nicht mehr.
3: Reibung macht aus Bewegungsenergie Wärme. Dieses Stück fehlt oben, also muss man den Start entsprechend höher legen.
X: Man muss nur so hoch starten, wie der Looping hoch ist (also $2R$).
R: Dann käme der Wagen oben mit $v = 0$ an und fiele herunter. Er braucht noch Tempo, deshalb $2{,}5\,R$.
M: Zweieinhalb Radien hoch, sonst fällst du raus.

## ef-grav-potential
T: Die Murmel im Trichter
A: Eine Murmel in einem tiefen Trichter kommt nur raus, wenn sie genug Schwung hat. So sitzen wir alle im Trichter der Erde. Wer raus will, braucht 11,2 km/s.
F: Warum rechnet man bei der Gravitation mit negativer Energie?
1: Ganz weit weg spürt man nichts mehr, dort setzt man die Null. Von dort fällt man in den Trichter hinein und verliert Lageenergie, also liegt alles im Trichter unter null.
2: Für die Kreisbahn reicht die Hälfte der Energie, die man zum Entkommen braucht. Weil Energie mit $v^2$ geht, ist der Faktor beim Tempo $\sqrt 2$.
3: Hat die Sonde mehr Energie als nötig, bleibt draußen etwas übrig. Dieser Rest ist die Bewegungsenergie, mit der sie weiterfliegt.
X: Im Weltraum gibt es keine Schwerkraft.
R: In der Höhe der ISS sind es noch rund 90 Prozent der Erdanziehung. Astronauten schweben, weil sie ständig fallen.
M: Negative Gesamtenergie heißt gefangen, ab null bist du frei.

## cap-car-highway
T: Nasse Autobahnausfahrt
A: Trocken geht die Ausfahrt mit 80 locker. Bei Regen mit abgefahrenen Reifen rutscht das Auto bei demselben Tempo geradeaus in die Leitplanke.
F: Warum sollte man in der Kurve nicht gleichzeitig stark bremsen?
1: Für die Kurve braucht das Auto eine Kraft nach innen, und die kommt nur von der Haftung der Reifen. Eine geneigte Straße hilft mit, weil die Normalkraft dann schon ein Stück nach innen zeigt.
2: Das Wasser muss durch das Profil weg. Fährt man zu schnell, staut es sich vor dem Reifen und hebt ihn an. Ohne Kontakt gibt es weder Lenken noch Bremsen.
3: Die Bewegungsenergie muss irgendwohin. In der Bremse wird sie durch Reibung zu Wärme, und weil sie mit $v^2$ wächst, wird es bei hohem Tempo schnell richtig heiß.
X: Doppeltes Tempo heißt doppelter Bremsweg.
R: Der Bremsweg wächst mit $v^2$, also auf das Vierfache.
M: Der Reifen hat nur ein Haftbudget. Wer es beim Bremsen ausgibt, hat es beim Lenken nicht mehr.

## found-forces-3d
T: Zwei ziehen am Schlitten
A: Zieht ihr zu zweit in dieselbe Richtung, geht der Schlitten ab. Zieht ihr schräg auseinander, geht ein Teil der Mühe verloren. Zieht ihr genau gegeneinander, passiert nichts.
F: Warum sind 10 N plus 10 N nicht immer 20 N?
1: Eine Kraft hat eine Richtung. Man kann sie deshalb durch zwei Teilkräfte ersetzen, eine nach rechts und eine nach oben, die zusammen genau dasselbe bewirken.
2: Was nach rechts zieht, stört nicht, was nach oben zieht. Darum darf man die Anteile getrennt addieren. Gezeichnet ergibt das die Diagonale im Parallelogramm.
3: Ist die Summe aller Kräfte null, gibt es keinen Grund für eine Beschleunigung. Der Ring bleibt, wo er ist.
X: Ruht ein Körper, wirken keine Kräfte auf ihn.
R: Es können viele wirken. Sie heben sich nur gegenseitig auf.
M: Kräfte sind Pfeile. Aneinanderhängen statt zusammenzählen.

## found-lever-torque
T: Die Wippe
A: Ein Kind kann einen Erwachsenen auf der Wippe hochheben. Es muss nur weit genug außen sitzen und der Erwachsene weit genug innen.
F: Wie kann eine kleine Kraft eine große im Gleichgewicht halten?
1: Außen legt die Kraft beim Drehen einen längeren Weg zurück und verrichtet mehr Arbeit. Doppelter Abstand bringt deshalb doppelte Drehwirkung.
2: Die eine Seite will links herum, die andere rechts herum. Sind beide Drehwirkungen gleich groß, gewinnt keine und der Balken ruht.
X: Im Gleichgewicht müssen beide Massen gleich groß sein.
R: Gleich sein müssen die Produkte aus Kraft und Hebelarm, nicht die Massen.
M: Langer Hebel, wenig Kraft. Aber dafür mehr Weg.

## found-energy-skate
T: Die Halfpipe
A: Ein Skater rollt die Halfpipe runter und auf der anderen Seite fast genauso hoch wieder rauf. Beim nächsten Mal ein bisschen weniger hoch, irgendwann steht er unten.
F: Wohin verschwindet die Energie, wenn der Skater langsam zur Ruhe kommt?
1: Am höchsten Punkt dreht die Bewegung um, dafür muss das Tempo kurz null sein. Die ganze Energie steckt dann in der Höhe.
2: Unten ist die gesamte Lageenergie zu Bewegung geworden: $m g h = \frac{1}{2} m v^2$. Auf beiden Seiten steht $m$, deshalb ist ein schwerer Skater unten genauso schnell wie ein leichter.
3: Reibung schüttelt die Atome in Rolle und Bahn durcheinander. Ungeordnetes Zittern wieder in geordnete Bewegung zu verwandeln, klappt nie vollständig.
X: Energie wird mit der Zeit verbraucht.
R: Die Summe bleibt immer gleich. Sie wandert nur in Wärme, die man kaum noch nutzen kann.
M: Hoch heißt Lage, unten heißt Tempo, warm heißt Reibung. Die Summe bleibt.

## ef-lightclock
T: Der Tennisball im Zug
A: Wirfst du im fahrenden Zug einen Ball senkrecht hoch, siehst du ihn rauf und runter fliegen. Jemand am Bahnsteig sieht einen Zickzack, also einen längeren Weg. Beim Licht hat das verrückte Folgen.
F: Was passiert mit der Zeit, wenn der Weg länger wird, das Licht aber nicht schneller sein darf?
1: Alle Messungen zeigen: Licht läuft für jeden mit $c$, egal wie schnell sich Lampe oder Beobachter bewegen. Diese Tatsache ist der Startpunkt, nicht ein Ergebnis.
2: Wer neben der Uhr sitzt, sieht das Licht auf dem kürzesten Weg pendeln, nämlich senkrecht. Kürzer geht es nicht, darum ist die Eigenzeit die kleinste.
3: Während das Licht nach oben läuft, ist der Spiegel weitergeflogen. Der Lichtweg wird schräg, also länger. Bei gleichem Tempo $c$ dauert ein Tick dann länger.
4: Spiegelabstand, Flugstrecke und Lichtweg bilden ein rechtwinkliges Dreieck. Mehr als den Satz des Pythagoras braucht man für die Zeitdilatation nicht.
X: Bewegte Uhren gehen falsch, weil sie durch das Tempo beschädigt werden.
R: Die Zeit selbst vergeht langsamer. Auch Herzschlag, Atome und Alterung sind betroffen.
M: Längerer Lichtweg bei gleichem c braucht mehr Zeit.

## rel-lorentz-muons
T: Teilchen, die eigentlich tot sein müssten
A: Myonen entstehen in 10 km Höhe und leben nur etwa 2 Millionstel Sekunden. Selbst mit Lichtgeschwindigkeit kämen sie nur rund 660 m weit. Trotzdem fliegen gerade welche durch deine Hand.
F: Wie schaffen die Myonen 10 km, wenn ihre Zeit nur für 660 m reicht?
1: Ohne Relativität rechnet man Weg gleich Tempo mal Lebensdauer. Das reicht nicht mal für ein Zehntel der Strecke. Die Messung widerspricht dem klar.
2: Von der Erde aus gesehen läuft die Uhr der schnellen Myonen langsamer. Sie leben für uns länger und kommen deshalb weiter.
3: Das Myon selbst merkt davon nichts, für es ist die eigene Zeit normal. Dafür ist die Luftschicht, die ihm entgegenrast, zusammengestaucht. Der Weg ist also kürzer.
X: Entweder dehnt sich die Zeit oder es schrumpft die Länge, nur eins davon stimmt.
R: Es ist derselbe Effekt, von zwei Seiten beschrieben. Beide Rechnungen liefern dieselbe Zahl ankommender Myonen.
M: Wir sagen: Sie leben länger. Sie sagen: Der Weg ist kürzer. Beide haben recht.

## rel-minkowski
T: Zwei Blitze und ein Zug
A: Zwei Blitze schlagen vorne und hinten am Bahndamm ein. Du am Gleis sagst: gleichzeitig. Dein Freund im fahrenden Zug sagt: der vordere zuerst. Keiner irrt sich.
F: Gibt es überhaupt ein „Jetzt“, das für alle gilt?
1: Du stehst genau in der Mitte, beide Lichtsignale haben gleich weit und laufen gleich schnell. Kommen sie zusammen an, waren die Blitze für dich gleichzeitig.
2: Auch im Zug läuft Licht von vorn und hinten mit genau $c$. Trotzdem erreicht ihn das vordere zuerst. Er kann daraus nur schließen, dass der vordere Blitz früher war.
3: Alle Ereignisse, die für den Zug gleichzeitig sind, liegen auf seiner eigenen „Jetzt-Linie“. Weil er Gleichzeitigkeit anders beurteilt als du, ist diese Linie gekippt.
X: Das liegt nur daran, dass das Licht verschieden lang zu den Beobachtern braucht.
R: Auch wenn man die Laufzeiten herausrechnet, bleiben die Beobachter bei verschiedenen Reihenfolgen.
M: Gleichzeitig ist Ansichtssache, Ursache vor Wirkung nicht.

## rel-energy-mass
T: Warum man Licht nicht überholen kann
A: Im Teilchenbeschleuniger pumpt man immer mehr Energie in ein Elektron. Am Anfang wird es rasant schneller. Kurz vor der Lichtgeschwindigkeit bringt selbst doppelte Energie fast nichts mehr.
F: Wohin geht die Energie, wenn das Teilchen kaum noch schneller wird?
1: Masse selbst ist eine Form von Energie. Selbst ein ruhendes Elektron trägt 511 keV, deshalb kann es zusammen mit einem Positron ganz zu Strahlung werden.
2: Das Feld verrichtet die Arbeit $qU$, und die landet vollständig in der Energie des Teilchens. Diese Energie wächst unbegrenzt mit der Spannung.
3: Löst man nach $v$ auf, steht unter der Wurzel immer eine Zahl kleiner als eins. Man kommt $c$ beliebig nahe, erreicht es aber nur mit unendlich viel Energie.
X: Mit genug Spannung schafft man jedes Tempo, weil $\frac{1}{2} m v^2 = q U$ gilt.
R: Diese Formel gilt nur bis etwa 10 Prozent von $c$. Darüber muss man mit $\gamma$ rechnen.
M: Energie ist unbegrenzt, Tempo nicht.

## app-gps-relativity
X: Relativität spielt im Alltag keine Rolle.
R: Ohne die Korrektur wäre dein Navi nach einem Tag um rund 11 km daneben.
M: Schnell macht langsam, hoch macht schnell. Beim GPS gewinnt die Höhe.
`;
