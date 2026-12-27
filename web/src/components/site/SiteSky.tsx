"use client";

import { useEffect, useRef } from "react";
import s from "./site.module.css";

type Props = {
  /** Sternbild-Stadium auf Unterseiten (0 = nur Sterne, 1 = Netzwerk). Auf der Startseite steuert die Reise. */
  stage?: number;
};

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
// Polarlicht: verschachteltes Rauschen, Band in Cyan/Violett/Blau, Vignette. Laeuft in halber Aufloesung.
const FRAGMENT = `precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;uniform float k;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;p+=m*.05;float tt=t*.035;
vec2 q=vec2(fbm(p*1.3+vec2(tt,0.)),fbm(p*1.3+vec2(3.1,-tt)));
float f=fbm(p*1.1+q*1.8+vec2(tt*.6,-tt*.4));
float band=smoothstep(.2,.9,f)*smoothstep(1.1,.0,abs(p.y-.1-(q.x-.5)*.9+sin(p.x*1.6+tt*4.)*.12));
band*=smoothstep(-1.1,.5,p.x+.25*k);
vec3 cy=vec3(.2,.79,.81),vi=vec3(.545,.36,.965),bl=vec3(.2,.32,.9);
vec3 c=mix(vi,cy,smoothstep(.35,.75,q.y+k*.25));
c=mix(c,bl,.2+.2*sin(tt*2.+p.x*1.5));
vec3 col=vec3(.022,.018,.07)+c*band*1.15+vi*.07*f*f;
col+=vec3(.9,.95,1.)*pow(band,6.)*.25;
col*=1.-.6*dot(uv-.5,uv-.5)*1.6;
gl_FragColor=vec4(col,1.);}`;

/**
 * Der Himmel hinter den Buehnen: Polarlicht (WebGL) und Sterne mit Sternbild (Canvas 2D).
 * Das Sternbild erzaehlt die Reise: viele Lichter (Find), vier ruecken zusammen (Align), Linien zwischen ihnen
 * (Founder Setup), weitere Gruppen ringsum (Connect). Auf der Startseite treibt die Sternenreise
 * ([data-journey]) den Fortschritt, sonst steht er auf `stage`.
 *
 * Gezeichnet wird nur, solange etwas Durchscheinendes im Bild ist: eine Buehne ([data-stage]), ein dunkler
 * Abschnitt (alles in <main> ohne data-light) oder der Fuss. Ueber hellen Abschnitten ruht der Himmel. Bei "weniger Bewegung" gibt es ein
 * stehendes Bild, das beim Scrollen neu gezeichnet wird.
 */
export function SiteSky({ stage = 0 }: Props) {
  const glRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const glc = glRef.current;
    const sky = skyRef.current;
    const g = sky?.getContext("2d");
    if (!glc || !sky || !g) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const journey = document.querySelector<HTMLElement>("[data-journey]");
    const sub = !journey;
    let P = journey ? 0 : clamp(stage);
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

    // WebGL
    const gl = glc.getContext("webgl", { antialias: false });
    let glDraw: ((time: number) => void) | null = null;
    if (gl) {
      const shader = (type: number, src: string) => { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
      const program = gl.createProgram()!;
      gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(program, "a");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const U = { r: gl.getUniformLocation(program, "r"), t: gl.getUniformLocation(program, "t"), m: gl.getUniformLocation(program, "m"), k: gl.getUniformLocation(program, "k") };
        glDraw = (time) => {
          gl.uniform2f(U.r, glc.width, glc.height);
          gl.uniform1f(U.t, time);
          gl.uniform2f(U.m, mouse.x, -mouse.y);
          gl.uniform1f(U.k, P);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
      }
    }

    // Groesse
    let W = 0;
    let H = 0;
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      sky.width = W * dpr;
      sky.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      glc.width = Math.round(W * 0.5);
      glc.height = Math.round(H * 0.5);
      if (gl) gl.viewport(0, 0, glc.width, glc.height);
    };
    size();

    // Sterne und Sternbild (fester Zufall, damit jeder Besuch denselben Himmel sieht)
    let seed = 11;
    const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const stars = Array.from({ length: 340 }, () => ({ x: R() * 2 - 1, y: R() * 2 - 1, z: 0.2 + R() * 0.8, r: 0.4 + R() * 1.1, tw: R() * 6.28, c: R() < 0.25 ? (R() < 0.5 ? "190,170,255" : "150,230,240") : "235,232,255" }));
    const cand = Array.from({ length: 14 }, (_, i) => { const an = R() * 6.283; const rd = 0.55 + R() * 0.9; return { x: Math.cos(an) * rd * 1.25, y: Math.sin(an) * rd * 0.85, c: i % 2 }; });
    const RING = [-2.2, -0.6, 0.8, 2.4].map((a) => ({ x: Math.cos(a) * 0.62, y: Math.sin(a) * 0.48 }));
    const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]];
    const groups = Array.from({ length: 7 }, (_, i) => { const a = i * 0.8976 + 0.3; const d = 2.1 + (i % 3) * 0.45; return { x: Math.cos(a) * d * 1.2, y: Math.sin(a) * d * 0.8, nodes: Array.from({ length: 3 + (i % 2) }, () => ({ x: (R() - 0.5) * 0.6, y: (R() - 0.5) * 0.5 })) }; });
    const COL = ["155,130,255", "90,215,235"];
    const glow = (x: number, y: number, rad: number, col: string, a: number) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${col},${a})`);
      gr.addColorStop(0.25, `rgba(${col},${a * 0.35})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    };

    const drawSky = (t: number) => {
      g.clearRect(0, 0, W, H);
      const wide = W > 980;
      const ch = P * 4;
      const a = clamp(ch / 0.8);
      const b = ease(clamp(ch - 1));
      const c = clamp(ch - 2);
      const d = ease(clamp(ch - 3));
      // Unterseiten: Sternbild kleiner und weiter rechts, damit der Text frei bleibt
      const zoom = mix(1, 0.42, d) * (sub ? 0.82 : 1);
      const cx = W * (wide ? (sub ? 0.74 : 0.66) : 0.5) + mouse.x * -24;
      const cy = H * (wide ? (sub ? 0.46 : 0.5) : 0.3) + mouse.y * -18;
      const u = Math.min(W * (wide ? 0.34 : 0.48), H * 0.42) * zoom;
      for (const st of stars) {
        let x = st.x + t * 0.004 * st.z;
        x = (((x + 1) % 2) + 2) % 2 - 1;
        const px = W / 2 + x * W * 0.6 * mix(1, 0.85, d) - mouse.x * 40 * st.z;
        const py = H / 2 + st.y * H * 0.6 * mix(1, 0.85, d) - mouse.y * 30 * st.z;
        const tw = reduce ? 0.8 : 0.55 + 0.45 * Math.sin(t * (0.8 + st.z) + st.tw);
        g.fillStyle = `rgba(${st.c},${0.25 + 0.6 * tw * st.z})`;
        g.beginPath();
        g.arc(px, py, st.r * st.z, 0, 6.283);
        g.fill();
      }
      // Auf schmalen Unterseiten laege das Sternbild hinter dem Text
      if (P <= 0 || (sub && !wide)) return;
      const team = [0, 1, 2, 3].map((i) => ({ x: mix(cand[i].x, RING[i].x, b), y: mix(cand[i].y, RING[i].y, b) }));
      const sp = (o: { x: number; y: number }) => ({ x: cx + o.x * u, y: cy + o.y * u });
      if (b > 0) {
        g.strokeStyle = `rgba(185,163,255,${0.22 * b * (1 - d * 0.7)})`;
        g.lineWidth = 1;
        g.setLineDash([3, 7]);
        g.beginPath();
        g.ellipse(cx, cy, 0.62 * u, 0.48 * u, 0, 0, 6.283);
        g.stroke();
        g.setLineDash([]);
      }
      if (c > 0) EDGES.forEach(([i, j], e) => {
        const k = clamp(c * EDGES.length * 1.1 - e);
        if (k <= 0) return;
        const A = sp(team[i]);
        const B = sp(team[j]);
        const gr = g.createLinearGradient(A.x, A.y, B.x, B.y);
        gr.addColorStop(0, "rgba(90,215,235,.9)");
        gr.addColorStop(1, "rgba(155,130,255,.9)");
        g.strokeStyle = gr;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(A.x, A.y);
        g.lineTo(mix(A.x, B.x, k), mix(A.y, B.y, k));
        g.stroke();
      });
      if (d > 0) groups.forEach((gp, gi) => {
        const G = sp(gp);
        g.strokeStyle = `rgba(185,163,255,${0.16 * d})`;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(G.x, G.y);
        g.stroke();
        const f = reduce ? 0.5 : (t * 0.25 + gi * 0.37) % 1;
        glow(mix(cx, G.x, f), mix(cy, G.y, f), 10, COL[gi % 2], 0.9 * d);
        gp.nodes.forEach((nd, ni) => {
          const N = sp({ x: gp.x + nd.x, y: gp.y + nd.y });
          if (ni) {
            const M = sp({ x: gp.x + gp.nodes[ni - 1].x, y: gp.y + gp.nodes[ni - 1].y });
            g.strokeStyle = `rgba(150,230,240,${0.35 * d})`;
            g.beginPath();
            g.moveTo(M.x, M.y);
            g.lineTo(N.x, N.y);
            g.stroke();
          }
          glow(N.x, N.y, 12, COL[(gi + ni) % 2], 0.9 * d);
        });
      });
      cand.forEach((cd, i) => {
        const vis = clamp(a * cand.length * 1.2 - i);
        if (vis <= 0) return;
        const isTeam = i < 4;
        const S = sp(isTeam ? team[i] : cd);
        const al = isTeam ? vis : vis * mix(1, 0.28, b) * (1 - d * 0.5);
        const pulse = reduce ? 1 : 0.85 + 0.15 * Math.sin(t * 2 + i);
        glow(S.x, S.y, (isTeam ? 34 + 10 * b : 22) * pulse, COL[cd.c], al * (isTeam ? 0.95 : 0.7));
        g.fillStyle = `rgba(255,255,255,${al})`;
        g.beginPath();
        g.arc(S.x, S.y, isTeam ? 2.6 : 1.8, 0, 6.283);
        g.fill();
      });
    };

    const progress = () => {
      if (!journey) return;
      const r = journey.getBoundingClientRect();
      P = clamp(-r.top / (r.height - window.innerHeight));
    };
    progress();

    // Nur zeichnen, solange eine Buehne im Bild ist
    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))), { rootMargin: "100px" });
    document.querySelectorAll("[data-stage], main > section:not([data-light]), main > div:not([data-light]), body footer").forEach((el) => io.observe(el));

    const t0 = performance.now();
    let first = true;
    let raf = 0;
    const paint = (t: number) => { if (glDraw) glDraw(t + 20); drawSky(t); };
    const frame = (now: number) => {
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      if (visible.size || first) { paint((now - t0) / 1000); first = false; }
      raf = requestAnimationFrame(frame);
    };
    const still = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => paint(0)); };

    const onScroll = () => { progress(); if (reduce) still(); };
    const onResize = () => { size(); progress(); if (reduce) still(); };
    const onPointer = (e: PointerEvent) => { mouse.tx = e.clientX / window.innerWidth - 0.5; mouse.ty = e.clientY / window.innerHeight - 0.5; };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    if (reduce) still();
    else {
      window.addEventListener("pointermove", onPointer, { passive: true });
      raf = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [stage]);

  return (
    <>
      <canvas ref={glRef} className={s.sky} aria-hidden="true" />
      <canvas ref={skyRef} className={s.sky} aria-hidden="true" />
      <div className={s.grain} aria-hidden="true" />
    </>
  );
}
