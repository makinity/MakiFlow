export default function ProjectStudioLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 pb-48 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 animate-pulse rounded-full bg-surface" />
          <div className="space-y-1.5">
            <div className="h-5 w-44 animate-pulse rounded bg-surface" />
            <div className="h-3 w-28 animate-pulse rounded bg-surface" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 animate-pulse rounded-full bg-surface" />
          <div className="h-9 w-40 animate-pulse rounded-full bg-surface" />
        </div>
      </div>

      <div className="mb-5 flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-7 w-16 animate-pulse rounded-full bg-surface"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="aspect-[9/14] w-full animate-pulse rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
    </div>
  );
}
