import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { requireAdmin } from "@/lib/roles";
import { toast } from "sonner";
import AppShell from "@/components/shell/AppShell";
import ClientCard from "@/components/clients/ClientCard";
import ClientEditor from "@/components/clients/ClientEditor";
import { emptyClient, listClients, removeClient, saveClient } from "@/lib/clients";

export const Route = createFileRoute("/_authed/clients")({
  head: () => ({
    meta: [
      { title: "Client profiles — BriefReady" },
      {
        name: "description",
        content: "The founders you work with: contact details, preferred channel and how they like to be briefed.",
      },
    ],
  }),
  beforeLoad: requireAdmin,
  component: ClientsPage,
});

function ClientsPage() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let alive = true;
    listClients()
      .then((rows) => alive && setClients(rows))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  async function handleSave(client) {
    try {
      const saved = await saveClient(client);
      setClients((current) =>
        client.id ? current.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...current],
      );
      setEditing(null);
      toast.success("Client saved");
    } catch {
      toast.error("Could not save the client");
    }
  }

  async function handleDelete(id) {
    try {
      await removeClient(id);
      setClients((current) => current.filter((item) => item.id !== id));
      if (editing?.id === id) setEditing(null);
      toast.success("Client removed");
    } catch {
      toast.error("Could not remove the client");
    }
  }

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return clients;
    return clients.filter((client) =>
      `${client.name} ${client.company} ${client.email} ${client.preferences}`.toLowerCase().includes(needle),
    );
  }, [clients, search]);

  return (
    <AppShell
      eyebrow="People"
      title="Client profiles"
      description="The founders you work with, their contact details and how they like to be briefed."
      actions={
        !editing && (
          <button
            type="button"
            onClick={() => setEditing(emptyClient())}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-shadow duration-200 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
          >
            <Plus className="h-3.5 w-3.5" />
            New client
          </button>
        )
      }
    >
      {editing && (
        <div className="mb-5">
          <ClientEditor
            key={editing.id ?? "new"}
            initial={editing}
            onSave={handleSave}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      {clients.length > 0 && (
        <label className="relative mb-4 flex items-center sm:w-72">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-white/25" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search clients"
            className="w-full rounded-full border border-white/10 bg-black/25 py-2 pl-9 pr-3 text-[12.5px] outline-none transition-colors placeholder:text-white/25 focus:border-primary/50"
          />
        </label>
      )}

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div key={key} className="glass h-[190px] animate-pulse rounded-2xl opacity-60" />
          ))}
        </div>
      ) : clients.length === 0 && !editing ? (
        <div className="rounded-3xl border border-dashed border-white/[0.14] bg-white/[0.02] px-6 py-16 text-center backdrop-blur-xl">
          <p className="font-heading text-lg font-medium">No clients saved</p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
            Add the founders you work with so their contact details and preferences are one click away.
          </p>
          <button
            type="button"
            onClick={() => setEditing(emptyClient())}
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[12.5px] transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            Add your first client
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((client) => (
            <ClientCard key={client.id} client={client} onEdit={(item) => setEditing(item)} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {!loading && clients.length > 0 && filtered.length === 0 && (
        <p className="glass rounded-2xl px-4 py-10 text-center text-[12.5px] text-muted-foreground">
          No client matches “{search}”.
        </p>
      )}
    </AppShell>
  );
}