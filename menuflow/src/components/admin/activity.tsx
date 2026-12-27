import Link from 'next/link';
import { fmtDateTime } from '@/lib/dates';
import type { ActivityRow } from '@/server/overview';

export function ActivityList({ rows, hideVenue }: { rows: ActivityRow[]; hideVenue?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((a) => (
        <li key={a.id} className="flex items-baseline justify-between gap-4 py-2.5">
          <span className="min-w-0">
            <span className="block">{a.summary}</span>
            <span className="block text-sm text-soft">{!hideVenue && a.restaurant_id && a.name && <><Link className="underline underline-offset-4 hover:text-ink" href={`/admin/clienti/${a.restaurant_id}`}>{a.name}</Link>, </>}{a.actor_label || 'Sistema'}</span>
          </span>
          <time className="num shrink-0 text-sm text-soft">{fmtDateTime(a.at)}</time>
        </li>
      ))}
    </ul>
  );
}
