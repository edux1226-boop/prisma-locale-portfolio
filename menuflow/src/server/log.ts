import 'server-only';

/** Log strutturato su stdout: lo raccoglie qualunque hosting. */
export function logError(where: string, error: unknown, extra: Record<string, unknown> = {}) {
  const e = error instanceof Error ? { message: error.message, stack: error.stack, code: (error as { code?: string }).code } : { message: String(error) };
  console.error(JSON.stringify({ level: 'error', at: new Date().toISOString(), where, ...e, ...extra }));
}
