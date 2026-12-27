"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client-api";
import { followUpLabel } from "@/lib/dates";
import { emptyFilters, filterLeads, type LeadFilters } from "@/lib/filter-leads";
import { ALL_STATUSES, PLATFORM_LABEL, PRIORITY_LABEL, STATUS_LABEL } from "@/lib/labels";
import type { LeadJSON } from "@/lib/types";
import { useCurrentUser } from "./Shell";
import { LeadDrawer } from "./LeadDrawer";
import { DueChip, PriorityPill, Skeleton, StatusPill, Toast } from "./ui";

type Person = { id: string; name: string; role: string; email: string };

export function LeadsView() {
  const user = useCurrentUser();
  const params = useSearchParams();
  const [leads, setLeads] = useState<LeadJSON[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [view, setView] = useState<"table" | "board">("table");
  const [selectedId, setSelectedId] = useState<string | null>(params.get("lead"));
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState<LeadFilters>({
    ...emptyFilters,
    status: params.get("status") || (user.duty === "OUTREACH" && !params.get("lead") && !params.get("due") ? "To contact" : ""),
    due: params.get("due") || "",
    added: params.get("added") || "",
    contact: params.get("contact") || "",
    assigned: params.get("assigned") ?? (user.duty === "OUTREACH" ? "me" : ""),
  });

  useEffect(() => {
    Promise.all([api<{ leads: LeadJSON[] }>("/api/leads"), api<{ users: Person[] }>("/api/users")])
      .then(([leadData, userData]) => {
        setLeads(leadData.leads);
        setPeople(userData.users);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load leads"));
  }, []);

  const visible = useMemo(
    () => (leads ? filterLeads(leads, filters, user.id) : []),
    [leads, filters, user.id],
  );
  const selected = leads?.find((lead) => lead.id === selectedId) || null;

  function replace(lead: LeadJSON) {
    setLeads((current) => (current ? current.map((item) => (item.id === lead.id ? lead : item)) : current));
  }

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 1800);
  }

  if (error) return <p className="text-sm text-clay">{error}</p>;
  if (!leads) return <Skeleton className="h-80" />;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-tight">Leads</h1>
          <p className="mt-1 text-sm text-mute">
            {user.duty === "OUTREACH" ? "Your daily outreach TODO: email leads and WhatsApp/phone leads still needing contact. " : ""}
            {visible.length === leads.length ? `${leads.length} leads` : `${visible.length} of ${leads.length}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-full border border-line bg-card p-1">
            <button type="button" className={`rounded-full px-3 py-1.5 text-sm ${view === "table" ? "bg-ink text-paper" : "text-mute"}`} onClick={() => setView("table")}>
              Table
            </button>
            <button type="button" className={`rounded-full px-3 py-1.5 text-sm ${view === "board" ? "bg-ink text-paper" : "text-mute"}`} onClick={() => setView("board")}>
              Board
            </button>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            Add lead
          </button>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">
        <input
          className="field col-span-2"
          placeholder="Search name, contact, notes"
          value={filters.q}
          onChange={(event) => setFilters({ ...filters, q: event.target.value })}
        />
        <Filter label="Status" value={filters.status} onChange={(status) => setFilters({ ...filters, status })} options={[["", "Any status"], ...ALL_STATUSES.map((key) => [STATUS_LABEL[key], STATUS_LABEL[key]] as [string, string])]} />
        <Filter label="Priority" value={filters.priority} onChange={(priority) => setFilters({ ...filters, priority })} options={[["", "Any priority"], ...Object.values(PRIORITY_LABEL).map((item) => [item, item] as [string, string])]} />
        <Filter label="Platform" value={filters.platform} onChange={(platform) => setFilters({ ...filters, platform })} options={[["", "Any platform"], ...Object.values(PLATFORM_LABEL).map((item) => [item, item] as [string, string])]} />
        <Filter
          label="Assigned"
          value={filters.assigned}
          onChange={(assigned) => setFilters({ ...filters, assigned })}
          options={[["" , "Anyone"], ["me", "Me"], ["none", "Unassigned"], ...people.map((person) => [person.id, person.name] as [string, string])]}
        />
        <Filter label="Contact" value={filters.contact} onChange={(contact) => setFilters({ ...filters, contact })} options={[["", "Any contact"], ["direct", "Has direct contact"], ["email", "Has email"], ["phone", "WhatsApp / phone"], ["missing", "No direct contact yet"]]} />
        <Filter label="Due" value={filters.due} onChange={(due) => setFilters({ ...filters, due })} options={[["", "Any follow-up"], ["overdue", "Overdue"], ["today", "Due today"], ["upcoming", "Next 7 days"], ["none", "No date"]]} />
        <Filter label="Sort" value={filters.sort} onChange={(sort) => setFilters({ ...filters, sort })} options={[["followUp", "Follow-up"], ["added", "Date added"], ["priority", "Priority"], ["name", "Name"], ["activity", "Last activity"]]} />
      </div>

      {view === "table" ? (
        <>
          <div className="card hidden overflow-x-auto md:block" data-testid="leads-table">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-mute">
                <tr>
                  <th className="px-4 py-3 font-semibold">Lead</th>
                  <th className="px-3 py-3 font-semibold">Priority</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Contact</th>
                  <th className="px-3 py-3 font-semibold">Follow-up</th>
                  <th className="px-3 py-3 font-semibold">Assigned</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((lead) => (
                  <tr key={lead.id} data-testid="lead-row" className="cursor-pointer border-b border-line/80 last:border-0 hover:bg-paper" onClick={() => setSelectedId(lead.id)}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{lead.clientName}</p>
                      <p className="text-xs text-mute">{[lead.location, lead.platform, lead.category].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="px-3 py-3"><PriorityPill priority={lead.priority} /></td>
                    <td className="px-3 py-3"><StatusPill status={lead.status} /></td>
                    <td className="px-3 py-3">{lead.hasDirectContact ? <span className="text-pine">Direct</span> : <span className="text-gold">No direct contact yet</span>}</td>
                    <td className="px-3 py-3"><DueChip {...followUpLabel(lead.nextFollowUp)} /></td>
                    <td className="px-3 py-3 text-mute">{lead.assignee?.name || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 ? <p className="px-4 py-8 text-sm text-mute">No leads match these filters.</p> : null}
          </div>
          <div className="space-y-3 md:hidden" data-testid="leads-cards">
            {visible.map((lead) => {
              const due = followUpLabel(lead.nextFollowUp);
              return (
                <button key={lead.id} type="button" data-testid="lead-row" className="card block w-full p-4 text-left" onClick={() => setSelectedId(lead.id)}>
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityPill priority={lead.priority} />
                    <StatusPill status={lead.status} />
                    <DueChip tone={due.tone} text={due.text} />
                  </div>
                  <p className="mt-2 font-medium">{lead.clientName}</p>
                  <p className="text-sm text-mute">{[lead.location, lead.platform].filter(Boolean).join(" · ") || "No location"}</p>
                  {!lead.hasDirectContact ? <p className="mt-2 text-xs font-semibold text-gold">No direct contact yet</p> : <p className="mt-2 text-xs font-semibold text-pine">Has direct contact</p>}
                </button>
              );
            })}
            {visible.length === 0 ? <p className="text-sm text-mute">No leads match these filters.</p> : null}
          </div>
        </>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4" data-testid="kanban">
          {ALL_STATUSES.map((key) => {
            const label = STATUS_LABEL[key];
            const column = visible.filter((lead) => lead.status === label);
            return (
              <section key={key} className="w-[270px] shrink-0">
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold">{label}</h2>
                  <span className="text-xs text-mute">{column.length}</span>
                </div>
                <div className="space-y-2">
                  {column.length === 0 ? <p className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-xs text-mute">None</p> : null}
                  {column.map((lead) => (
                    <button key={lead.id} type="button" className="card block w-full p-3 text-left" onClick={() => setSelectedId(lead.id)}>
                      <div className="flex items-center justify-between gap-2">
                        <PriorityPill priority={lead.priority} />
                        <DueChip {...followUpLabel(lead.nextFollowUp)} />
                      </div>
                      <p className="mt-2 font-medium leading-snug">{lead.clientName}</p>
                      <p className="mt-1 text-xs text-mute">{lead.location || lead.platform}</p>
                      {!lead.hasDirectContact ? <p className="mt-2 text-[11px] font-semibold text-gold">No direct contact yet</p> : null}
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {selected ? (
        <LeadDrawer
          lead={selected}
          people={people}
          canDelete={user.role === "ADMIN"}
          onClose={() => setSelectedId(null)}
          onUpdated={(lead) => {
            replace(lead);
            notify("Lead updated");
          }}
          onDeleted={(id) => {
            setLeads((current) => current?.filter((lead) => lead.id !== id) || null);
            setSelectedId(null);
            notify("Lead deleted");
          }}
        />
      ) : null}
      {creating ? (
        <NewLead
          onClose={() => setCreating(false)}
          onCreated={(lead) => {
            setLeads((current) => (current ? [lead, ...current] : [lead]));
            setCreating(false);
            setSelectedId(lead.id);
          }}
        />
      ) : null}
      <Toast message={toast} />
    </div>
  );
}

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select className="field" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue || label} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function NewLead({ onClose, onCreated }: { onClose: () => void; onCreated: (lead: LeadJSON) => void }) {
  const [form, setForm] = useState({
    clientName: "",
    company: "",
    location: "",
    platform: "Other",
    category: "Mobile app",
    priority: "Med",
    postUrl: "",
    email: "",
    phone: "",
    whatsapp: "",
    need: "",
    message: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api<{ lead: LeadJSON }>("/api/leads", {
        method: "POST",
        body: JSON.stringify({ ...form, postUrl: form.postUrl.trim() || null }),
      });
      onCreated(result.lead);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the lead");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close" onClick={onClose} />
      <form onSubmit={submit} className="relative max-h-[92dvh] w-full overflow-auto rounded-t-3xl bg-card p-5 shadow-card sm:max-w-lg sm:rounded-3xl">
        <h2 className="font-display text-3xl">New lead</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="label">Name</span>
            <input className="field" required value={form.clientName} onChange={(event) => setForm({ ...form, clientName: event.target.value })} />
          </label>
          <label className="block">
            <span className="label">Company</span>
            <input className="field" value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} />
          </label>
          <label className="block">
            <span className="label">City / country</span>
            <input className="field" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} />
          </label>
          <label className="block">
            <span className="label">Platform</span>
            <select className="field" value={form.platform} onChange={(event) => setForm({ ...form, platform: event.target.value })}>
              {Object.values(PLATFORM_LABEL).map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">Category</span>
            <select className="field" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
              {["Mobile app", "Web", "Dashboard", "Design", "Social media"].map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="label">Post URL</span>
            <input className="field" value={form.postUrl} onChange={(event) => setForm({ ...form, postUrl: event.target.value })} placeholder="https://" />
          </label>
          <label className="block">
            <span className="label">Email</span>
            <input className="field" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </label>
          <label className="block">
            <span className="label">Phone</span>
            <input className="field" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </label>
          <label className="block sm:col-span-2">
            <span className="label">WhatsApp</span>
            <input className="field" value={form.whatsapp} onChange={(event) => setForm({ ...form, whatsapp: event.target.value })} />
          </label>
          <label className="block sm:col-span-2">
            <span className="label">What they need</span>
            <textarea className="field" rows={3} value={form.need} onChange={(event) => setForm({ ...form, need: event.target.value })} />
          </label>
          <label className="block sm:col-span-2">
            <span className="label">Outreach message</span>
            <textarea className="field" rows={4} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} />
          </label>
        </div>
        {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
        <div className="mt-4 flex gap-2">
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Adding…" : "Add lead"}</button>
          <button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
