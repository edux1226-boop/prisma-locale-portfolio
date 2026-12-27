import { vi } from 'vitest';
import { TEST_ENV } from './env';

Object.assign(process.env, TEST_ENV);

/** Cookie e intestazioni della richiesta simulata: i test esercitano le stesse funzioni usate dalle pagine. */
export const request = { cookies: new Map<string, string>(), headers: new Headers({ 'x-forwarded-for': '10.0.0.1' }) };
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (request.cookies.has(n) ? { name: n, value: request.cookies.get(n)! } : undefined),
    set: (n: string, v: string) => { request.cookies.set(n, v); }, delete: (n: string) => { request.cookies.delete(n); },
  }),
  headers: async () => request.headers,
}));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => { throw Object.assign(new Error(`redirect ${to}`), { digest: `NEXT_REDIRECT;${to}` }); },
  notFound: () => { throw Object.assign(new Error('notFound'), { digest: 'NEXT_NOT_FOUND' }); },
}));
// Fuori da Next la cache per richiesta non esiste: ogni chiamata rilegge.
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(f: T) => f }));
