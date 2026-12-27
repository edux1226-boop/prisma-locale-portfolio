import { QrBoard, type QrView } from '@/components/venue/qr-board';
import { PageHead } from '@/components/ui/kit';
import { fmtDateTime } from '@/lib/dates';
import { readQrStyle } from '@/lib/qr';
import { env } from '@/server/env';
import { listQr, qrUrl } from '@/server/qr';
import { venuePage } from '@/server/workspace';

export const metadata = { title: 'QR e tavoli' };
export default async function Page({ params }: PageProps<'/locale/[rid]/qr'>) {
  const { rid } = await params;
  const w = await venuePage(rid);
  const f = w.plan.features;
  const all: QrView[] = (await listQr(rid)).map(({ code, last_scan, ...q }) => ({ ...q, url: qrUrl(code), last: last_scan && fmtDateTime(last_scan) }));
  return (
    <>
      <PageHead title={f.table_qr ? 'QR e tavoli' : 'QR code'} lead="Ogni codice è permanente: puoi cambiare il menù quante volte vuoi senza ristampare." />
      <QrBoard rid={rid} main={all.find((q) => !q.table_id)!} tables={all.filter((q) => q.table_id)} style={readQrStyle(w.restaurant.qr_style)} logo={w.restaurant.logo_key} tableQr={f.table_qr} stats={f.scan_stats} published={!!w.restaurant.live_version_id} local={/localhost|127\.0\.0\.1/.test(env.appUrl)} />
    </>
  );
}
