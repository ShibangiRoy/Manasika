import { Skeleton } from "./ui";

/** Shown while a section's code is downloading. Shaped like a page so nothing jumps. */
export function PageSkeleton() {
  return (
    <div className="page page-skeleton" aria-busy="true" aria-label="Loading">
      <Skeleton lines={1} height={18} />
      <div style={{ maxWidth: 520 }}><Skeleton lines={2} /></div>
      <div className="page-skeleton-grid">
        <Skeleton height={160} />
        <Skeleton height={160} />
        <Skeleton height={160} />
      </div>
    </div>
  );
}
