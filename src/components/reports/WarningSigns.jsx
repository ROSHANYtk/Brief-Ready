export default function WarningSigns({ signs }) {
  const maxCount = signs.length ? Math.max(...signs.map((s) => s.count)) : 1;

  return (
    <section className="glass rounded-3xl p-5">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Recurring warnings</p>

      {signs.length === 0 ? (
        <p className="mt-4 text-[12.5px] text-muted-foreground">No warning signs recorded yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {signs.map((sign) => {
            const share = Math.round((sign.count / maxCount) * 100);
            return (
              <li key={sign.label}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] text-foreground/80">{sign.label}</span>
                  <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-white/30">
                    {sign.count}×
                  </span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-primary/60 transition-[width] duration-500"
                    style={{ width: `${share}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
