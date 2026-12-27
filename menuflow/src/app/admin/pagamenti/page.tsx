import { Empty, PageHead, Panel } from '@/components/ui/kit';
import { listPayments } from '@/server/overview';
import { PaymentTable } from '../clienti/[rid]/payments';

export const metadata = { title: 'Pagamenti' };
export default async function Page() {
  const rows = await listPayments({});
  const open = rows.filter((r) => r.status === 'pending' || r.status === 'failed'), rest = rows.filter((r) => !open.includes(r));
  return (
    <>
      <PageHead title="Pagamenti" lead="Una settimana prima di ogni scadenza la richiesta di rinnovo compare qui da sola. I locali di prova sono esclusi." />
      {rows.length === 0 ? <Empty title="Nessun pagamento">Compariranno alla creazione del primo cliente.</Empty> : <div className="space-y-5">
        <Panel title="Da incassare"><PaymentTable rows={open} venues /></Panel>
        <Panel title="Registrati"><PaymentTable rows={rest} venues /></Panel>
      </div>}
    </>
  );
}
