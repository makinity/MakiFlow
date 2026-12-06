export default function WorkspaceHubLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="h-9 w-64 animate-pulse rounded-full bg-surface" />
        <div className="h-8 w-32 animate-pulse rounded-full bg-surface" />
      </div>

      <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="space-y-2.5">
            <div className="aspect-video w-full animate-pulse rounded-2xl border border-border bg-surface" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-surface" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}
