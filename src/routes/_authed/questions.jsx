import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { toast } from "sonner";
import AppShell from "@/components/shell/AppShell";
import ProjectTypePicker from "@/components/ProjectTypePicker";
import QuestionCard from "@/components/questions/QuestionCard";
import { QUESTION_CATEGORIES, QUESTION_LIBRARY } from "@/lib/questionLibrary";
import { projectTypeLabel } from "@/lib/projectTypes";

export const Route = createFileRoute("/_authed/questions")({
  head: () => ({
    meta: [
      { title: "Clarification library — BriefReady" },
      {
        name: "description",
        content: "The questions worth asking before a project starts, grouped by project type and by what they protect.",
      },
    ],
  }),
  component: QuestionsPage,
});

function QuestionsPage() {
  const [type, setType] = useState("website");
  const [search, setSearch] = useState("");

  const all = QUESTION_LIBRARY[type] ?? [];

  const groups = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const matches = needle
      ? all.filter((item) => `${item.text} ${item.why}`.toLowerCase().includes(needle))
      : all;
    return Object.entries(QUESTION_CATEGORIES)
      .map(([id, label]) => ({ id, label, items: matches.filter((item) => item.category === id) }))
      .filter((group) => group.items.length);
  }, [all, search]);

  const shown = groups.reduce((total, group) => total + group.items.length, 0);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(all.map((item, index) => `${index + 1}. ${item.text}`).join("\n"));
      toast.success(`${all.length} questions copied`);
    } catch {
      toast.error("Could not copy to the clipboard");
    }
  }

  return (
    <AppShell
      eyebrow="Ask better"
      title="Clarification library"
      description="Every vague requirement is a question you have not asked yet. Pick a project type and take what fits."
      actions={
        <button
          type="button"
          onClick={copyAll}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[12.5px] transition-colors hover:border-primary/40 hover:text-primary"
        >
          Copy all {projectTypeLabel(type)} questions
        </button>
      }
    >
      <div className="glass-soft flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <ProjectTypePicker value={type} onChange={setType} />
        <label className="relative flex items-center sm:w-64">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-white/25" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search questions"
            className="w-full rounded-full border border-white/10 bg-black/25 py-2 pl-9 pr-3 text-[12.5px] outline-none transition-colors placeholder:text-white/25 focus:border-primary/50"
          />
        </label>
      </div>

      <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-white/25">
        {shown} question{shown === 1 ? "" : "s"} · {projectTypeLabel(type)}
      </p>

      {groups.length === 0 ? (
        <p className="glass mt-3 rounded-2xl px-4 py-10 text-center text-[12.5px] text-muted-foreground">
          Nothing matches “{search}”. Try a shorter phrase.
        </p>
      ) : (
        <div className="mt-3 space-y-6">
          {groups.map((group) => (
            <section key={group.id}>
              <div className="flex items-baseline justify-between">
                <h2 className="font-heading text-[14px] font-medium">{group.label}</h2>
                <span className="font-mono text-[10px] text-white/25">{group.items.length}</span>
              </div>
              <div className="mt-2.5 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {group.items.map((item) => (
                  <QuestionCard key={item.text} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </AppShell>
  );
}