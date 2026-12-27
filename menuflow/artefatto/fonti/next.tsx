/** Sostituti minimi dei moduli del server, che nella dimostrazione non esistono. */
import type { ComponentProps } from 'react';
export default function Link(p: ComponentProps<'a'>) { return <a {...p} />; }
export const useRouter = () => ({ refresh() {}, push() {}, replace() {} });
export const logoutAction = async () => {};
