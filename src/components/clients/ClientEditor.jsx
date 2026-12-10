import { useState } from "react";
import { CONTACT_METHODS } from "@/lib/clients";
import { cn } from "@/lib/utils";

export default function ClientEditor({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({ ...initial });
  const [saving, setSaving] = useState(false);

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  }

  const fieldClass =
    "w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-[13px] text-foreground placeholder:text-white/20 outline-none transition-colors focus:border-primary/50 focus:ring-0";

  return (
    <form onSubmit={handleSubmit} className="glass rounded-3xl p-5 sm:p-6">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">
        {initial.id ? "Edit client" : "New client"}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Name *
          </label>
          <input
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Jane Smith"
            required
            className={fieldClass}
          />
        </div>
        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Company
          </label>
          <input
            value={form.company}
            onChange={(e) => set("company", e.target.value)}
            placeholder="Acme Co."
            className={fieldClass}
          />
        </div>
        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Email
          </label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="jane@acme.co"
            className={fieldClass}
          />
        </div>
        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Preferred contact
          </label>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {CONTACT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => set("preferred_contact", method)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[12px] transition-colors",
                  form.preferred_contact === method
                    ? "border-primary/50 bg-primary/15 text-primary"
                    : "border-white/10 text-muted-foreground hover:border-white/25 hover:text-foreground",
                )}
              >
                {method}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3">
        <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Preferences &amp; notes
        </label>
        <textarea
          value={form.preferences}
          onChange={(e) => set("preferences", e.target.value)}
          placeholder="How they like to work, timezone, things to avoid…"
          rows={3}
          className={cn(fieldClass, "resize-none")}
        />
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="submit"
          disabled={saving || !form.name.trim()}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-all disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save client"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-white/10 px-4 py-2.5 text-[13px] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
