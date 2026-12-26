"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client-api";
import { followUpLabel, formatStamp } from "@/lib/dates";
import type {
  DayMetricsJSON,
  FounderDashboardJSON,
  FounderTodoJSON,
  OutreachLeadJSON,
  TeamPersonJSON,
  TodoCategoryKey,
  TodoPriorityKey,
  TodoStatusKey,
} from "@/lib/types";
import { DueChip, PriorityPill, Skeleton, Toast } from "./ui";

const CATEGORIES: { key: TodoCategoryKey | ""; label: string }[] = [
  { key: "", label: "All categories" },
  { key: "TRADING", label: "Trading (Exness)" },
  { key: "OUTREACH", label: "Client Outreach" },
  { key: "TEAM", label: "Team & Reports" },
  { key: "AGENCY", label: "ZephyrSols & Agency" },
  { key: "GENERAL", label: "General" },
];

const PRIORITIES: { key: TodoPriorityKey | ""; label: string }[] = [
  { key: "", label: "All priorities" },
  { key: "HIGH", label: "High" },
  { key: "MEDIUM", label: "Medium" },
  { key: "LOW", label: "Low" },
];

const STATUSES: { key: TodoStatusKey | ""; label: string }[] = [
  { key: "", label: "All statuses" },
  { key: "PENDING", label: "Pending" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "DONE", label: "Done" },
];

const emptyForm = {
  title: "",
  detail: "",
  category: "GENERAL" as TodoCategoryKey,
  priority: "MEDIUM" as TodoPriorityKey,
  status: "PENDING" as TodoStatusKey,
  dueDate: "",
  linkedUserId: "",
};

export function FounderDashboard() {
  const [data, setData] = useState<FounderDashboardJSON | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    category: "" as TodoCategoryKey | "",
    priority: "" as TodoPriorityKey | "",
    status: "" as TodoStatusKey | "",
    dueDate: "",
    linkedUserId: "",
  });
  const [azamDay, setAzamDay] = useState<"previous" | "today" | "both">("both");

  async function load() {
    const next = await api<FounderDashboardJSON>("/api/founder");
    setData(next);
    setForm((current) => ({ ...current, dueDate: current.dueDate || next.today }));
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load"));
  }, []);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  }

  async function refresh(message?: string) {
    await load();
    if (message) notify(message);
  }

  const visibleTodos = useMemo(() => {
    if (!data) return [];
    return data.todos.filter((todo) => {
      if (filters.category && todo.category !== filters.category) return false;
      if (filters.priority && todo.priority !== filters.priority) return false;
      if (filters.status && todo.status !== filters.status) return false;
      if (filters.dueDate && todo.dueDate !== filters.dueDate) return false;
      if (filters.linkedUserId === "none" && todo.linkedUser) return false;
      if (filters.linkedUserId && filters.linkedUserId !== "none" && todo.linkedUser?.id !== filters.linkedUserId) return false;
      return true;
    });
  }, [data, filters]);

  async function saveTodo(event: React.FormEvent) {
    event.preventDefault();
    setBusy("save");
    try {
      const payload = {
        title: form.title,
        detail: form.detail,
        category: form.category,
        priority: form.priority,
        status: form.status,
        dueDate: form.dueDate || null,
        linkedUserId: form.linkedUserId || null,
      };
      if (editing) {
        await api(`/api/founder/todos/${editing}`, { method: "PATCH", body: JSON.stringify(payload) });
        notify("Task updated");
      } else {
        await api("/api/founder/todos", { method: "POST", body: JSON.stringify(payload) });
        notify("Task added");
      }
      setEditing(null);
      setForm({ ...emptyForm, dueDate: data?.today || "" });
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(null);
    }
  }

  function startEdit(todo: FounderTodoJSON) {
    setEditing(todo.id);
    setForm({
      title: todo.title,
      detail: todo.detail,
      category: todo.category,
      priority: todo.priority,
      status: todo.status,
      dueDate: todo.dueDate || "",
      linkedUserId: todo.linkedUser?.id || "",
    });
    document.getElementById("todo-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function patchTodo(id: string, patch: Record<string, unknown>, message: string) {
    setBusy(id);
    try {
      await api(`/api/founder/todos/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      await refresh(message);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update");
    } finally {
      setBusy(null);
    }
  }

  async function removeTodo(id: string) {
    setBusy(id);
    try {
      await api(`/api/founder/todos/${id}`, { method: "DELETE" });
      if (editing === id) {
        setEditing(null);
        setForm({ ...emptyForm, dueDate: data?.today || "" });
      }
      await refresh("Task deleted");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setBusy(null);
    }
  }

  async function loadRoutine() {
    setBusy("routine");
    try {
      const result = await api<{ added: number; skipped: number }>("/api/founder/routine", { method: "POST" });
      await refresh(result.added ? `Added ${result.added} routine task${result.added === 1 ? "" : "s"}` : "Today's routine is already on the list");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not load the routine");
    } finally {
      setBusy(null);
    }
  }

  async function markReviewed(subjectId: string, workDate: string) {
    setBusy(`review:${subjectId}:${workDate}`);
    try {
      const next = await api<FounderDashboardJSON>("/api/founder/reviews", {
        method: "POST",
        body: JSON.stringify({ subjectId, workDate }),
      });
      setData(next);
      notify("Report marked reviewed");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not mark reviewed");
    } finally {
      setBusy(null);
    }
  }

  async function addAction(person: TeamPersonJSON, title: string) {
    const text = title.trim();
    if (!text) return;
    setBusy(`action:${person.id}`);
    try {
      await api("/api/founder/todos", {
        method: "POST",
        body: JSON.stringify({
          title: text,
          category: "TEAM",
          priority: "HIGH",
          dueDate: data?.today,
          linkedUserId: person.id,
        }),
      });
      await refresh(`Action added for ${person.name}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add the action");
    } finally {
      setBusy(null);
    }
  }

  if (error) return <p className="text-sm text-clay">{error}</p>;
  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  const openCount = data.todos.filter((todo) => todo.status !== "DONE").length;
  const doneCount = data.todos.filter((todo) => todo.status === "DONE").length;

  return (
    <div data-testid="founder-dashboard" className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-mute">{data.dateLabel} · Pakistan time</p>
          <h1 className="font-display text-4xl tracking-tight">My Dashboard</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mute">
            {data.greeting}. Trading, client outreach, Azam&apos;s report, and team actions for today.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={loadRoutine} disabled={busy === "routine"}>
          {busy === "routine" ? "Loading…" : "Load Today's Routine"}
        </button>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Open tasks" value={openCount} hint={`${doneCount} done`} />
        <Stat label="Overdue follow-ups" value={data.outreach.overdue.length} hint="On the outreach strip" tone="clay" />
        <Stat label="Due today" value={data.outreach.dueToday.length} hint="Follow-ups for today" />
        <Stat label="High-priority leads" value={data.outreach.highPriority.length} hint="Newest with a direct contact" tone="pine" />
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <OutreachStrip data={data} />
        </div>
        <div className="xl:col-span-2">
          <TradingChecklist
            todos={data.tradingTodos}
            busy={busy}
            onToggle={(todo) =>
              patchTodo(todo.id, { status: todo.status === "DONE" ? "PENDING" : "DONE" }, todo.status === "DONE" ? "Reopened" : "Done")
            }
            onAdd={async (title) => {
              setBusy("trading-add");
              try {
                await api("/api/founder/todos", {
                  method: "POST",
                  body: JSON.stringify({ title, category: "TRADING", priority: "HIGH", dueDate: data.today }),
                });
                await refresh("Trading task added");
              } catch (err) {
                notify(err instanceof Error ? err.message : "Could not add");
              } finally {
                setBusy(null);
              }
            }}
          />
        </div>
      </section>

      <section id="todo-form" className="card mt-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">Founder todo</h2>
            <p className="text-sm text-mute">Create, edit, complete, and filter the day&apos;s work.</p>
          </div>
        </div>
        <form onSubmit={saveTodo} className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="md:col-span-2">
            <span className="label">Task</span>
            <input className="field" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required maxLength={240} />
          </label>
          <label className="md:col-span-2">
            <span className="label">Detail</span>
            <textarea className="field" rows={2} value={form.detail} onChange={(event) => setForm({ ...form, detail: event.target.value })} />
          </label>
          <label>
            <span className="label">Category</span>
            <select className="field" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as TodoCategoryKey })}>
              {CATEGORIES.filter((item) => item.key).map((item) => (
                <option key={item.key} value={item.key}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Priority</span>
            <select className="field" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as TodoPriorityKey })}>
              {PRIORITIES.filter((item) => item.key).map((item) => (
                <option key={item.key} value={item.key}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Status</span>
            <select className="field" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as TodoStatusKey })}>
              {STATUSES.filter((item) => item.key).map((item) => (
                <option key={item.key} value={item.key}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Due date</span>
            <input className="field" type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
          </label>
          <label className="md:col-span-2">
            <span className="label">Linked team member</span>
            <select className="field" value={form.linkedUserId} onChange={(event) => setForm({ ...form, linkedUserId: event.target.value })}>
              <option value="">None</option>
              {data.people.map((person) => (
                <option key={person.id} value={person.id}>{person.name}</option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <button className="btn btn-primary" disabled={busy === "save"}>{editing ? "Save changes" : "Add task"}</button>
            {editing ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setEditing(null);
                  setForm({ ...emptyForm, dueDate: data.today });
                }}
              >
                Cancel edit
              </button>
            ) : null}
          </div>
        </form>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select className="field" value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value as TodoCategoryKey | "" })}>
            {CATEGORIES.map((item) => (
              <option key={item.label} value={item.key}>{item.label}</option>
            ))}
          </select>
          <select className="field" value={filters.priority} onChange={(event) => setFilters({ ...filters, priority: event.target.value as TodoPriorityKey | "" })}>
            {PRIORITIES.map((item) => (
              <option key={item.label} value={item.key}>{item.label}</option>
            ))}
          </select>
          <select className="field" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value as TodoStatusKey | "" })}>
            {STATUSES.map((item) => (
              <option key={item.label} value={item.key}>{item.label}</option>
            ))}
          </select>
          <input className="field" type="date" value={filters.dueDate} onChange={(event) => setFilters({ ...filters, dueDate: event.target.value })} />
          <select className="field" value={filters.linkedUserId} onChange={(event) => setFilters({ ...filters, linkedUserId: event.target.value })}>
            <option value="">Anyone</option>
            <option value="none">Unlinked</option>
            {data.people.map((person) => (
              <option key={person.id} value={person.id}>{person.name}</option>
            ))}
          </select>
        </div>

        <ul className="mt-4 divide-y divide-line">
          {visibleTodos.length === 0 ? <li className="py-6 text-sm text-mute">No tasks match these filters.</li> : null}
          {visibleTodos.map((todo) => (
            <li key={todo.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className={`h-5 w-5 rounded-full border ${todo.status === "DONE" ? "border-pine bg-pine" : "border-line bg-white"}`}
                      aria-label={todo.status === "DONE" ? "Mark pending" : "Mark done"}
                      disabled={busy === todo.id}
                      onClick={() => patchTodo(todo.id, { status: todo.status === "DONE" ? "PENDING" : "DONE" }, todo.status === "DONE" ? "Reopened" : "Done")}
                    />
                    <p className={`font-medium ${todo.status === "DONE" ? "text-mute line-through" : ""}`}>{todo.title}</p>
                    <PriorityPill priority={todo.priorityLabel === "Medium" ? "Med" : todo.priorityLabel} />
                    <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-semibold text-mute">{todo.statusLabel}</span>
                    <span className="rounded-full bg-pine-soft px-2 py-0.5 text-[11px] font-semibold text-pine-dark">{todo.categoryLabel}</span>
                  </div>
                  {todo.detail ? <p className="mt-1 text-sm text-mute">{todo.detail}</p> : null}
                  <p className="mt-1 text-xs text-mute">
                    {[todo.dueDate ? `Due ${todo.dueDate}` : "No due date", todo.linkedUser ? `For ${todo.linkedUser.name}` : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {todo.status !== "IN_PROGRESS" && todo.status !== "DONE" ? (
                    <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy === todo.id} onClick={() => patchTodo(todo.id, { status: "IN_PROGRESS" }, "In progress")}>
                      Start
                    </button>
                  ) : null}
                  <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => startEdit(todo)}>Edit</button>
                  <button type="button" className="btn btn-danger px-3 py-1.5 text-xs" disabled={busy === todo.id} onClick={() => removeTodo(todo.id)}>Delete</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card mt-4 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-2xl">Azam user report</h2>
            <p className="text-sm text-mute">
              Previous working day {data.previousWorkingDayLabel} vs today {data.todayLabel}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["both", "previous", "today"] as const).map((key) => (
              <button
                key={key}
                type="button"
                className={`btn px-3 py-1.5 text-xs ${azamDay === key ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setAzamDay(key)}
              >
                {key === "both" ? "Side by side" : key === "previous" ? "Previous day" : "Today"}
              </button>
            ))}
          </div>
        </div>
        {!data.azam ? (
          <p className="px-5 py-8 text-sm text-mute">No teammate named Azam is on the team yet. Add Azam from Team, then this report fills in.</p>
        ) : (
          <div className="p-5">
            <PersonReport
              person={data.azam}
              today={data.today}
              mode={azamDay}
              busy={busy}
              onReview={markReviewed}
              onAddAction={addAction}
              onToggle={(todo) =>
                patchTodo(todo.id, { status: todo.status === "DONE" ? "PENDING" : "DONE" }, todo.status === "DONE" ? "Reopened" : "Done")
              }
            />
          </div>
        )}
      </section>

      <section className="mt-4">
        <div className="mb-3">
          <h2 className="font-display text-2xl">Team performance and my actions</h2>
          <p className="text-sm text-mute">
            Previous working day {data.previousWorkingDayLabel} compared with today {data.todayLabel}.
          </p>
        </div>
        {data.team.length === 0 ? (
          <p className="card px-5 py-8 text-sm text-mute">No other teammates yet.</p>
        ) : (
          <div className="grid gap-4">
            {data.team.map((person) => (
              <article key={person.id} className="card p-5">
                <PersonReport
                  person={person}
                  today={data.today}
                  mode="both"
                  busy={busy}
                  onReview={markReviewed}
                  onAddAction={addAction}
                  onToggle={(todo) =>
                    patchTodo(todo.id, { status: todo.status === "DONE" ? "PENDING" : "DONE" }, todo.status === "DONE" ? "Reopened" : "Done")
                  }
                />
              </article>
            ))}
          </div>
        )}
      </section>

      <Toast message={toast} />
    </div>
  );
}

function Stat({ label, value, hint, tone = "ink" }: { label: string; value: number; hint: string; tone?: "ink" | "clay" | "pine" }) {
  const color = tone === "clay" ? "text-clay" : tone === "pine" ? "text-pine" : "text-ink";
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">{label}</p>
      <p className={`mt-2 font-display text-4xl tabular-nums ${color}`}>{value}</p>
      <p className="mt-1 text-sm text-mute">{hint}</p>
    </div>
  );
}

function OutreachStrip({ data }: { data: FounderDashboardJSON }) {
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <h2 className="font-display text-2xl">Today&apos;s Outreach Priorities</h2>
        <p className="text-sm text-mute">Overdue follow-ups, follow-ups due today, and newest high-priority leads with a direct contact.</p>
      </div>
      <OutreachGroup label="Overdue follow-ups" items={data.outreach.overdue} today={data.today} empty="No overdue follow-ups." />
      <OutreachGroup label="Due today" items={data.outreach.dueToday} today={data.today} empty="Nothing due today." />
      <OutreachGroup label="Newest high-priority leads" items={data.outreach.highPriority} today={data.today} empty="No high-priority leads waiting with a direct contact." />
    </section>
  );
}

function OutreachGroup({
  label,
  items,
  today,
  empty,
}: {
  label: string;
  items: OutreachLeadJSON[];
  today: string;
  empty: string;
}) {
  return (
    <div className="border-b border-line last:border-b-0">
      <p className="bg-paper/80 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">{label}</p>
      {items.length === 0 ? <p className="px-5 py-4 text-sm text-mute">{empty}</p> : null}
      <ul className="divide-y divide-line">
        {items.map((item) => {
          const due = item.nextFollowUp ? followUpLabel(item.nextFollowUp, today) : null;
          return (
            <li key={item.id} className="px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/leads?lead=${item.id}`} className="font-medium hover:text-pine">{item.clientName}</Link>
                <PriorityPill priority={item.priority} />
                {due ? <DueChip tone={due.tone} text={due.text} /> : null}
              </div>
              <p className="mt-1 text-xs text-mute">
                {[item.company && item.company !== item.clientName ? item.company : "", item.location, item.assignee ? `Assigned to ${item.assignee}` : ""]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {item.whatsappHref ? (
                  <a className="btn btn-primary px-3 py-1.5 text-xs" href={item.whatsappHref} target="_blank" rel="noreferrer">WhatsApp</a>
                ) : null}
                {item.emailHref ? (
                  <a className="btn btn-ghost px-3 py-1.5 text-xs" href={item.emailHref}>Email</a>
                ) : null}
                {item.phoneHref ? (
                  <a className="btn btn-ghost px-3 py-1.5 text-xs" href={item.phoneHref}>Call</a>
                ) : null}
                <Link href={`/leads?lead=${item.id}`} className="btn btn-ghost px-3 py-1.5 text-xs">Open lead</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TradingChecklist({
  todos,
  busy,
  onToggle,
  onAdd,
}: {
  todos: FounderTodoJSON[];
  busy: string | null;
  onToggle: (todo: FounderTodoJSON) => void;
  onAdd: (title: string) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const open = todos.filter((todo) => todo.status !== "DONE");
  const done = todos.filter((todo) => todo.status === "DONE");
  return (
    <section className="card h-full p-5">
      <h2 className="font-display text-2xl">Trading Checklist</h2>
      <p className="mt-1 text-sm text-mute">Linked to Trading (Exness): setups, the 1 PM PKT brief, and buy zones.</p>
      <form
        className="mt-4 flex gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const next = title.trim();
          if (!next) return;
          await onAdd(next);
          setTitle("");
        }}
      >
        <input className="field" placeholder="Add a trading task" value={title} onChange={(event) => setTitle(event.target.value)} />
        <button className="btn btn-primary shrink-0" disabled={busy === "trading-add"}>Add</button>
      </form>
      <ul className="mt-4 space-y-2">
        {open.length === 0 ? <li className="text-sm text-mute">No open trading tasks. Load today&apos;s routine or add one.</li> : null}
        {open.map((todo) => (
          <li key={todo.id} className="flex items-start gap-2 rounded-xl border border-line px-3 py-2">
            <button type="button" className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-line bg-white" aria-label="Mark done" onClick={() => onToggle(todo)} />
            <div>
              <p className="text-sm font-medium">{todo.title}</p>
              {todo.detail ? <p className="text-xs text-mute">{todo.detail}</p> : null}
            </div>
          </li>
        ))}
      </ul>
      {done.length ? (
        <p className="mt-3 text-xs text-mute">{done.length} trading task{done.length === 1 ? "" : "s"} done today or earlier.</p>
      ) : null}
    </section>
  );
}

function PersonReport({
  person,
  today,
  mode,
  busy,
  onReview,
  onAddAction,
  onToggle,
}: {
  person: TeamPersonJSON;
  today: string;
  mode: "previous" | "today" | "both";
  busy: string | null;
  onReview: (subjectId: string, workDate: string) => void;
  onAddAction: (person: TeamPersonJSON, title: string) => Promise<void>;
  onToggle: (todo: FounderTodoJSON) => void;
}) {
  const [action, setAction] = useState("");
  const days = mode === "both" ? [person.previous, person.today] : mode === "previous" ? [person.previous] : [person.today];
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl">{person.name}</h3>
          <p className="text-sm text-mute">
            {person.duty === "OUTREACH" ? "Outreach" : person.duty === "DELIVERY" ? "Delivery" : "All work"} · {person.email}
          </p>
        </div>
      </div>
      <div className={`mt-4 grid gap-3 ${days.length === 2 ? "lg:grid-cols-2" : ""}`}>
        {days.map((day) => (
          <DayCard
            key={day.date}
            title={day.date === today ? "Today" : "Previous working day"}
            day={day}
            reviewedBusy={busy === `review:${person.id}:${day.date}`}
            onReview={() => onReview(person.id, day.date)}
          />
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-line p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">My actions for {person.name}</p>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={async (event) => {
            event.preventDefault();
            await onAddAction(person, action);
            setAction("");
          }}
        >
          <input
            className="field"
            placeholder={`Add an action for ${person.name}`}
            value={action}
            onChange={(event) => setAction(event.target.value)}
          />
          <button className="btn btn-primary shrink-0" disabled={busy === `action:${person.id}`}>Add action</button>
        </form>
        <ul className="mt-3 space-y-2">
          {person.actions.length === 0 ? <li className="text-sm text-mute">No actions logged for {person.name} yet.</li> : null}
          {person.actions.map((todo) => (
            <li key={todo.id} className="flex items-start gap-2">
              <button
                type="button"
                className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border ${todo.status === "DONE" ? "border-pine bg-pine" : "border-line bg-white"}`}
                aria-label={todo.status === "DONE" ? "Mark pending" : "Mark done"}
                onClick={() => onToggle(todo)}
              />
              <div>
                <p className={`text-sm ${todo.status === "DONE" ? "text-mute line-through" : ""}`}>{todo.title}</p>
                <p className="text-xs text-mute">{todo.statusLabel} · {todo.priorityLabel}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function DayCard({
  title,
  day,
  reviewedBusy,
  onReview,
}: {
  title: string;
  day: DayMetricsJSON;
  reviewedBusy: boolean;
  onReview: () => void;
}) {
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">{title}</p>
          <p className="font-medium">{day.dateLabel}</p>
        </div>
        {day.reviewed ? (
          <span className="rounded-full bg-pine-soft px-2 py-0.5 text-[11px] font-semibold text-pine-dark">Reviewed</span>
        ) : (
          <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={reviewedBusy} onClick={onReview}>
            Mark reviewed
          </button>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <Metric label="Leads added" value={day.leadsAdded} />
        <Metric label="Leads assigned" value={day.leadsAssigned} />
        <Metric label="Contacted" value={day.leadsContacted} />
        <Metric label="Status updates" value={day.statusUpdates} />
        <Metric label="Replies" value={day.replies} />
        <Metric label="Proposals" value={day.proposals} />
        <Metric label="Won" value={day.won} />
        <Metric label="Overdue follow-ups" value={day.overdueFollowUps} />
        <Metric label="Updates" value={day.activityCount} />
      </dl>
      <p className="mt-3 text-xs text-mute">
        {day.checkedIn
          ? `Checked in${day.checkInAt ? ` ${formatStamp(day.checkInAt)}` : ""}${day.checkOutAt ? ` · out ${formatStamp(day.checkOutAt)}` : ""}`
          : "No attendance check-in"}
      </p>
      <div className="mt-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">Work report</p>
        {day.reports.length === 0 ? <p className="mt-1 text-sm text-mute">No daily report filed.</p> : null}
        {day.reports.map((report) => (
          <div key={report.id} className="mt-2">
            {report.projectName ? <p className="text-xs text-mute">{report.projectName}</p> : null}
            {report.body ? <p className="whitespace-pre-wrap text-sm leading-6">{report.body}</p> : null}
            {report.hasVoice ? <audio controls preload="none" src={`/api/work/${report.id}/voice`} className="mt-2 w-full" /> : null}
          </div>
        ))}
      </div>
      <div className="mt-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">Recent notes and activity</p>
        {day.activities.length === 0 ? <p className="mt-1 text-sm text-mute">No lead activity on this day.</p> : null}
        <ul className="mt-2 space-y-2">
          {day.activities.map((activity) => (
            <li key={activity.id} className="text-sm">
              <Link href={`/leads?lead=${activity.leadId}`} className="font-medium hover:text-pine">{activity.clientName}</Link>
              <span className="text-mute"> · {formatStamp(activity.createdAt)}</span>
              <p className="text-mute">{activity.body.split("\n")[0]}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-paper px-2 py-2">
      <dt className="text-[11px] text-mute">{label}</dt>
      <dd className="font-display text-xl tabular-nums">{value}</dd>
    </div>
  );
}
