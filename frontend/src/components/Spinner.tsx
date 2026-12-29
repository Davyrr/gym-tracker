export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="text-faint flex justify-center py-12">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
