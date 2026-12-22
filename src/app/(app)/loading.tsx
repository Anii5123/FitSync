export default function AppLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-32 rounded-2xl border border-[#1e3346] bg-[#0d1a26]/80" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl border border-[#1e3346] bg-[#0d1a26]/70" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-56 rounded-2xl border border-[#1e3346] bg-[#0d1a26]/60" />
        <div className="h-56 rounded-2xl border border-[#1e3346] bg-[#0d1a26]/60" />
      </div>
    </div>
  );
}
