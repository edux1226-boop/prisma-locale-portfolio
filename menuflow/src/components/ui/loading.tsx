export function Loading() {
  return (
    <div role="status" aria-label="Caricamento" className="animate-pulse space-y-5">
      <div className="h-9 w-56 rounded-lg bg-raise" />
      <div className="h-40 rounded-xl bg-raise" />
      <div className="h-64 rounded-xl bg-raise" />
    </div>
  );
}
