/** I test usano un database dedicato: mai quello di lavoro. */
export const ADMIN_URL = process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://postgres:postgres@localhost:5432/menuflow_test';
export const APP_URL = (() => { const u = new URL(ADMIN_URL); u.username = 'menuflow_app_test'; u.password = 'test'; return u.toString(); })();
if (!/test/.test(new URL(ADMIN_URL).pathname)) throw new Error('Il nome del database di prova deve contenere "test": verrebbe svuotato.');
export const TEST_ENV = {
  DATABASE_URL: APP_URL, DATABASE_ADMIN_URL: ADMIN_URL, APP_SECRET: 'segreto-di-prova-lungo-almeno-trentadue-caratteri', APP_URL: 'http://localhost:3000',
  STORAGE_DRIVER: 'local', STORAGE_DIR: './.data/test-media', CRON_SECRET: 'cron-di-prova', ANTHROPIC_API_KEY: '', STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: '', SMTP_URL: '', DATABASE_POOL: '5',
};
