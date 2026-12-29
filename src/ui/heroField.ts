/**
 * Hintergrund der Startseite: Wasserwellen aus zwei Quellen, wirklich überlagert.
 * Eine Quelle folgt dem Zeiger. Läuft nur, solange man sie sieht.
 */
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform vec2 uS1;uniform vec2 uS2;
uniform vec3 uBase;uniform vec3 uInk;uniform vec3 uAccent;uniform float uDark;uniform float uNarrow;
const float K=78.;
float amp(float r){return 1./sqrt(1.+r*7.);}
void main(){
  vec2 p=gl_FragCoord.xy/uRes.y;float asp=uRes.x/uRes.y;
  vec2 d1=p-uS1;vec2 d2=p-uS2;float r1=length(d1)+1e-4;float r2=length(d2)+1e-4;
  float a1=amp(r1);float a2=amp(r2);
  float f1=K*r1-uTime*2.4;float f2=K*r2-uTime*2.4;
  float h=a1*sin(f1)+a2*sin(f2);
  vec2 grad=a1*cos(f1)*d1/r1+a2*cos(f2)*d2/r2;
  float env=a1*a1+a2*a2+2.*a1*a2*cos(K*(r1-r2));
  vec3 n=normalize(vec3(-grad*.85,1.));
  vec3 l=normalize(vec3(-.55,.62,.56));
  float dif=dot(n,l);
  float spec=pow(max(0.,dot(reflect(-l,n),vec3(0.,0.,1.))),22.);
  float side=mix(smoothstep(.16*asp,.66*asp,p.x),1.-smoothstep(.2,.74,p.y),uNarrow);
  float mask=side*smoothstep(0.,.2,p.y)*smoothstep(1.06,.8,p.y)*exp(-.55*min(r1,r2));
  vec3 c=uBase;
  float lit=(dif-l.z)*mask;
  c+=mix(uInk-uBase,vec3(1.),uDark>.5?0.:.2)*lit*(uDark>.5?.3:.16);
  c+=(uDark>.5?uAccent:uAccent-uBase)*mask*(.34*clamp(env*.8,0.,1.)*smoothstep(-.1,1.1,h)+spec*(uDark>.5?.42:.12));
  float dot1=smoothstep(.0075,.0055,r1)+smoothstep(.0075,.0055,r2);
  float ring=smoothstep(.0022,0.,abs(r1-.016))+smoothstep(.0022,0.,abs(r2-.016));
  c=mix(c,uAccent,clamp(dot1+ring*.6,0.,1.));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`;

type Rgb = [number, number, number];
function cssRgb(el: Element, name: string, fallback: Rgb): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(el).getPropertyValue(name).trim());
  if (!m) return fallback;
  const v = Number.parseInt(m[1], 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

export interface HeroField {
  /** Hängt das Bild in den Kopfbereich ein und übernimmt die Farben des Designs. */
  attach(host: HTMLElement): void;
}

let field: HeroField | null = null;
/** Es gibt genau eine Fläche; sie überlebt das Neuzeichnen der Startseite. */
export function heroField(): HeroField {
  field ??= createField();
  return field;
}

function createField(): HeroField {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const program = gl ? build(gl) : null;
  if (!gl || !program) {
    // Ohne WebGL bleiben ruhige Ringe aus CSS stehen
    return { attach: (host) => host.classList.add('no-gl') };
  }
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { res: at('uRes'), time: at('uTime'), s1: at('uS1'), s2: at('uS2'), base: at('uBase'), ink: at('uInk'), accent: at('uAccent'), dark: at('uDark'), narrow: at('uNarrow') };

  let host: HTMLElement | null = null;
  let visible = false;
  let raf = 0;
  let last = 0;
  let time = 7;
  let pointer: [number, number] | null = null;
  const pos: [number, number] = [0, 0];
  let placed = false;

  const draw = () => {
    if (!host) return;
    const [w, h] = [canvas.width, canvas.height];
    if (w < 2 || h < 2) return;
    const asp = w / h;
    const narrow = asp < 1.15;
    const rest: [number, number] = narrow ? [asp * 0.32, 0.2 + 0.03 * Math.sin(time * 0.23)] : [asp * (0.68 + 0.02 * Math.sin(time * 0.21)), 0.7 + 0.04 * Math.sin(time * 0.17)];
    const goal = pointer ?? rest;
    const k = placed ? 0.045 : 1;
    pos[0] += (goal[0] - pos[0]) * k;
    pos[1] += (goal[1] - pos[1]) * k;
    placed = true;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u.res, w, h);
    gl.uniform1f(u.time, time);
    gl.uniform2f(u.s1, asp * (narrow ? 0.7 : 0.8), narrow ? 0.3 : 0.36);
    gl.uniform2f(u.s2, pos[0], pos[1]);
    gl.uniform1f(u.narrow, narrow ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    raf = 0;
    if (!visible || document.hidden || still.matches) return;
    time += Math.min(0.05, (now - last) / 1000);
    last = now;
    draw();
    raf = requestAnimationFrame(loop);
  };
  const wake = () => {
    if (raf || !visible || document.hidden) return;
    if (still.matches) {
      draw();
      return;
    }
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const colors = () => {
    if (!host) return;
    const base = cssRgb(host, '--bg-canvas', [0.05, 0.04, 0.035]);
    gl.uniform3fv(u.base, base);
    gl.uniform3fv(u.ink, cssRgb(host, '--text-primary', [0.93, 0.9, 0.85]));
    gl.uniform3fv(u.accent, cssRgb(host, '--accent-electric', [0.9, 0.63, 0.14]));
    gl.uniform1f(u.dark, base[0] + base[1] + base[2] < 1 ? 1 : 0);
  };
  const size = () => {
    if (!host) return;
    const q = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(host.clientWidth * q);
    canvas.height = Math.round(host.clientHeight * q);
    draw();
  };

  const resized = new ResizeObserver(size);
  const seen = new IntersectionObserver((list) => {
    visible = list[list.length - 1].isIntersecting;
    wake();
  });
  seen.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  canvas.addEventListener('webglcontextlost', () => {
    visible = false;
    host?.classList.add('no-gl');
    canvas.remove();
  });

  return {
    attach(next) {
      if (canvas.parentElement !== next) {
        host = next;
        next.replaceChildren(canvas);
        resized.disconnect();
        resized.observe(next);
        const area = next.parentElement ?? next;
        const move = (e: PointerEvent) => {
          const r = next.getBoundingClientRect();
          const asp = r.width / r.height;
          const x = (e.clientX - r.left) / r.height;
          pointer = [asp < 1.15 ? x : Math.max(asp * 0.5, x), 1 - (e.clientY - r.top) / r.height];
          if (still.matches) draw();
        };
        area.addEventListener('pointermove', move);
        area.addEventListener('pointerdown', move);
        area.addEventListener('pointerleave', () => {
          pointer = null;
        });
      }
      colors();
      size();
      wake();
    },
  };
}

function build(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  return program;
}
