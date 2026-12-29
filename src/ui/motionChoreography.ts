type GsapInstance = typeof import('gsap').gsap;

let gsapCached: GsapInstance | null = null;
let gsapLoading: Promise<GsapInstance | null> | null = null;

function isReducedMotion(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
}

async function getGsap(): Promise<GsapInstance | null> {
  if (isReducedMotion()) return null;
  if (gsapCached) return gsapCached;
  if (!gsapLoading) {
    gsapLoading = import('gsap')
      .then((m) => {
        gsapCached = m.gsap;
        return gsapCached;
      })
      .catch(() => null);
  }
  return gsapLoading;
}

const revealed = new WeakSet<Element>();
/**
 * Blendet Abschnitte beim Hinscrollen gestaffelt ein. Ohne Beobachter, mit reduzierter Bewegung
 * oder wenn der Beobachter nicht antwortet, steht alles sofort da.
 */
export function revealOnScroll(elements: Iterable<Element>): void {
  const list = Array.from(elements).filter((el) => !revealed.has(el));
  for (const el of list) revealed.add(el);
  if (list.length === 0 || isReducedMotion() || !('IntersectionObserver' in window)) return;
  const showAll = () => {
    for (const el of list) el.classList.remove('rv-wait');
  };
  let answered = false;
  const watch = new IntersectionObserver(
    (entries) => {
      answered = true;
      let step = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        watch.unobserve(el);
        el.style.setProperty('--rv-delay', `${Math.min(step++, 8) * 55}ms`);
        el.classList.replace('rv-wait', 'rv-in');
        el.addEventListener('animationend', () => el.classList.remove('rv-in'), { once: true });
      }
    },
    { rootMargin: '0px 0px -6% 0px' }
  );
  for (const el of list) {
    el.classList.add('rv-wait');
    watch.observe(el);
  }
  setTimeout(() => !answered && showAll(), 900);
  window.addEventListener('beforeprint', showAll, { once: true });
}

/** Smooth viewport pan & zoom tween for the interactive Mindmap drafting canvas. */
export function animateViewportPanZoom(
  state: { scale: number; tx: number; ty: number },
  target: Partial<{ scale: number; tx: number; ty: number }>,
  onUpdate: () => void
): void {
  if (isReducedMotion()) {
    if (target.scale !== undefined) state.scale = target.scale;
    if (target.tx !== undefined) state.tx = target.tx;
    if (target.ty !== undefined) state.ty = target.ty;
    onUpdate();
    return;
  }
  void getGsap().then((g) => {
    if (!g) {
      if (target.scale !== undefined) state.scale = target.scale;
      if (target.tx !== undefined) state.tx = target.tx;
      if (target.ty !== undefined) state.ty = target.ty;
      onUpdate();
      return;
    }
    g.killTweensOf(state);
    g.to(state, {
      ...target,
      duration: 0.38,
      ease: 'power2.out',
      onUpdate,
    });
  });
}

/**
 * Progressive stroke-dashoffset reveal on highlighted SVG diagram connectors
 * (Mindmap foreground & prerequisite paths).
 */
export function animateSvgConnectorReveal(paths: Iterable<SVGPathElement>): void {
  if (isReducedMotion()) return;
  const list = Array.from(paths).slice(0, 24);
  if (list.length === 0) return;
  void getGsap().then((g) => {
    if (!g) return;
    list.forEach((p, idx) => {
      if (!p.isConnected) return;
      let len = 0;
      try {
        len = p.getTotalLength();
      } catch {
        return;
      }
      if (!Number.isFinite(len) || len < 4) return;
      g.killTweensOf(p);
      g.fromTo(
        p,
        { strokeDasharray: `${len}`, strokeDashoffset: len },
        {
          strokeDashoffset: 0,
          duration: 0.36,
          delay: Math.min(0.24, idx * 0.025),
          ease: 'power2.out',
          clearProps: 'strokeDasharray,strokeDashoffset',
        }
      );
    });
  });
}
