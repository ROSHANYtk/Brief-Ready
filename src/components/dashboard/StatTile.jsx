export default function StatTile({ label, value, hint, color, index = 0 }) {
  return (
    <div className="glass rounded-2xl p-5 animate-fade-up" style={{ animationDelay: `${index * 100}ms` }}>
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <p
        className="mt-2 font-heading text-[32px] font-semibold leading-none tabular-nums tracking-[-0.02em]"
        style={color ? { color } : undefined}
      >
        {value}
      </p>
      {hint && (
        <p className="mt-1.5 text-[11.5px] text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
