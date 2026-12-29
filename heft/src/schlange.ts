/** Bilder entstehen nacheinander und in den Pausen. So bleiben Rollen und Wechseln flüssig, egal wie voll ein Heft ist. */
type Arbeit = () => Generator<void> | Promise<unknown>;
/** So viele Millisekunden je Bild auf dem Schirm gehören dem Zeichnen. */
const ZEIT = 5;
/** Wird gerade gerollt oder geschrieben, wartet ein Bild höchstens so lange. Was noch niemand sieht, wartet ohne Ende. */
const WARTE = 450;
const reihe: Array<{ el: Element; tu: Arbeit; bis: number }> = [];
let laeuft = false;
let bewegt = -1e4;
if (typeof document !== 'undefined') for (const w of ['scroll', 'pointerdown', 'pointermove']) document.addEventListener(w, () => (bewegt = performance.now()), { capture: true, passive: true });

const bild = (): Promise<number> => new Promise((ok) => requestAnimationFrame(ok));
async function lauf(): Promise<void> {
  while (reihe.length) {
    await bild();
    const jetzt = performance.now();
    if (jetzt - bewegt < 110 && jetzt < reihe[0].bis) continue;
    const { el, tu } = reihe.shift()!;
    // Was schon wieder weg ist, braucht kein Bild mehr
    if (!el.isConnected) continue;
    try {
      const r = tu();
      if (!('next' in r)) await r;
      else for (let bis = performance.now() + ZEIT; !r.next().done; ) if (performance.now() > bis) bis = (await bild()) + ZEIT;
    } catch (e) {
      console.error(e);
    }
  }
  laeuft = false;
}

export function spaeter(el: Element, tu: Arbeit, sichtbar = true): void {
  const neu = { el, tu, bis: sichtbar ? performance.now() + WARTE : Infinity };
  // Was man sieht, geht vor
  const i = sichtbar ? reihe.findIndex((q) => q.bis === Infinity) : -1;
  reihe.splice(i < 0 ? reihe.length : i, 0, neu);
  if (laeuft) return;
  laeuft = true;
  void lauf();
}
