/**
 * Un rintocco breve per la fine del timer, generato con Web Audio (niente file da scaricare).
 * I browser lo permettono solo dopo un tocco: `preparaSuono` va chiamato da un gesto dell'utente.
 */
let ctx: AudioContext | null = null;

export function preparaSuono() {
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function rintocco(note: number[] = [660, 880]) {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + 0.02;
    note.forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = t0 + i * 0.22;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + 1);
    });
  } catch {
    /* il suono è un di più */
  }
}
