import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { requireAdmin } from "@/lib/roles";
import { toast } from "sonner";
import AppShell from "@/components/shell/AppShell";
import TemplateCard from "@/components/templates/TemplateCard";
import TemplateEditor from "@/components/templates/TemplateEditor";
import { emptyTemplate, listTemplates, removeTemplate, saveTemplate } from "@/lib/templates";

export const Route = createFileRoute("/_authed/templates")({
  head: () => ({
    meta: [
      { title: "Client templates — BriefReady" },
      {
        name: "description",
        content: "Reusable intake structures per project type, ready to send before the kickoff call.",
      },
    ],
  }),
  beforeLoad: requireAdmin,
  component: TemplatesPage,
});

function TemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let alive = true;
    listTemplates()
      .then((rows) => alive && setTemplates(rows))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  async function handleSave(template) {
    try {
      const saved = await saveTemplate(template);
      setTemplates((current) =>
        template.id ? current.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...current],
      );
      setEditing(null);
      toast.success("Template saved");
    } catch {
      toast.error("Could not save the template");
    }
  }

  async function handleDelete(id) {
    try {
      await removeTemplate(id);
      setTemplates((current) => current.filter((item) => item.id !== id));
      if (editing?.id === id) setEditing(null);
      toast.success("Template removed");
    } catch {
      toast.error("Could not remove the template");
    }
  }

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return templates;
    return templates.filter((t) =>
      `${t.name} ${t.project_type} ${t.note} ${(t.prompts ?? []).join(" ")}`.toLowerCase().includes(needle),
    );
  }, [templates, search]);

  return (
    <AppShell
      eyebrow="Intake"
      title="Client templates"
      description="Reusable intake structures per project type. Send the prompts before the kickoff call so the client arrives with answers."
      actions={
        !editing && (
          <button
            type="button"
            onClick={() => setEditing(emptyTemplate())}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-shadow duration-200 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
          >
            <Plus className="h-3.5 w-3.5" />
            New template
          </button>
        )
      }
    >
      {editing && (
        <div className="mb-5">
          <TemplateEditor
            key={editing.id ?? "new"}
            initial={editing}
            onSave={handleSave}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      {templates.length > 0 && (
        <label className="relative mb-4 flex items-center sm:w-72">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-white/25" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search templates"
            className="w-full rounded-full border border-white/10 bg-black/25 py-2 pl-9 pr-3 text-[12.5px] outline-none transition-colors placeholder:text-white/25 focus:border-primary/50"
          />
        </label>
      )}

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div key={key} className="glass h-[220px] animate-pulse rounded-2xl opacity-60" />
          ))}
        </div>
      ) : templates.length === 0 && !editing ? (
        <div className="rounded-3xl border border-dashed border-white/[0.14] bg-white/[0.02] px-6 py-16 text-center backdrop-blur-xl">
          <p className="font-heading text-lg font-medium">No templates yet</p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
            Create a template for each project type you work on. The intake questions get sent to the client before the
            kickoff call.
          </p>
          <button
            type="button"
            onClick={() => setEditing(emptyTemplate())}
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[12.5px] transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            Create your first template
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              onEdit={(item) => setEditing(item)}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {!loading && templates.length > 0 && filtered.length === 0 && (
        <p className="glass rounded-2xl px-4 py-10 text-center text-[12.5px] text-muted-foreground">
          No template matches &ldquo;{search}&rdquo;.
        </p>
      )}
    </AppShell>
  );
}
