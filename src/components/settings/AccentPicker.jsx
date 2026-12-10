import { ACCENTS } from "@/lib/prefs";
import { cn } from "@/lib/utils";

export default function AccentPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-3">
      {ACCENTS.map((accent) => {
        const active = accent.id === value;
        const hslColor = `hsl(${accent.hue} 100% 52%)`;
        return (
          <button
            key={accent.id}
            type="button"
            onClick={() => onChange(accent.id)}
            title={accent.label}
            className={cn(
              "flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-[12.5px] transition-all duration-200",
              active
                ? "border-white/30 bg-white/[0.08] text-foreground shadow-[0_0_20px_-6px_var(--accent-swatch)]"
                : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground",
            )}
            style={{ "--accent-swatch": hslColor }}
          >
            <span
              className="h-3.5 w-3.5 rounded-full"
              style={{ backgroundColor: hslColor, boxShadow: active ? `0 0 10px ${hslColor}` : undefined }}
            />
            {accent.label}
          </button>
        );
      })}
    </div>
  );
}
