import { Badge, Notice, PageHead, Panel } from '@/components/ui/kit';
import { PasswordChange } from '@/components/ui/password-change';
import { requireAdminPage } from '@/server/auth';
import { asAdmin } from '@/server/db';
import { env, isStripeTest } from '@/server/env';
import { mailReady } from '@/server/mail';
import { getSettings } from '@/server/settings';
import { Admins, SettingsForm } from './form';

export const metadata = { title: 'Impostazioni' };
export default async function Page() {
  const me = await requireAdminPage();
  const [settings, admins] = await Promise.all([getSettings(), asAdmin((sql) => sql<{ id: string; name: string; email: string; disabled: boolean; last_login_at: Date | null }[]>`select id, name, email, disabled, last_login_at from users where role = 'admin' order by created_at`)]);
  const services: [string, boolean, string, string][] = [
    ['Intelligenza artificiale', !!env.aiKey, `Attiva, modello ${env.aiModel}`, 'ANTHROPIC_API_KEY'],
    ['Pagamenti Stripe', !!env.stripeKey && !!env.stripeWebhookSecret, isStripeTest() ? 'Attivi in modalità test: non si muovono soldi veri' : 'Attivi con soldi veri', !env.stripeKey ? 'STRIPE_SECRET_KEY' : 'STRIPE_WEBHOOK_SECRET'],
    ['Invio delle email', mailReady(), `Attivo, mittente ${env.mailFrom}`, 'SMTP_URL'],
    ['Manutenzione pianificata', !!env.cronSecret, 'Pronta: chiama /api/cron una volta al giorno', 'CRON_SECRET'],
  ];
  const local = /localhost|127\.0\.0\.1/.test(env.appUrl);
  return (
    <>
      <PageHead title="Impostazioni" />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Panel title="Nome e dati della piattaforma"><SettingsForm settings={settings} /></Panel>
        <div className="space-y-5">
          <Panel title="Servizi collegati">
            <ul className="divide-y divide-line">{services.map(([name, ok, on, key]) => <li key={name} className="flex items-start justify-between gap-4 py-3 first:pt-0"><span><b className="font-medium">{name}</b><span className="block text-sm text-soft">{ok ? on : `Imposta ${key} nelle variabili d'ambiente`}</span></span><Badge tone={ok ? 'ok' : 'warn'}>{ok ? 'Attivo' : 'Da configurare'}</Badge></li>)}
              <li className="flex items-start justify-between gap-4 py-3 last:pb-0"><span className="min-w-0"><b className="font-medium">Indirizzo nei QR</b><span className="block text-sm break-all text-soft">{env.appUrl}</span></span><Badge tone={local ? 'warn' : 'ok'}>{local ? 'Provvisorio' : 'Definitivo'}</Badge></li></ul>
            {local && <div className="mt-3"><Notice tone="warn" title="Non stampare ancora i QR">L&apos;indirizzo finisce dentro il codice stampato. Imposta prima APP_URL con il dominio definitivo.</Notice></div>}
          </Panel>
          <Panel title="Amministratori"><Admins rows={admins} me={me.id} /></Panel>
          <Panel title="La tua password"><PasswordChange /></Panel>
        </div>
      </div>
    </>
  );
}
