import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export default function EditableText({ value, onChange, className, placeholder, rows = 2 }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "w-full resize-none rounded-lg bg-transparent px-2 py-1.5 text-[13px] leading-[1.75] text-foreground/85 transition-colors placeholder:text-white/20 hover:bg-white/[0.03] focus:bg-white/[0.04] focus:outline-none focus:ring-1 focus:ring-primary/40",
        className,
      )}
    />
  );
}