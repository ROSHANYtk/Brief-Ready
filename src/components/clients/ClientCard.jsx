import { useState } from "react";
import { Mail, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

function initials(name) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

export default function ClientCard({ client, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <article className="glass glass-hover group flex flex-col rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.05] font-heading text-[13px] font-semibold text-foreground/80">
          {initials(client.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-[14.5px] font-medium">{client.name || "Unnamed founder"}</p>
          <p className="truncate text-[11.5px] text-muted-foreground">{client.company || "No company yet"}</p>
        </div>
        <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-white/35">
          {client.preferred_contact}
        </span>
      </div>

      {client.email && (
        <a
          href={`mailto:${client.email}`}
          className="mt-3 inline-flex items-center gap-1.5 truncate text-[12px] text-muted-foreground transition-colors hover:text-primary"
        >
          <Mail className="h-3 w-3 shrink-0" />
          <span className="truncate">{client.email}</span>
        </a>
      )}

      {client.preferences && (
        <p className="mt-3 line-clamp-3 rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2 text-[11.5px] leading-relaxed text-foreground/70">
          {client.preferences}
        </p>
      )}

      <div className="mt-4 flex items-center gap-1.5 border-t border-white/[0.06] pt-3">
        <button
          type="button"
          onClick={() => onEdit(client)}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
        >
          <Pencil className="h-3 w-3" /> Edit
        </button>
        <button
          type="button"
          onClick={() => (confirming ? onDelete(client.id) : setConfirming(true))}
          onMouseLeave={() => setConfirming(false)}
          className={cn(
            "ml-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] transition-colors",
            confirming
              ? "border-danger/40 bg-danger/10 text-danger"
              : "border-white/10 text-muted-foreground hover:border-danger/40 hover:text-danger",
          )}
        >
          <Trash2 className="h-3 w-3" /> {confirming ? "Confirm" : "Delete"}
        </button>
      </div>
    </article>
  );
}