/** Alles an seinem Platz: Dieses Skript läuft auch auf Seiten, die nur einen Teil davon haben. */
const alle = (was, wo = document) => [...wo.querySelectorAll(was)];

// Lädt ein Bild nicht, steht dort kariertes Papier mit der Beschreibung
for (const b of alle('img[width]:not(.symbol)')) {
  const fehlt = () => {
    const p = document.createElement('div');
    p.className = 'platzhalter';
    p.setAttribute('role', 'img');
    p.setAttribute('aria-label', b.alt);
    p.style.aspectRatio = `${b.getAttribute('width')} / ${b.getAttribute('height')}`;
    const wort = document.createElement('span');
    wort.textContent = b.alt;
    p.append(wort);
    b.replaceWith(p);
  };
  if (b.complete && !b.naturalWidth && b.loading !== 'lazy') fehlt();
  else b.addEventListener('error', fehlt, { once: true });
}

// Der Bogen lässt sich ziehen, aber nie weiter als bis zu seinem Platz unter der Antwort
const bogen = document.querySelector('.bogen');
if (bogen) {
  const griff = document.querySelector('.griff');
  const karo = document.querySelector('.karo');
  let zug = 0;
  const platz = () => Math.max(0, karo.getBoundingClientRect().bottom - bogen.getBoundingClientRect().top + zug);
  const setze = (z) => {
    const voll = platz();
    zug = Math.min(Math.max(0, z), voll);
    bogen.style.setProperty('--zug', `${zug}px`);
    griff.setAttribute('aria-expanded', String(voll < 2 || zug > voll / 2));
  };
  let ab = null;
  let weit = 0;
  griff.addEventListener('pointerdown', (e) => {
    griff.setPointerCapture(e.pointerId);
    bogen.classList.remove('gleitet');
    ab = e.clientY - zug;
    weit = 0;
  });
  griff.addEventListener('pointermove', (e) => {
    if (ab === null) return;
    weit = Math.max(weit, Math.abs(e.clientY - ab - zug));
    setze(e.clientY - ab);
  });
  const los = () => (ab = null);
  griff.addEventListener('pointerup', los);
  griff.addEventListener('pointercancel', los);
  griff.addEventListener('click', (e) => {
    // Nach dem Ziehen ist der Klick keiner
    if (e.detail && weit > 4) return;
    bogen.classList.add('gleitet');
    setze(zug > platz() / 2 ? 0 : platz());
  });
  addEventListener('scroll', () => zug && setze(zug), { passive: true });
  addEventListener('resize', () => setze(zug));
}

// Kästchen vor eine Zeile, und sie liegt bei den offenen Fragen
const sammlung = document.querySelector('.sammlung');
if (sammlung) {
  const liste = sammlung.querySelector('ul');
  const zeilen = alle('.mitschrift li');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  const zeige = () => {
    liste.classList.toggle('leer', !liste.children.length);
    if (!liste.children.length) liste.dataset.wort = sammlung.dataset.leer;
  };
  const weg = (nr) => {
    const e = liste.querySelector(`[data-nr="${nr}"]`);
    zeilen[nr].querySelector('button').setAttribute('aria-pressed', 'false');
    if (!e) return;
    e.remove();
    zeige();
  };
  const dazu = (nr) => {
    const [z, e] = [zeilen[nr], document.createElement('li')];
    z.querySelector('button').setAttribute('aria-pressed', 'true');
    e.dataset.nr = nr;
    const wort = z.querySelector('span').cloneNode(true);
    const haken = document.createElement('button');
    haken.type = 'button';
    haken.className = 'kasten';
    haken.setAttribute('aria-label', sammlung.dataset.haken.replace('{}', wort.getAttribute('aria-label')));
    haken.append(document.createElement('i'));
    e.append(haken, wort);
    // Die Reihenfolge bleibt die der Mitschrift
    liste.insertBefore(e, [...liste.children].find((q) => Number(q.dataset.nr) > nr) ?? null);
    zeige();
    if (!ruhig.matches) e.animate([{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  };
  zeilen.forEach((z, nr) => z.querySelector('button').addEventListener('click', (e) => (e.currentTarget.getAttribute('aria-pressed') === 'true' ? weg(nr) : dazu(nr))));
  liste.addEventListener('click', (e) => {
    const zeile = e.target.closest('button')?.parentElement;
    if (!zeile) return;
    const nr = Number(zeile.dataset.nr);
    const naechste = zeile.nextElementSibling ?? zeile.previousElementSibling;
    zeile.classList.add('klar');
    setTimeout(() => {
      weg(nr);
      // Der Fokus geht nicht verloren: zur nächsten Zeile oder zurück ans Kästchen im Rand
      (naechste?.querySelector('button') ?? zeilen[nr].querySelector('button')).focus();
    }, ruhig.matches ? 0 : 380);
  });
}

// Der Versuch lädt erst, wenn man ihn will. Dann läuft hier die echte App. Ohne dieses Skript führt der Knopf dorthin
const buehne = document.querySelector('.buehne');
buehne?.querySelector('a').addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const f = document.createElement('iframe');
  f.src = buehne.dataset.app;
  f.title = buehne.dataset.titel;
  buehne.classList.add('laeuft');
  buehne.replaceChildren(f);
  f.focus();
});

// Auf der Cookie-Seite: nachsehen, was wirklich da ist
const speicher = document.querySelector('[data-speicher]');
if (speicher) {
  (async () => {
    const cookies = document.cookie.split(';').filter((q) => q.trim()).length;
    const namen = [];
    try {
      namen.push(...Object.keys(localStorage).filter((k) => k.startsWith('bogen-')));
      const lager = (await indexedDB.databases?.()) ?? [];
      namen.push(...lager.filter((q) => q.name === 'bogen').map((q) => q.name));
    } catch {
      /* Der Browser gibt darüber keine Auskunft, dann zählt nur, was er zeigt */
    }
    speicher.textContent = cookies || namen.length ? speicher.dataset.voll.replace('{c}', cookies).replace('{n}', namen.length ? `${namen.length} (${namen.join(', ')})` : '0') : speicher.dataset.leer;
  })();
}
