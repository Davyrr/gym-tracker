import type { ReactNode } from "react";

/** Grey blocks in the shape of what's loading, so the page doesn't jump. */
export function Skeleton({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="skeleton">
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

/** One grey block. Give it a height and a margin. */
export function Block({ className }: { className: string }) {
  return <div className={`bg-raised rounded-lg ${className}`} />;
}

/** A list of equally high rows. */
export function ListSkeleton({ rows, className }: { rows: number; className: string }) {
  return (
    <Skeleton>
      {Array.from({ length: rows }, (_, i) => (
        <Block key={i} className={className} />
      ))}
    </Skeleton>
  );
}
