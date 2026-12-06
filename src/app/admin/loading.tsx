export default function AdminLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-6 w-52 animate-pulse rounded bg-surface" />
        <div className="h-3.5 w-80 animate-pulse rounded bg-surface" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>

      <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
    </div>
  );
}
