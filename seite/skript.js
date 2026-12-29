// Der Bogen lässt sich ziehen, aber nie weiter als bis zu seinem Platz unter der Antwort
const bogen = document.querySelector('.bogen');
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
  weit = Math.max(weit, Math.abs(e.clientY - ab - zug), weit);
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

// Der Versuch lädt erst, wenn man ihn will. Dann läuft hier die echte App
const buehne = document.querySelector('.buehne');
buehne.querySelector('button').addEventListener('click', () => {
  const f = document.createElement('iframe');
  f.src = buehne.dataset.app;
  f.title = buehne.dataset.titel;
  buehne.classList.add('laeuft');
  buehne.replaceChildren(f);
  f.focus();
});
