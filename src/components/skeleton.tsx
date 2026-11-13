export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Đang tải" className="animate-pulse">
      <div className="mb-6 flex items-end justify-between gap-3">
        <div className="h-7 w-40 rounded-md bg-surface-3" />
        <div className="h-10 w-48 rounded-xl bg-surface-2" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 rounded-xl bg-surface-2" />
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="h-72 rounded-xl bg-surface-2" />
        <div className="h-72 rounded-xl bg-surface-2" />
      </div>
    </div>
  );
}
