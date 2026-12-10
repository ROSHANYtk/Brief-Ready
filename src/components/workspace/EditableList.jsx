import { useState } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function EditableList({ items = [], onChange, placeholder = "Add item", tone = "primary" }) {
  const [draft, setDraft] = useState("");

  function add() {
    const value = draft.trim();
    if (!value) return;
    onChange([...items, value]);
    setDraft("");
  }

  return (
    <div className="space-y-1">
      {items.map((item, index) => (
        <div key={index} className="group flex items-start gap-2 rounded-lg px-1 py-0.5 hover:bg-white/[0.03]">
          <span
            className={cn(
              "mt-[9px] h-1 w-1 shrink-0 rounded-full",
              tone === "danger" ? "bg-danger/70" : "bg-primary/70",
            )}
          />
          <input
            value={item}
            onChange={(e) => onChange(items.map((v, i) => (i === index ? e.target.value : v)))}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] leading-[1.7] text-foreground/85 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
            className="mt-1 shrink-0 text-white/30 transition-all hover:text-danger focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
            aria-label="Remove item"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}

      <div className="flex items-center gap-2 px-1 pt-1">
        <Plus className="h-3 w-3 shrink-0 text-white/20" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-[11.5px] text-muted-foreground placeholder:text-white/20 focus:outline-none"
        />
      </div>
    </div>
  );
}