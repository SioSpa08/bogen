import { type Browser, expect, type Page, test } from '@playwright/test';

/** Zwei Geräte mit nachgebauter App-Hülle: Die Dateien liegen im Speicher, die Leitung läuft über den Test. */
type Meldung = { tun: string; ort?: string; id?: string; text?: string };
class Geraet {
  dateien = new Map<string, string>();
  partner: { id: string; name: string } | null = null;
  anderes!: Geraet;
  page!: Page;
  sucht = false;
  ja = false;

  constructor(private name: string) {}
  melde = (was: string, wert = ''): Promise<unknown> => this.page.evaluate(([a, b]) => (window as unknown as { bogenAbgleich?: (a: string, b: string) => void }).bogenAbgleich?.(a, b), [was, wert]).catch(() => undefined);

  async oeffne(browser: Browser): Promise<void> {
    this.page = await (await browser.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
    await this.page.exposeFunction('huelleRuf', (m: Meldung) => this.antworte(m));
    await this.page.addInitScript(() => {
      localStorage.setItem('bogen-sprache', 'de');
      localStorage.setItem('bogen-einfuehrung', '["alle"]');
      const w = window as unknown as { huelleRuf: (m: unknown) => Promise<unknown>; webkit: unknown };
      w.webkit = { messageHandlers: { bogen: { postMessage: (m: unknown) => w.huelleRuf(m) } } };
    });
    await this.page.goto('/');
    await this.page.waitForSelector('#app > *');
  }
  async antworte(m: Meldung): Promise<unknown> {
    const [ort, s] = [`${m.ort}/`, `${m.ort}/${m.id}`];
    switch (m.tun) {
      case 'alle':
        return [...this.dateien].filter(([k]) => k.startsWith(ort)).map(([, t]) => t);
      case 'hole':
        return this.dateien.get(s) ?? null;
      case 'leg':
        this.dateien.set(s, m.text!);
        return null;
      case 'weg':
        this.dateien.delete(s);
        return null;
      case 'partner':
      case 'abgleich':
        return this.partner;
      case 'sende':
        void this.anderes.melde('post', m.text);
        return null;
      case 'koppeln':
        this.sucht = true;
        if (this.anderes.sucht) for (const g of [this, this.anderes]) void g.melde('zahl', '048213');
        return null;
      case 'zahl-stimmt':
        this.ja = true;
        if (this.anderes.ja) for (const g of [this, this.anderes]) {
          g.partner = { id: g.anderes.name, name: g.anderes.name };
          // Das zweite Gerät erfährt es später, das erste schreibt dann schon
          void g.melde('gekoppelt', g.anderes.name).then(() => setTimeout(() => void g.melde('verbunden'), g === this ? 1200 : 200));
        }
        return null;
      case 'trenne':
        this.partner = null;
        void this.anderes.melde('getrennt');
        return null;
      default:
        return null;
    }
  }
  seiten = (): Array<{ id: string; titel: string; dinge: unknown[] }> => [...this.dateien].filter(([k]) => k.startsWith('seiten/')).map(([, t]) => JSON.parse(t));
}

const strich = async (p: Page, y: number): Promise<void> => {
  const r = (await p.locator('.papier').boundingBox())!;
  // Solange die Ansicht noch hereingleitet, nimmt das Papier nichts an
  await p.waitForFunction(([x, h]) => document.elementFromPoint(x, h)?.tagName === 'CANVAS', [r.x + r.width * 0.4, r.y + y]);
  await p.mouse.move(r.x + r.width * 0.4, r.y + y);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width * 0.6, r.y + y + 12, { steps: 6 });
  await p.mouse.move(r.x + r.width * 0.7, r.y + y - 8, { steps: 6 });
  await p.mouse.up();
};

test('Zwei Geräte: koppeln, abgleichen, gleichzeitig schreiben, trennen', async ({ browser }) => {
  test.setTimeout(60_000);
  const [a, b] = [new Geraet('iPad'), new Geraet('Mac')];
  a.anderes = b;
  b.anderes = a;
  await Promise.all([a.oeffne(browser), b.oeffne(browser)]);

  // Auf dem iPad gibt es schon eine Seite
  await a.page.goto('/#/heft/heft-physik');
  await a.page.getByRole('button', { name: 'Neue Seite' }).click();
  await a.page.locator('.menue').getByRole('button', { name: 'Mitschrift', exact: true }).click();
  await a.page.locator('.titel').fill('Fallender Apfel');
  await strich(a.page, 300);
  await expect.poll(() => a.seiten()[0]?.dinge.length).toBe(1);
  const id = a.seiten()[0].id;

  // Koppeln: Beide zeigen dieselbe Zahl, erst nach beiden „Ja“ geht es los
  for (const g of [a, b]) {
    await g.page.goto('/#/einstellungen');
    await g.page.getByRole('button', { name: 'Gerät koppeln' }).click();
  }
  for (const g of [a, b]) await expect(g.page.locator('.koppeln-zahl')).toHaveText('048 213');
  await a.page.getByRole('button', { name: 'Ja, koppeln' }).click();
  await expect(a.page.getByText('Bestätige die Zahl auch auf dem anderen Gerät.')).toBeVisible();
  expect(b.seiten()).toHaveLength(0);
  await b.page.getByRole('button', { name: 'Ja, koppeln' }).click();
  for (const g of [a, b]) await expect(g.page.getByText('Auf demselben Stand')).toBeVisible();
  expect(b.seiten().map((s) => s.titel)).toEqual(['Fallender Apfel']);
  // Vorher wurde auf beiden gesichert
  for (const g of [a, b]) expect([...g.dateien.keys()].filter((k) => k.startsWith('sicherungen/'))).toHaveLength(1);

  // Auf dem Mac liegt die Seite offen. Schreibt man auf dem iPad, erscheint es dort von selbst
  await b.page.goto(`/#/seite/${id}`);
  await expect(b.page.locator('.titel')).toHaveValue('Fallender Apfel');
  await a.page.goto(`/#/seite/${id}`);
  await a.page.locator('.titel').fill('Fallender Apfel, neu');
  await strich(a.page, 380);
  await expect(b.page.locator('.titel')).toHaveValue('Fallender Apfel, neu', { timeout: 15_000 });
  await expect.poll(() => b.seiten()[0].dinge.length).toBe(2);
  // Und auf der gerade ersetzten Seite schreibt man einfach weiter
  await strich(b.page, 460);
  await expect.poll(() => a.seiten()[0].dinge.length, { timeout: 15_000 }).toBe(3);
  expect(a.seiten()).toHaveLength(1);

  // Ohne Verbindung auf beiden geschrieben: Beide Fassungen bleiben
  for (const g of [a, b]) await g.melde('getrennt');
  await a.page.waitForTimeout(200);
  await strich(a.page, 540);
  await strich(b.page, 600);
  await expect.poll(() => [a, b].map((g) => g.seiten()[0].dinge.length)).toEqual([4, 4]);
  for (const g of [a, b]) await g.page.goto('/#/heft/heft-physik');
  for (const g of [a, b]) await g.melde('verbunden');
  await expect.poll(() => [a, b].map((g) => g.seiten().map((s) => s.titel).sort()), { timeout: 15_000 }).toEqual([['Fallender Apfel, neu', 'Fallender Apfel, neu (2)'], ['Fallender Apfel, neu', 'Fallender Apfel, neu (2)']]);
  for (const g of [a, b]) await expect(g.page.getByLabel('Fallender Apfel, neu (2)', { exact: true }).first()).toBeVisible();

  // Alles löschen trennt vorher. Auf dem anderen Gerät bleibt alles da
  await b.page.goto('/#/einstellungen');
  const weg = b.page.getByRole('button', { name: 'Alles löschen' });
  await weg.focus();
  await b.page.keyboard.down('Enter');
  await expect.poll(() => b.seiten().length).toBe(0);
  await b.page.keyboard.up('Enter');
  expect(b.partner).toBeNull();
  await a.page.waitForTimeout(500);
  expect(a.seiten()).toHaveLength(2);
});
