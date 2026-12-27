import { Toasts } from '@/components/ui/feedback';
import { Wordmark } from '@/components/ui/wordmark';
import { getSettings } from '@/server/settings';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { brand_name } = await getSettings();
  return (
    <div data-theme="admin" className="grid min-h-dvh place-items-center px-5 py-10">
      <Toasts>
        <div className="w-full max-w-sm">
          <Wordmark name={brand_name} size="lg" />
          <div className="mt-10">{children}</div>
        </div>
      </Toasts>
    </div>
  );
}
