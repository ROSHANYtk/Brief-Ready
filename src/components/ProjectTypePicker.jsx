import { PROJECT_TYPES } from "@/lib/projectTypes";
import { cn } from "@/lib/utils";

export default function ProjectTypePicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {PROJECT_TYPES.map((type) => {
        const active = type.value === value;
        return (
          <button
            key={type.value}
            type="button"
            onClick={() => onChange(type.value)}
            title={type.hint}
            className={cn(
              "rounded-full border px-3.5 py-2 text-[12.5px] font-medium transition-all duration-200",
              active
                ? "border-current/60 bg-current/15 shadow-[0_0_24px_-8px_currentColor]"
                : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/25 hover:text-foreground",
            )}
            style={active ? { color: type.accentColor } : undefined}
          >
            {type.label}
          </button>
        );
      })}
    </div>
  );
}