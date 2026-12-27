/** Errore previsto, con un messaggio pensato per chi usa il programma. */
export class AppError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = 'AppError';
  }
}
export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
