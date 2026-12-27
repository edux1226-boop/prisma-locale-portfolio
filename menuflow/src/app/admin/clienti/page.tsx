import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { Tent } from '@/components/admin/tent';
import { Button, LinkButton } from '@/components/ui/button';
import { accessTone, Badge, Empty, Input, PageHead, Select } from '@/components/ui/kit';
import { fmtDate } from '@/lib/dates';
import { kindName } from '@/lib/kinds';
import { money } from '@/lib/money';
import { listClients } from '@/server/overview';
import { getPlans } from '@/server/settings';

export const metadata = { title: 'Clienti' };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function Page({ searchParams }: PageProps<'/admin/clienti'>) {
  const p = await searchParams;
  const f = { q: one(p.q), plan: one(p.piano), state: one(p.stato) };
  const [rows, plans] = await Promise.all([listClients(f), getPlans()]);
  const filtered = !!(f.q || f.plan || f.state);
  return (
    <>
      <PageHead title="Clienti" lead={`${rows.length} ${rows.length === 1 ? 'locale' : 'locali'}${filtered ? ' con questi filtri' : ''}`}>
        <LinkButton href="/admin/clienti/nuovo" look="primary"><Plus size={18} aria-hidden />Nuovo cliente</LinkButton>
      </PageHead>
      <form className="mb-5 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
        <Input name="q" type="search" defaultValue={f.q} placeholder="Cerca per nome, proprietario o email" aria-label="Cerca" />
        <Select name="piano" defaultValue={f.plan ?? ''} aria-label="Piano"><option value="">Tutti i piani</option>{plans.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
        <Select name="stato" defaultValue={f.state ?? ''} aria-label="Stato"><option value="">Tutti gli stati</option><option value="ok">Attivi</option><option value="grace">In scadenza o da saldare</option><option value="pending">Da attivare</option><option value="blocked">Sospesi e scaduti</option><option value="deleted">Eliminati</option></Select>
        <Button type="submit"><Search size={18} aria-hidden />Filtra</Button>
      </form>
      {rows.length === 0 ? (
        filtered ? <Empty title="Nessun cliente con questi filtri" action={<LinkButton href="/admin/clienti">Togli i filtri</LinkButton>} />
          : <Empty title="Aggiungi il primo ristorante" action={<LinkButton href="/admin/clienti/nuovo" look="primary">Nuovo cliente</LinkButton>}>Bastano nome, email del proprietario e piano. Il QR nasce subito, il menù si crea o si importa dopo.</Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
          {rows.map((r) => (
            <li key={r.id}><Link href={`/admin/clienti/${r.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-3.5 hover:bg-raise md:grid-cols-[auto_1.6fr_1fr_1fr_auto]">
              <Tent name={r.name} design={r.design} logo={r.logo_key} />
              <span className="min-w-0"><span className="flex items-center gap-2"><span className="truncate font-semibold">{r.name}</span>{r.is_demo && <Badge>Prova</Badge>}{!r.live_version_id && <Badge tone="warn">Menù da pubblicare</Badge>}</span>
                <span className="block truncate text-sm text-soft">{kindName(r.kind)}{r.owner_name && `, ${r.owner_name}`}</span></span>
              <span className="hidden md:block"><span className="block font-medium">{r.plan_name}</span><span className="num block text-sm text-soft">{money(r.monthly_cents)} al mese</span></span>
              <span className="hidden text-soft md:block"><span className="block text-sm">Rinnovo</span><span className="num block text-ink">{fmtDate(r.period_end)}</span></span>
              <Badge tone={accessTone(r.access.state)}>{r.access.label}</Badge>
            </Link></li>
          ))}
        </ul>
      )}
    </>
  );
}
