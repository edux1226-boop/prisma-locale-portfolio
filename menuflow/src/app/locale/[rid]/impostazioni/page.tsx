import { InfoForm } from '@/components/venue/info-form';
import { Devices, ServiceRules, type DeviceView } from '@/components/venue/service-settings';
import { AnchorButton, LinkButton } from '@/components/ui/button';
import { Facts, PageHead, Panel } from '@/components/ui/kit';
import { PasswordChange } from '@/components/ui/password-change';
import { fmtDateTime } from '@/lib/dates';
import { asTenant } from '@/server/db';
import { env } from '@/server/env';
import { menuQuota, venuePage } from '@/server/workspace';
import { serviceSettings } from '@/server/orders';

export const metadata = { title: 'Impostazioni' };
export default async function Page({ params }: PageProps<'/locale/[rid]/impostazioni'>) {
  const { rid } = await params;
  const w = await venuePage(rid);
  const r = w.restaurant, ordering = w.plan.features.ordering;
  const [quota, devices] = await Promise.all([menuQuota(w), ordering ? asTenant(rid, (sql) => sql<{ id: string; name: string; kind: 'kitchen' | 'floor'; paired_at: Date | null; last_seen_at: Date | null }[]>`select id, name, kind, paired_at, last_seen_at from devices where revoked_at is null order by created_at`) : []]);
  const views: DeviceView[] = devices.map((d) => ({ id: d.id, name: d.name, kind: d.kind, paired: !!d.paired_at, seen: d.last_seen_at && fmtDateTime(d.last_seen_at) }));
  return (
    <>
      <PageHead title="Impostazioni" />
      <div className="space-y-5">
        {ordering && <Panel title="Regole del servizio"><ServiceRules rid={rid} rules={serviceSettings(w)} /></Panel>}
        {ordering && <Panel title="Tablet di cucina e sala"><Devices rid={rid} devices={views} address={`${env.appUrl}/dispositivo`} /></Panel>}
        <Panel title="Dati del locale">{!quota.canEdit && !w.isAdmin && <p className="mb-4 text-soft">Con il piano {w.plan.name} puoi aggiornare proprietario ed email. Gli altri dati compaiono nel menù: per cambiarli <LinkButton look="quiet" size="sm" href={`/locale/${rid}/assistenza`}>scrivi all&apos;assistenza</LinkButton></p>}
          <InfoForm rid={rid} info={{ name: r.name, kind: r.kind, owner_name: r.owner_name, email: r.email, phone: r.phone, address: r.address, description: r.description }} /></Panel>
        {w.session.kind === 'owner' && <Panel title="Accesso"><Facts rows={[['Email', w.session.email]]} /><div className="mt-5"><PasswordChange /></div></Panel>}
        <Panel title="I tuoi dati"><p className="mb-4 max-w-2xl text-soft">Scarica in un file tutto ciò che riguarda il locale: menù, versioni, tavoli, ordini, statistiche, richieste. Per cancellare l&apos;account e i dati, scrivi all&apos;assistenza.</p><div className="flex flex-wrap gap-2"><AnchorButton href={`/api/locale/${rid}/export`}>Scarica i miei dati</AnchorButton><LinkButton href={`/locale/${rid}/assistenza?oggetto=${encodeURIComponent('Vorrei cancellare account e dati')}`}>Chiedi la cancellazione</LinkButton></div></Panel>
      </div>
    </>
  );
}
