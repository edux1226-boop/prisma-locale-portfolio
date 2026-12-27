// Avvia la versione di produzione su un database di prova azzerato. Usato da "npm run e2e", dopo "npm run build".
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import postgres from 'postgres';

const admin = process.env.E2E_DATABASE_ADMIN_URL ?? 'postgres://postgres:postgres@localhost:5432/menuflow_test_e2e';
const u = new URL(admin);
if (!/test/.test(u.pathname)) throw new Error('Il nome del database di prova deve contenere "test": verrebbe azzerato.');
if (!existsSync('.next/standalone/server.js')) throw new Error('Prima esegui: npm run build');
const root = new URL(admin); root.pathname = '/postgres';
const sql = postgres(root.toString(), { max: 1, onnotice: () => {} }), name = u.pathname.slice(1);
await sql`drop database if exists ${sql(name)} with (force)`;
await sql`create database ${sql(name)}`;
await sql.end();

const app = new URL(admin); app.username = 'menuflow_app_e2e'; app.password = 'prova';
const PORT = process.env.E2E_PORT ?? '3100', dir = new URL('../.data/e2e-media', import.meta.url).pathname;
const env = {
  ...process.env, NODE_ENV: 'production', PORT, HOSTNAME: '127.0.0.1', DATABASE_ADMIN_URL: admin, DATABASE_URL: app.toString(), APP_URL: `http://localhost:${PORT}`,
  APP_SECRET: 'segreto-di-prova-lungo-almeno-trentadue-caratteri', CRON_SECRET: 'prova', STORAGE_DRIVER: 'local', STORAGE_DIR: dir, ANTHROPIC_API_KEY: '', STRIPE_SECRET_KEY: '', SMTP_URL: '',
};
rmSync(dir, { recursive: true, force: true });
// Stessa disposizione dei file dell'immagine Docker.
for (const [from, to] of [['.next/static', '.next/standalone/.next/static'], ['public', '.next/standalone/public'], ['scripts', '.next/standalone/scripts'], ['db', '.next/standalone/db']]) cpSync(from, to, { recursive: true });
const run = (file, ...args) => execFileSync('node', [file, ...args], { env, cwd: '.next/standalone', encoding: 'utf8' });
run('scripts/migrate.mjs');
const link = /http\S+/.exec(run('scripts/create-admin.mjs', 'admin@test.local', 'Amministratore'))[0];
const q = postgres(admin, { max: 1 });
await q`create table e2e_note (link text)`; await q`insert into e2e_note values (${link})`;
await q.end();
const server = spawn('node', ['server.js'], { env, cwd: '.next/standalone', stdio: 'inherit' });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.kill(s));
server.on('exit', (c) => process.exit(c ?? 0));
