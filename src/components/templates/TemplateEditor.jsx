import { useState } from "react";
import ProjectTypePicker from "@/components/ProjectTypePicker";
import EditableList from "@/components/workspace/EditableList";
import { emptyTemplate } from "@/lib/templates";
import { cn } from "@/lib/utils";

export default function TemplateEditor({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({ ...initial });
  const [saving, setSaving] = useState(false);

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleTypeChange(type) {
    // When type changes, offer preset prompts only if the prompts list is currently empty.
    const next = { ...form, project_type: type };
    if (!form.prompts?.length) {
      next.prompts = emptyTemplate(type).prompts;
    }
    setForm(next);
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
    "w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-[13px] text-foreground placeholder:text-white/20 outline-none transition-colors focus:border-primary/50";

  return (
    <form onSubmit={handleSubmit} className="glass rounded-3xl p-5 sm:p-6">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">
        {initial.id ? "Edit template" : "New template"}
      </p>

      <div className="mt-4 space-y-3">
        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Template name *
          </label>
          <input
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Discovery call — SaaS"
            required
            className={fieldClass}
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Project type
          </label>
          <div className="pt-1">
            <ProjectTypePicker value={form.project_type} onChange={handleTypeChange} />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Note
          </label>
          <textarea
            value={form.note}
            onChange={(e) => set("note", e.target.value)}
            placeholder="When and how to use this template…"
            rows={2}
            className={cn(fieldClass, "resize-none")}
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Intake questions
          </label>
          <div className="glass-soft rounded-2xl p-3">
            <EditableList
              items={form.prompts ?? []}
              onChange={(v) => set("prompts", v)}
              placeholder="Add a question"
            />
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button
          type="submit"
          disabled={saving || !form.name.trim()}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-all disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save template"}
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
