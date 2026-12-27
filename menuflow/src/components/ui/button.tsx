import Link from 'next/link';
import { LoaderCircle } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

const looks = {
  primary: 'bg-accent text-on-accent hover:brightness-110 font-semibold',
  plain: 'bg-raise text-ink border border-line hover:border-soft font-medium',
  quiet: 'text-soft hover:text-ink hover:bg-raise font-medium',
  danger: 'bg-bad-bg text-bad border border-bad/40 hover:border-bad font-medium',
};
const sizes = { sm: 'min-h-9 px-3 text-sm gap-1.5', md: 'min-h-11 px-4 text-[0.95rem] gap-2', lg: 'min-h-14 px-6 text-lg gap-2.5' };
export type Look = keyof typeof looks;
const cls = (look: Look, size: keyof typeof sizes, extra = '') =>
  `inline-flex items-center justify-center rounded-lg text-center leading-tight transition-[filter,border-color,background-color,color] duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${looks[look]} ${sizes[size]} ${extra}`;

type Own = { look?: Look; size?: keyof typeof sizes; children: ReactNode };
export function Button({ look = 'plain', size = 'md', busy, className, children, disabled, ...rest }: Own & { busy?: boolean } & ComponentProps<'button'>) {
  return (
    <button type="button" {...rest} disabled={disabled || busy} aria-busy={busy || undefined} className={cls(look, size, className)}>
      {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
export function LinkButton({ look = 'plain', size = 'md', className, children, ...rest }: Own & ComponentProps<typeof Link>) {
  return <Link {...rest} className={cls(look, size, className)}>{children}</Link>;
}
/** Per download e pagine esterne: un vero <a>, senza navigazione client. */
export function AnchorButton({ look = 'plain', size = 'md', className, children, ...rest }: Own & ComponentProps<'a'>) {
  return <a {...rest} className={cls(look, size, className)}>{children}</a>;
}
