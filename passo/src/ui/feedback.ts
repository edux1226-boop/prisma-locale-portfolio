/**
 * Feedback aptico. Android: navigator.vibrate. iPhone (iOS 18+): Safari non ha vibrate,
 * ma un interruttore nativo `<input switch>` dà un piccolo tocco aptico quando cambia:
 * se ne usa uno invisibile.
 */
let abilitato = true;
let interruttore: HTMLLabelElement | null = null;

export function impostaVibrazione(v: boolean) {
  abilitato = v;
}

function interruttoreIos(): HTMLLabelElement | null {
  if (interruttore) return interruttore;
  if (typeof document === 'undefined') return null;
  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;left:-10px;top:0';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  label.appendChild(input);
  document.body.appendChild(label);
  interruttore = label;
  return label;
}

export function vibra(tipo: 'tocco' | 'successo' | 'avviso' = 'tocco') {
  if (!abilitato) return;
  // Prima di un tocco il browser rifiuta la vibrazione (e lo scrive in console): meglio non provarci.
  const att = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (att && !att.hasBeenActive) return;
  try {
    if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
      navigator.vibrate(tipo === 'successo' ? [12, 60, 18] : tipo === 'avviso' ? [20, 40, 20] : 10);
      return;
    }
    interruttoreIos()?.click();
  } catch {
    /* il feedback è un di più: mai un errore */
  }
}

export function movimentoRidotto(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
