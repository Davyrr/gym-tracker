/** Shown when a page can't load because the server didn't answer. */
export function ConnectionError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="py-12 text-center">
      <p className="text-slate-600">
        Couldn't reach the server. Check your connection and try again.
      </p>
      <button type="button" className="btn-secondary mt-4" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
