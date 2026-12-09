/**
 * Dove vive l'app. In sviluppo e da sola è la radice ('/'); dentro un altro sito è una
 * cartella (es. '/passo-xyz/'), decisa in build con PASSO_BASE.
 * I percorsi interni partono sempre da '/': il router aggiunge da solo la cartella.
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Indirizzo vero di una pagina dell'app, da usare negli attributi href. */
export const qui = (percorso: string) => BASE + percorso;

/** Da indirizzo vero a percorso interno; null se l'indirizzo è fuori dall'app. */
export function percorsoInterno(pathname: string): string | null {
  if (!BASE) return pathname;
  if (pathname === BASE) return '/';
  return pathname.startsWith(BASE + '/') ? pathname.slice(BASE.length) : null;
}
