'use client';
import { Crash } from '@/components/ui/crash';
export default function ErrorPage(p: { error: unknown; retry: () => void }) {
  return <div data-theme="venue" className="min-h-dvh"><Crash {...p} /></div>;
}
