import { EXPORT_FORMATS } from "@/lib/prefs";
import { cn } from "@/lib/utils";

export default function ExportFormatPicker({ value, onChange }) {
  return (
    <div className="space-y-2">
      {EXPORT_FORMATS.map((format) => {
        const active = format.id === value;
        return (
          <button
            key={format.id}
            type="button"
            onClick={() => onChange(format.id)}
            className={cn(
              "flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-200",
              active
                ? "border-primary/45 bg-primary/[0.055]"
                : "border-white/10 bg-white/[0.02] hover:border-white/25",
            )}
          >
            <span
              className={cn(
                "mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border-2 transition-colors",
                active ? "border-primary bg-primary" : "border-white/25 bg-transparent",
              )}
            />
            <div>
              <p className={cn("text-[13px] font-medium", active ? "text-foreground" : "text-foreground/80")}>
                {format.label}
              </p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{format.hint}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
