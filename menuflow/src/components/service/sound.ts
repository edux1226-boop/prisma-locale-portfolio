'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export const TONES = { campanello: 'Campanello', cucina: 'Suono forte', discreto: 'Discreto' } as const;
export type SoundPrefs = { on: boolean; tone: keyof typeof TONES; volume: number; repeat: boolean; warn: number; late: number };
const DEFAULTS: SoundPrefs = { on: true, tone: 'campanello', volume: 80, repeat: true, warn: 10, late: 20 };
/** Frequenza, inizio e durata di ogni nota. */
const SCORE: Record<keyof typeof TONES, [OscillatorType, [number, number, number][]]> = {
  campanello: ['sine', [[988, 0, .5], [1319, .18, .9]]],
  cucina: ['square', [[880, 0, .16], [880, .24, .16], [1175, .48, .4]]],
  discreto: ['sine', [[660, 0, .35]]],
};

/** Preferenze di questo schermo e suono di avviso. Il browser permette l'audio solo dopo un tocco. */
export function useSound(name: string) {
  const key = `mf-suono-${name}`;
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => { try { setPrefs({ ...DEFAULTS, ...JSON.parse(localStorage.getItem(key) ?? '{}') }); } catch { /* preferenze illeggibili */ } }, [key]);
  const save = (x: Partial<SoundPrefs>) => setPrefs((p) => { const n = { ...p, ...x }; try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* memoria bloccata */ } return n; });
  const play = useCallback((p: SoundPrefs) => {
    const c = ctx.current;
    if (!c || !p.on) return;
    if (c.state === 'suspended') c.resume();
    const [type, notes] = SCORE[p.tone];
    for (const [hz, at, len] of notes) {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
      o.type = type; o.frequency.value = hz;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((p.volume / 100) * (type === 'square' ? .35 : .9), t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + len);
    }
  }, []);
  const unlock = async () => { try { ctx.current ??= new AudioContext(); await ctx.current.resume(); } catch { /* audio non disponibile */ } setReady(true); };
  return { prefs, save, play, unlock, ready };
}

/** Lo schermo del tablet resta acceso durante il servizio, dove il browser lo permette. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null, dead = false;
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { if (dead) l.release(); else lock = l; }).catch(() => {}); };
    ask(); document.addEventListener('visibilitychange', ask);
    return () => { dead = true; document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}); };
  }, [on]);
}
