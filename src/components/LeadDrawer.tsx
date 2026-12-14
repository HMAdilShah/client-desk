"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { formatDateOnly, formatStamp, suggestedFollowUp } from "@/lib/dates";
import { ALL_STATUSES, CATEGORY_LABEL, OUTCOMES, PIPELINE, PLATFORM_LABEL, PRIORITY_LABEL, STATUS_LABEL } from "@/lib/labels";
import type { LeadJSON } from "@/lib/types";
import { CopyButton, PriorityPill, StatusPill } from "./ui";

type Person = { id: string; name: string; role: string };

type FormState = {
  clientName: string;
  company: string;
  location: string;
  platform: string;
  category: string;
  priority: string;
  status: string;
  budget: string;
  need: string;
  email: string;
  phone: string;
  whatsapp: string;
  linkedin: string;
  website: string;
  otherSocials: string;
  message: string;
  notes: string;
  postUrl: string;
  assigneeId: string;
  contactedOn: string;
  nextFollowUp: string;
  dateAdded: string;
};

function toForm(lead: LeadJSON): FormState {
  return {
    clientName: lead.clientName,
    company: lead.company,
    location: lead.location,
    platform: lead.platform,
    category: lead.category,
    priority: lead.priority,
    status: lead.status,
    budget: lead.budget,
    need: lead.need,
    email: lead.email,
    phone: lead.phone,
    whatsapp: lead.whatsapp,
    linkedin: lead.linkedin,
    website: lead.website,
    otherSocials: lead.otherSocials,
    message: lead.message,
    notes: lead.notes,
    postUrl: lead.postUrl || "",
    assigneeId: lead.assignee?.id || "",
    contactedOn: lead.contactedOn || "",
    nextFollowUp: lead.nextFollowUp || "",
    dateAdded: lead.dateAddedOn,
  };
}

function payload(form: FormState) {
  return {
    ...form,
    postUrl: form.postUrl.trim() || null,
    assigneeId: form.assigneeId || null,
    contactedOn: form.contactedOn || null,
    nextFollowUp: form.nextFollowUp || null,
    dateAdded: form.dateAdded,
  };
}

const KIND: Record<string, string> = {
  import: "Import",
  outreach: "Outreach",
  note: "Note",
  status: "Status",
  update: "Update",
};

export function LeadDrawer({
  lead,
  people,
  canDelete,
  onClose,
  onUpdated,
  onDeleted,
}: {
  lead: LeadJSON;
  people: Person[];
  canDelete: boolean;
  onClose: () => void;
  onUpdated: (lead: LeadJSON) => void;
  onDeleted: (id: string) => void;
}) {
  const [form, setForm] = useState(() => toForm(lead));
  const [note, setNote] = useState("");
  const [followDate, setFollowDate] = useState(suggestedFollowUp());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setForm(toForm(lead));
    setError("");
    setConfirmDelete(false);
  }, [lead.id, lead.updatedAt, lead]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(partial?: Partial<FormState>) {
    const next = { ...form, ...partial };
    setForm(next);
    setBusy("save");
    setError("");
    try {
      const result = await api<{ lead: LeadJSON }>(`/api/leads/${lead.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload(next)),
      });
      onUpdated(result.lead);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy("");
    }
  }

  async function log(kind: "outreach" | "note") {
    if (!note.trim()) return;
    setBusy(kind);
    setError("");
    try {
      const result = await api<{ lead: LeadJSON }>(`/api/leads/${lead.id}/activity`, {
        method: "POST",
        body: JSON.stringify({ kind, body: note.trim(), nextFollowUp: kind === "outreach" ? followDate : undefined }),
      });
      setNote("");
      setFollowDate(suggestedFollowUp());
      onUpdated(result.lead);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log that");
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    setBusy("delete");
    try {
      await api(`/api/leads/${lead.id}`, { method: "DELETE" });
      onDeleted(lead.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
      setBusy("");
    }
  }

  const company = lead.company && lead.company !== lead.clientName ? lead.company : "";

  return (
    <div className="fixed inset-0 z-40 flex justify-end" data-testid="lead-drawer">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close lead" onClick={onClose} />
      <aside className="relative flex h-full w-full flex-col overflow-y-auto bg-card shadow-card sm:max-w-[540px]">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-card/95 px-5 py-4 backdrop-blur">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <PriorityPill priority={lead.priority} />
              <StatusPill status={lead.status} />
              {!lead.hasDirectContact ? (
                <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold">No direct contact yet</span>
              ) : null}
            </div>
            <h2 className="mt-2 font-display text-3xl leading-tight">{lead.clientName}</h2>
            <p className="mt-1 text-sm text-mute">{[company, lead.location, lead.platform].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="space-y-6 px-5 py-5">
          <section className="rounded-2xl border border-pine/30 bg-pine-soft/60 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-pine-dark">Direct contact</h3>
            <div className="mt-2 divide-y divide-pine/15">
              <ContactLine label="Email" value={lead.email} href={lead.email ? `mailto:${lead.email.split(",")[0].trim()}` : undefined} />
              <ContactLine label="Phone" value={lead.phone} href={lead.phone ? `tel:${lead.phone.split(",")[0].trim()}` : undefined} />
              <ContactLine label="WhatsApp" value={lead.whatsapp} href={whatsAppLink(lead.whatsapp)} />
              <ContactLine label="LinkedIn" value={lead.linkedin} href={lead.linkedin || undefined} />
              <ContactLine label="Website" value={lead.website} href={lead.website || undefined} />
              <ContactLine label="Other socials" value={lead.otherSocials} />
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h3 className="font-display text-2xl">Ready to send</h3>
              {lead.message ? <CopyButton value={lead.message} label="Copy message" /> : null}
            </div>
            <div className="whitespace-pre-wrap rounded-2xl border border-line bg-paper px-4 py-3 text-sm leading-6">
              {lead.message || "No outreach message yet."}
            </div>
          </section>

          {lead.postUrl ? (
            <a className="inline-flex text-sm font-medium text-pine" href={lead.postUrl} target="_blank" rel="noreferrer">
              Open the post
            </a>
          ) : null}

          <section>
            <h3 className="font-display text-2xl">Status</h3>
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {PIPELINE.map((key) => {
                const label = STATUS_LABEL[key];
                const on = form.status === label;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${on ? "bg-pine text-white" : "bg-paper text-ink"}`}
                    onClick={() => save({ status: label })}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {OUTCOMES.map((key) => {
                const label = STATUS_LABEL[key];
                const on = form.status === label;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${on ? "bg-ink text-paper" : "bg-paper text-mute"}`}
                    onClick={() => save({ status: label })}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" value={form.clientName} onChange={(value) => set("clientName", value)} />
            <Field label="Company" value={form.company} onChange={(value) => set("company", value)} />
            <Field label="City / country" value={form.location} onChange={(value) => set("location", value)} />
            <Field label="Budget" value={form.budget} onChange={(value) => set("budget", value)} />
            <Select label="Platform" value={form.platform} options={Object.values(PLATFORM_LABEL)} onChange={(value) => set("platform", value)} />
            <Select label="Category" value={form.category} options={Object.values(CATEGORY_LABEL)} onChange={(value) => set("category", value)} />
            <Select label="Priority" value={form.priority} options={Object.values(PRIORITY_LABEL)} onChange={(value) => set("priority", value)} />
            <Select label="Status" value={form.status} options={ALL_STATUSES.map((key) => STATUS_LABEL[key])} onChange={(value) => set("status", value)} />
            <Select
              label="Assigned to"
              value={form.assigneeId}
              options={[{ value: "", label: "Unassigned" }, ...people.map((person) => ({ value: person.id, label: person.name }))]}
              onChange={(value) => set("assigneeId", value)}
            />
            <Field label="Date added" type="date" value={form.dateAdded} onChange={(value) => set("dateAdded", value)} />
            <Field label="Contacted on" type="date" value={form.contactedOn} onChange={(value) => set("contactedOn", value)} />
            <Field label="Next follow-up" type="date" value={form.nextFollowUp} onChange={(value) => set("nextFollowUp", value)} />
            <div className="sm:col-span-2">
              <Field label="Post URL" value={form.postUrl} onChange={(value) => set("postUrl", value)} />
            </div>
            <div className="sm:col-span-2">
              <Area label="What they need" value={form.need} onChange={(value) => set("need", value)} rows={3} />
            </div>
            <div className="sm:col-span-2">
              <Area label="Outreach message" value={form.message} onChange={(value) => set("message", value)} rows={5} />
            </div>
            <Field label="Email" value={form.email} onChange={(value) => set("email", value)} />
            <Field label="Phone" value={form.phone} onChange={(value) => set("phone", value)} />
            <Field label="WhatsApp" value={form.whatsapp} onChange={(value) => set("whatsapp", value)} />
            <Field label="LinkedIn" value={form.linkedin} onChange={(value) => set("linkedin", value)} />
            <Field label="Website" value={form.website} onChange={(value) => set("website", value)} />
            <Field label="Other socials" value={form.otherSocials} onChange={(value) => set("otherSocials", value)} />
            <div className="sm:col-span-2">
              <Area label="Notes" value={form.notes} onChange={(value) => set("notes", value)} rows={4} />
            </div>
          </section>

          {error ? <p className="text-sm text-clay">{error}</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-primary" disabled={busy === "save"} onClick={() => save()}>
              {busy === "save" ? "Saving…" : "Save changes"}
            </button>
            {canDelete ? (
              confirmDelete ? (
                <>
                  <button type="button" className="btn btn-danger" disabled={busy === "delete"} onClick={remove}>
                    Delete this lead
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>
                  Delete
                </button>
              )
            ) : null}
          </div>

          <section>
            <h3 className="font-display text-2xl">Log an update</h3>
            <p className="mt-1 text-sm text-mute">
              Outreach sets the next follow-up to {formatDateOnly(followDate)}. Change the date if three days is wrong.
            </p>
            <textarea
              className="field mt-3 min-h-24"
              placeholder="Sent WhatsApp, no reply yet"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <label className="mt-3 block max-w-xs">
              <span className="label">Suggested follow-up</span>
              <input className="field" type="date" value={followDate} onChange={(event) => setFollowDate(event.target.value)} />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" disabled={!note.trim() || busy === "outreach"} onClick={() => log("outreach")}>
                Log outreach
              </button>
              <button type="button" className="btn btn-ghost" disabled={!note.trim() || busy === "note"} onClick={() => log("note")}>
                Add note
              </button>
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl">Activity</h3>
            <p className="text-sm text-mute">Pakistan time</p>
            <ol className="mt-4 space-y-4 border-l border-line pl-4">
              {lead.activities.length === 0 ? <li className="text-sm text-mute">No activity yet.</li> : null}
              {lead.activities.map((activity) => (
                <li key={activity.id}>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mute">
                    {KIND[activity.kind] || activity.kind} · {activity.by || "Someone"} · {formatStamp(activity.createdAt)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{activity.body}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </aside>
    </div>
  );
}

function whatsAppLink(value: string): string | undefined {
  const first = value.split(",")[0]?.trim() || "";
  if (!first.startsWith("+")) return undefined;
  const digits = first.replace(/\D/g, "");
  if (digits.length < 8) return undefined;
  return `https://wa.me/${digits}`;
}

function ContactLine({ label, value, href }: { label: string; value: string; href?: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-pine-dark">{label}</div>
        {value ? (
          href ? (
            <a href={href} className="block truncate text-sm font-medium text-ink underline-offset-2 hover:underline" target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
              {value}
            </a>
          ) : (
            <p className="truncate text-sm font-medium">{value}</p>
          )
        ) : (
          <p className="text-sm text-mute">—</p>
        )}
      </div>
      {value ? <CopyButton value={value} /> : null}
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input className="field" type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Area({ label, value, onChange, rows }: { label: string; value: string; onChange: (value: string) => void; rows: number }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <textarea className="field" rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<string | { value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select className="field" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => {
          const item = typeof option === "string" ? { value: option, label: option } : option;
          return (
            <option key={item.value || "empty"} value={item.value}>
              {item.label}
            </option>
          );
        })}
      </select>
    </label>
  );
}
