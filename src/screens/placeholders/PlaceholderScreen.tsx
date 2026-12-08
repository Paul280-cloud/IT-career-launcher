export function PlaceholderScreen({ title, note }: { title: string; note: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-white p-8 text-center">
      <h1 className="text-xl font-bold text-on-surface">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-on-surface-variant">{note}</p>
      <p className="mt-4 inline-block rounded-full bg-surface-container px-3 py-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
        Coming in a later phase
      </p>
    </div>
  );
}
