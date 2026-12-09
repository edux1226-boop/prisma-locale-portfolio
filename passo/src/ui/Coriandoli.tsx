import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { movimentoRidotto } from './feedback';

let scatto = 0;
const asc = new Set<() => void>();

/** Lancia una piccola pioggia di coriandoli nei colori delle aree (mai con movimento ridotto). */
export function lanciaCoriandoli() {
  if (movimentoRidotto()) return;
  scatto++;
  asc.forEach((f) => f());
}

const COLORI = ['indaco', 'viola', 'corallo', 'ambra', 'rosa', 'ottanio', 'salvia', 'cielo'];

interface Pezzo {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  w: number;
  h: number;
  c: string;
}

export function CoriandoliHost() {
  const n = useSyncExternalStore(
    (f) => {
      asc.add(f);
      return () => asc.delete(f);
    },
    () => scatto,
  );
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (n === 0) return;
    const cv = canvas.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth;
    const H = window.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.scale(dpr, dpr);
    const stile = getComputedStyle(document.documentElement);
    const colori = COLORI.map((c) => stile.getPropertyValue(`--${c}`).trim() || '#888');
    const pezzi: Pezzo[] = Array.from({ length: 90 }, (_, i) => {
      const daSinistra = i % 2 === 0;
      return {
        x: daSinistra ? -10 : W + 10,
        y: H * 0.55 + Math.random() * H * 0.2,
        vx: (daSinistra ? 1 : -1) * (4 + Math.random() * 7),
        vy: -(9 + Math.random() * 9),
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        w: 6 + Math.random() * 6,
        h: 3 + Math.random() * 4,
        c: colori[i % colori.length]!,
      };
    });
    let raf = 0;
    const inizio = performance.now();
    const passo = (t: number) => {
      const trascorso = t - inizio;
      ctx.clearRect(0, 0, W, H);
      for (const p of pezzi) {
        p.vy += 0.32;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - trascorso / 2600);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
        ctx.restore();
      }
      if (trascorso < 2600) raf = requestAnimationFrame(passo);
      else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [n]);

  return createPortal(<canvas ref={canvas} className="pointer-events-none fixed inset-0 z-[60] h-full w-full" aria-hidden="true" />, document.body);
}
