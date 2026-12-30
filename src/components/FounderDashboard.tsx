"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client-api";
import { followUpLabel, formatDateOnly, formatStamp } from "@/lib/dates";
import type {
  DailyTaskTemplateJSON,
  DayMetricsJSON,
  DemoOutreachJSON,
  FounderDashboardJSON,
  FounderWorkJSON,
  FounderTodoJSON,
  TeamPersonJSON,
  TodoCategoryKey,
  TodoPriorityKey,
  TodoStatusKey,
  TradeSignalJSON,
  TradeSignalStatus,
} from "@/lib/types";
import { inOutreachWindow, karachiClock } from "@/lib/outreach-time";
import { partnershipCopy, partnershipMessage, partnershipSubject } from "@/lib/partnership-message";
import { CopyButton, PriorityPill, Skeleton, Toast } from "./ui";

const TRADING_REVIEW_LINKS = [
  { href: "https://hmadilshah.github.io/liquidity-pro-webapp/focus/", label: "Desk 1", detail: "XAUUSD, XAGUSD, BTCUSD, USDJPY" },
  { href: "https://hmadilshah.github.io/liquidity-pro-webapp/focus2/", label: "Desk 2", detail: "EURUSD, GBPUSD, gas, oil, ETHUSD, stocks" },
  { href: "https://hmadilshah.github.io/liquidity-pro-webapp/wide1/", label: "Desk 3", detail: "First half of the remaining names" },
  { href: "https://hmadilshah.github.io/liquidity-pro-webapp/wide2/", label: "Desk 4", detail: "Second half of the remaining names" },
  { href: "https://my.exness.com/", label: "Exness", detail: "Place and trail orders yourself" },
] as const;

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
  dueTime: "",
  linkedUserId: "",
};

const emptyTemplate = {
  title: "",
  detail: "",
  category: "GENERAL" as TodoCategoryKey,
  priority: "MEDIUM" as TodoPriorityKey,
  dueTime: "",
};

const TODO_SECTIONS: { key: TodoCategoryKey; label: string }[] = [
  { key: "OUTREACH", label: "Client Outreach" },
  { key: "TEAM", label: "Team & Reports" },
  { key: "AGENCY", label: "ZephyrSols & Agency" },
  { key: "GENERAL", label: "General" },
];

const TRADE_TABS: { key: TradeSignalStatus; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "accepted", label: "Accepted" },
  { key: "rejected", label: "Rejected" },
  { key: "done", label: "Done" },
];

export function FounderDashboard() {
  const [data, setData] = useState<FounderDashboardJSON | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [showManualTodoForm, setShowManualTodoForm] = useState(false);
  const [showManualTemplateForm, setShowManualTemplateForm] = useState(false);
  const [showAllTodos, setShowAllTodos] = useState(false);
  const [filters, setFilters] = useState({
    category: "" as TodoCategoryKey | "",
    priority: "" as TodoPriorityKey | "",
    status: "" as TodoStatusKey | "",
    dueDate: "",
    linkedUserId: "",
  });
  const [azamDay, setAzamDay] = useState<"previous" | "today" | "both">("both");
  const [templateForm, setTemplateForm] = useState(emptyTemplate);
  const [editingTemplate, setEditingTemplate] = useState<string | null>(null);
  const [tradeTab, setTradeTab] = useState<TradeSignalStatus>("pending");
  const [clockTick, setClockTick] = useState(0);
  const [dashTab, setDashTab] = useState<"mine" | "team">("mine");
  const [tradingOpen, setTradingOpen] = useState(true);

  async function load() {
    const next = await api<FounderDashboardJSON>("/api/founder");
    try {
      const listed = await api<{ signals: TradeSignalJSON[] }>("/api/founder/trade-signals");
      next.tradeSignals = listed.signals;
    } catch {
      next.tradeSignals = next.tradeSignals || [];
    }
    setData(next);
    setForm((current) => ({ ...current, dueDate: current.dueDate || next.today }));
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load"));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      Promise.all([
        api<FounderDashboardJSON>("/api/founder"),
        api<{ signals: TradeSignalJSON[] }>("/api/founder/trade-signals").catch(() => null),
      ])
        .then(([next, listed]) => {
          setData((current) => {
            if (!current) return next;
            const signals = listed?.signals || next.tradeSignals;
            const previous = new Set((current.tradeSignals || []).map((signal) => signal.id));
            const arrived = signals.find((signal) => signal.status === "pending" && !previous.has(signal.id));
            if (arrived) notify(`${arrived.direction} ${arrived.symbol} is ready`);
            return { ...current, tradingTodos: next.tradingTodos, tradeSignals: signals };
          });
        })
        .catch(() => undefined);
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick((value) => value + 1), 30000);
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => undefined);
    }
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!data) return;
    const due = data.demoOutreach.filter(
      (item) => item.status !== "DONE" && inOutreachWindow(item.bestTimeStart, item.bestTimeEnd),
    );
    if (due.length === 0) return;
    const key = `outreach-window-${data.today}-${due.map((item) => item.id).sort().join(",")}`;
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
    const names = due.slice(0, 3).map((item) => item.businessName).join(", ");
    const extra = due.length > 3 ? ` and ${due.length - 3} more` : "";
    notify(`Best outreach time now: ${names}${extra}`);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("Best outreach time", { body: `${names}${extra}` });
    }
  }, [data, clockTick]);

  useEffect(() => {
    if (!data) return;
    const clock = karachiClock();
    const due = data.todos.filter(
      (todo) =>
        todo.status !== "DONE" &&
        todo.category !== "TRADING" &&
        todo.dueTime &&
        todo.dueTime <= clock &&
        todo.dueDate === data.today,
    );
    if (due.length === 0) return;
    const next = due.find((todo) => !window.sessionStorage.getItem(`task-time-${data.today}-${todo.id}`));
    if (!next) return;
    window.sessionStorage.setItem(`task-time-${data.today}-${next.id}`, "1");
    notify(`Time to work on: ${next.title} (${next.dueTime} PKT)`);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("Task time", { body: `${next.title} · ${next.dueTime} PKT` });
    }
  }, [data, clockTick]);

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
      if (todo.category === "TRADING") return false;
      if (data.demoOutreach.some((item) => item.todoId === todo.id)) return false;
      if (!showAllTodos && !filters.dueDate) {
        const activeToday = todo.dueDate === data.today;
        const openUndated = !todo.dueDate && todo.status !== "DONE";
        if (!activeToday && !openUndated) return false;
      }
      if (filters.category && todo.category !== filters.category) return false;
      if (filters.priority && todo.priority !== filters.priority) return false;
      if (filters.status && todo.status !== filters.status) return false;
      if (filters.dueDate && todo.dueDate !== filters.dueDate) return false;
      if (filters.linkedUserId === "none" && todo.linkedUser) return false;
      if (filters.linkedUserId && filters.linkedUserId !== "none" && todo.linkedUser?.id !== filters.linkedUserId) return false;
      return true;
    });
  }, [data, filters, showAllTodos]);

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
        dueTime: form.dueTime || null,
        linkedUserId: form.linkedUserId || null,
      };
      if (editing) {
        await api(`/api/founder/todos/${editing}`, { method: "PATCH", body: JSON.stringify(payload) });
        notify(form.category === "TRADING" ? "Trading task updated on the right" : "Task updated");
      } else {
        await api("/api/founder/todos", { method: "POST", body: JSON.stringify(payload) });
        notify(form.category === "TRADING" ? "Trading task added on the right" : "Task added");
      }
      setEditing(null);
      setShowManualTodoForm(false);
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
    setShowManualTodoForm(true);
    setForm({
      title: todo.title,
      detail: todo.detail,
      category: todo.category,
      priority: todo.priority,
      status: todo.status,
      dueDate: todo.dueDate || "",
      dueTime: todo.dueTime || "",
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
        setShowManualTodoForm(false);
        setForm({ ...emptyForm, dueDate: data?.today || "" });
      }
      await refresh("Task deleted");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete");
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
        <div className="grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  const reachedToday = data.demoOutreach.filter((item) => item.status === "DONE" && item.completedAt && karachiDay(item.completedAt) === data.today).length;
  const followUpsDue = data.demoOutreach.filter((item) => item.status === "DONE" && !item.followUpClosed && item.nextFollowUp && item.nextFollowUp <= data.today).length;

  return (
    <div data-testid="founder-dashboard" className="mx-auto w-full max-w-[1400px]">
      <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-mute">{data.dateLabel} · Pakistan time</p>
          <h1 className="font-display text-3xl tracking-tight">My Dashboard</h1>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-mute">
            {data.greeting}. Your stats stay here. Review details before any approval. Trade signals stay in the side panel.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`btn px-3 py-1.5 text-xs ${dashTab === "mine" ? "btn-primary" : "btn-ghost"}`} onClick={() => setDashTab("mine")}>My work</button>
          <button type="button" className={`btn px-3 py-1.5 text-xs ${dashTab === "team" ? "btn-primary" : "btn-ghost"}`} onClick={() => setDashTab("team")}>Team performance</button>
        </div>
      </header>

      {dashTab === "mine" ? (
      <ApprovalQueue
        items={data.demoOutreach.filter((item) => item.demoApproval === "NEEDS_APPROVAL")}
        workItems={(data.workApprovals || []).filter((item) => item.status === "NEEDS_APPROVAL")}
        approvedWork={(data.workApprovals || []).filter((item) => item.status === "APPROVED")}
        busy={busy}
        onApproval={async (item, demoApproval) => {
          setBusy(item.id);
          try {
            await api(`/api/founder/demo-outreach/${item.id}`, { method: "PATCH", body: JSON.stringify({ demoApproval }) });
            await refresh(demoApproval === "APPROVED" ? "Approved. A demo can be built now." : "Demo skipped.");
          } catch (err) {
            notify(err instanceof Error ? err.message : "Could not update the approval");
          } finally {
            setBusy(null);
          }
        }}
        onWorkApproval={async (item, status) => {
          setBusy(item.id);
          try {
            await api(`/api/founder/work/${item.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
            await refresh(status === "APPROVED" ? "Approved. The package or page can be built now." : "Work skipped.");
          } catch (err) {
            notify(err instanceof Error ? err.message : "Could not update the approval");
          } finally {
            setBusy(null);
          }
        }}
      />
      ) : null}

      {dashTab === "mine" ? (
      <section className="mt-3 grid items-stretch gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Today's tasks" value={data.taskCounts.today} hint={`${data.taskCounts.doneToday} / ${data.taskCounts.today} done today`} />
        <Stat label="Outreach today" value={reachedToday} hint="Target 10 new people" tone="pine" />
        <Stat label="Follow-ups due" value={followUpsDue} hint="Extra, after the first message" tone="clay" />
        <Stat label="Approvals waiting" value={(data.demoOutreach.filter((item) => item.demoApproval === "NEEDS_APPROVAL").length) + ((data.workApprovals || []).filter((item) => item.status === "NEEDS_APPROVAL").length)} hint="Read the details, then approve or skip" />
      </section>
      ) : null}

      <section className={`mt-3 grid items-start gap-3 ${tradingOpen ? "grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(240px,320px)]" : "grid-cols-1"}`}>
        <div className="grid min-w-0 gap-3">
      {dashTab === "mine" ? (
      <>
      <section id="todo-form" className="card p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">Today&apos;s tasks</h2>
            <p className="text-sm text-mute">
              Today&apos;s tasks only, grouped by type, each with a Pakistan time. Older copies of the same daily task stay hidden.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="rounded-full bg-pine-soft px-3 py-1 text-sm font-semibold text-pine-dark">
              {data.taskCounts.doneToday} / {data.taskCounts.today} done today
            </p>
            <button
              type="button"
              className="btn btn-ghost px-3 py-1.5 text-xs"
              onClick={() => {
                setShowManualTodoForm((open) => !open);
                if (showManualTodoForm && !editing) setForm({ ...emptyForm, dueDate: data.today });
              }}
            >
              {showManualTodoForm && !editing ? "Hide manual form" : "+ Add manually"}
            </button>
            <label className="flex items-center gap-2 text-sm text-mute">
              <input type="checkbox" checked={showAllTodos} onChange={(event) => setShowAllTodos(event.target.checked)} />
              Show all dates
            </label>
          </div>
        </div>
        {showManualTodoForm || editing ? (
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
              {CATEGORIES.filter((item) => item.key && item.key !== "TRADING").map((item) => (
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
          <label>
            <span className="label">Time</span>
            <input className="field" type="time" value={form.dueTime} onChange={(event) => setForm({ ...form, dueTime: event.target.value })} />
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
            {editing || showManualTodoForm ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setEditing(null);
                  setShowManualTodoForm(false);
                  setForm({ ...emptyForm, dueDate: data.today });
                }}
              >
                {editing ? "Cancel edit" : "Cancel"}
              </button>
            ) : null}
          </div>
        </form>
        ) : null}

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select className="field" value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value as TodoCategoryKey | "" })}>
            {CATEGORIES.filter((item) => item.key !== "TRADING").map((item) => (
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

        <div className="mt-4 grid gap-5">
          {visibleTodos.length === 0 ? <p className="py-6 text-sm text-mute">No tasks match these filters.</p> : null}
          {TODO_SECTIONS.map((section) => {
            const rows = visibleTodos.filter((todo) => todo.category === section.key);
            if (rows.length === 0) return null;
            return (
              <section key={section.key}>
                <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-mute">{section.label}</h3>
                <ul className="mt-2 divide-y divide-line">
                  {rows.map((todo) => (
                    <li key={todo.id} className="py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className={`font-medium ${todo.status === "DONE" ? "text-mute line-through" : ""}`}>{todo.title}</p>
                            <PriorityPill priority={todo.priorityLabel === "Medium" ? "Med" : todo.priorityLabel} />
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${todo.status === "DONE" ? "bg-pine-soft text-pine-dark" : "bg-gold-soft text-gold"}`}>
                              {todo.status === "DONE" ? "Done today" : todo.statusLabel}
                            </span>
                            <span className="rounded-full bg-pine-soft px-2 py-0.5 text-[11px] font-semibold text-pine-dark">{todo.categoryLabel}</span>
                            {todo.activityLabel !== todo.categoryLabel ? (
                              <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-semibold text-mute">{todo.activityLabel}</span>
                            ) : null}
                            {todo.dueTime ? (
                              <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold">{todo.dueTime} PKT</span>
                            ) : null}
                            {todo.carriedOver && todo.carriedFrom ? (
                              <span className="rounded-full bg-clay-soft px-2 py-0.5 text-[11px] font-semibold text-clay">
                                Carried over from {formatDateOnly(todo.carriedFrom)}
                              </span>
                            ) : null}
                          </div>
                          {todo.detail ? <p className="mt-1 text-sm text-mute">{todo.detail}</p> : null}
                          <p className="mt-1 text-xs text-mute">
                            {[todo.dueDate ? `Due ${todo.dueDate}` : "No due date", todo.dueTime ? `${todo.dueTime} PKT` : "No time set", todo.linkedUser ? `For ${todo.linkedUser.name}` : ""]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {todo.status !== "DONE" ? (
                            <button type="button" className="btn btn-primary px-4 py-2 text-sm" disabled={busy === todo.id} onClick={() => patchTodo(todo.id, { status: "DONE" }, "Marked done for today")}>
                              Mark Done
                            </button>
                          ) : (
                            <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy === todo.id} onClick={() => patchTodo(todo.id, { status: "PENDING" }, "Reopened")}>
                              Reopen
                            </button>
                          )}
                          <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => startEdit(todo)}>Edit</button>
                          <button type="button" className="btn btn-danger px-3 py-1.5 text-xs" disabled={busy === todo.id} onClick={() => removeTodo(todo.id)}>Delete</button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </section>

      <section>
        <DemoOutreachPanel
          items={data.demoOutreach}
          busy={busy}
          today={data.today}
          onToggle={async (item) => {
            setBusy(item.id);
            try {
              await api(`/api/founder/demo-outreach/${item.id}`, {
                method: "PATCH",
                body: JSON.stringify({ status: item.status === "DONE" ? "PENDING" : "DONE" }),
              });
              await refresh(item.status === "DONE" ? "Outreach reopened" : "Marked reached. Follow-up is set for 3 days.");
            } catch (err) {
              notify(err instanceof Error ? err.message : "Could not update outreach");
            } finally {
              setBusy(null);
            }
          }}
          onFollowUp={async (item, action) => {
            setBusy(item.id);
            try {
              await api(`/api/founder/demo-outreach/${item.id}`, {
                method: "PATCH",
                body: JSON.stringify({ followUpAction: action }),
              });
              await refresh(action === "sent" ? "Follow-up marked sent" : "Follow-up closed");
            } catch (err) {
              notify(err instanceof Error ? err.message : "Could not update the follow-up");
            } finally {
              setBusy(null);
            }
          }}
          onDelete={async (item) => {
            setBusy(item.id);
            try {
              await api(`/api/founder/demo-outreach/${item.id}`, { method: "DELETE" });
              await refresh("Demo outreach removed");
            } catch (err) {
              notify(err instanceof Error ? err.message : "Could not delete");
            } finally {
              setBusy(null);
            }
          }}
          onContact={async (item, contactStatus) => {
            setBusy(item.id);
            try {
              await api(`/api/founder/demo-outreach/${item.id}`, {
                method: "PATCH",
                body: JSON.stringify({ contactStatus }),
              });
              await refresh(contactStatus === "NOT_FOUND" ? "Marked contact not found" : "Contact marked found");
            } catch (err) {
              notify(err instanceof Error ? err.message : "Could not update the contact");
            } finally {
              setBusy(null);
            }
          }}
          onApproval={async (item, demoApproval) => {
            setBusy(item.id);
            try {
              await api(`/api/founder/demo-outreach/${item.id}`, {
                method: "PATCH",
                body: JSON.stringify({ demoApproval }),
              });
              await refresh(
                demoApproval === "APPROVED"
                  ? "Demo approved. It can be built now."
                  : demoApproval === "SKIPPED"
                    ? "Demo skipped. Send the partnership message."
                    : "Demo is waiting for your approval",
              );
            } catch (err) {
              notify(err instanceof Error ? err.message : "Could not update the demo approval");
            } finally {
              setBusy(null);
            }
          }}
        />
      </section>

      <section className="grid items-stretch gap-4">
        <div className="grid h-full gap-4">
          <section className="card p-5">
            <h2 className="font-display text-2xl">Today&apos;s own product</h2>
            <p className="mt-1 text-sm text-mute">A daily product idea in a category where competitors often charge a high subscription. Publish it free or with a very small fee.</p>
            <p className="mt-3 font-medium">{data.dailyProduct.name}</p>
            <p className="text-sm text-mute">{data.dailyProduct.category}</p>
            <p className="mt-2 text-sm leading-6">{data.dailyProduct.why}</p>
            <p className="mt-2 text-sm text-mute">{data.dailyProduct.competitorNote}</p>
            <p className="mt-2 text-sm font-medium text-pine">{data.dailyProduct.offer}</p>
          </section>
          <LinkedInHelper
            data={data}
            busy={busy}
            onDone={(todo) => patchTodo(todo.id, { status: "DONE" }, "LinkedIn post marked done")}
            onPosted={async () => {
              setBusy("linkedin-posted");
              try {
                await api("/api/founder/linkedin-post", { method: "PATCH", body: JSON.stringify({ status: "posted" }) });
                await refresh("LinkedIn post marked posted");
              } catch (err) {
                notify(err instanceof Error ? err.message : "Could not mark the post");
              } finally {
                setBusy(null);
              }
            }}
          />
        </div>
      </section>

      <section>
        <DailyTemplatesPanel
          templates={data.dailyTemplates.filter((template) => template.category !== "TRADING")}
          form={templateForm}
          editing={editingTemplate}
          showForm={showManualTemplateForm}
          busy={busy}
          onShowForm={setShowManualTemplateForm}
          onForm={setTemplateForm}
          onEdit={(template) => {
            setEditingTemplate(template.id);
            setShowManualTemplateForm(true);
            setTemplateForm({
              title: template.title,
              detail: template.detail,
              category: template.category,
              priority: template.priority,
              dueTime: template.dueTime,
            });
          }}
          onCancel={() => {
            setEditingTemplate(null);
            setShowManualTemplateForm(false);
            setTemplateForm(emptyTemplate);
          }}
          onSave={async (event) => {
            event.preventDefault();
            setBusy("template-save");
            try {
              if (editingTemplate) {
                await api(`/api/founder/daily-tasks/${editingTemplate}`, { method: "PATCH", body: JSON.stringify(templateForm) });
                notify("Repeating task updated");
              } else {
                await api("/api/founder/daily-tasks", { method: "POST", body: JSON.stringify(templateForm) });
                notify("Repeating task added");
              }
              setEditingTemplate(null);
              setShowManualTemplateForm(false);
              setTemplateForm(emptyTemplate);
              await load();
            } catch (err) {
              notify(err instanceof Error ? err.message : "Could not save the repeating task");
            } finally {
              setBusy(null);
            }
          }}
          onToggle={async (template) => {
            setBusy(template.id);
            try {
              await api(`/api/founder/daily-tasks/${template.id}`, {
                method: "PATCH",
                body: JSON.stringify({ active: !template.active }),
              });
              await refresh(template.active ? "Repeating task paused" : "Repeating task resumed");
            } catch (err) {
              notify(err instanceof Error ? err.message : "Could not update");
            } finally {
              setBusy(null);
            }
          }}
          onDelete={async (template) => {
            setBusy(template.id);
            try {
              await api(`/api/founder/daily-tasks/${template.id}`, { method: "DELETE" });
              if (editingTemplate === template.id) {
                setEditingTemplate(null);
                setShowManualTemplateForm(false);
                setTemplateForm(emptyTemplate);
              }
              await refresh("Repeating task deleted");
            } catch (err) {
              notify(err instanceof Error ? err.message : "Could not delete");
            } finally {
              setBusy(null);
            }
          }}
        />
      </section>
      </>
      ) : null}

      {dashTab === "team" ? (
      <>
      <OutreachStatsCard data={data} />
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-2xl">Azam work report</h2>
            <p className="text-sm text-mute">
              Previous working day {data.previousWorkingDayLabel} and today {data.todayLabel}. Read the exact report text, then plan today&apos;s work.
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

      <section>
        <div className="mb-3">
          <h2 className="font-display text-2xl">Team reports and my actions</h2>
          <p className="text-sm text-mute">
            Developers show work reports. Iqra and other outreach teammates keep the outreach performance view. Previous working day {data.previousWorkingDayLabel} compared with today {data.todayLabel}.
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
      </>
      ) : null}
        </div>

        <aside className={`grid min-w-0 content-start gap-2 xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto xl:overscroll-contain ${tradingOpen ? "" : "xl:w-12"}`}>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost px-2 py-1.5 text-xs" onClick={() => setTradingOpen((open) => !open)}>
              {tradingOpen ? "Minimize signals" : "Signals"}
            </button>
            <button
              type="button"
              className={`btn px-2 py-1.5 text-xs ${data.tradeSignalsOn ? "btn-ghost" : "btn-primary"}`}
              onClick={async () => {
                const next = !data.tradeSignalsOn;
                setBusy("signals");
                try {
                  await api("/api/founder/trade-signals", { method: "PUT", body: JSON.stringify({ tradeSignalsOn: next }) });
                  await refresh(next ? "Trade signals on" : "Trade signals off. Desks will not add new signals.");
                } catch (err) {
                  notify(err instanceof Error ? err.message : "Could not update trade signals");
                } finally {
                  setBusy(null);
                }
              }}
            >
              {data.tradeSignalsOn ? "Subscribe off" : "Subscribe on"}
            </button>
          </div>
          {tradingOpen ? (
          <TradeSignalsPanel
            items={data.tradeSignalsOn ? data.tradeSignals : []}
            subscribed={data.tradeSignalsOn}
            tab={tradeTab}
            busy={busy}
            onTab={setTradeTab}
            onStatus={async (item, status, message) => {
              const previous = data.tradeSignals;
              const decidedAt = status === "pending" ? null : new Date().toISOString();
              setData({
                ...data,
                tradeSignals: previous.map((signal) =>
                  signal.id === item.id ? { ...signal, status, decidedAt } : signal,
                ),
              });
              setBusy(item.id);
              try {
                const result = await api<{ signal: TradeSignalJSON }>("/api/founder/trade-signals", {
                  method: "PATCH",
                  body: JSON.stringify({ id: item.id, status }),
                });
                setData((current) =>
                  current
                    ? {
                        ...current,
                        tradeSignals: current.tradeSignals.map((signal) =>
                          signal.id === result.signal.id ? result.signal : signal,
                        ),
                      }
                    : current,
                );
                notify(message);
              } catch (err) {
                setData((current) => (current ? { ...current, tradeSignals: previous } : current));
                notify(err instanceof Error ? err.message : "Could not update the trade signal");
              } finally {
                setBusy(null);
              }
            }}
          />
          ) : null}
        </aside>
      </section>

      <Toast message={toast} />
    </div>
  );
}

function Stat({ label, value, hint, tone = "ink" }: { label: string; value: number; hint: string; tone?: "ink" | "clay" | "pine" }) {
  const color = tone === "clay" ? "text-clay" : tone === "pine" ? "text-pine" : "text-ink";
  return (
    <div className="card flex h-full flex-col p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">{label}</p>
      <p className={`mt-2 font-display text-4xl tabular-nums ${color}`}>{value}</p>
      <p className="mt-auto pt-1 text-sm text-mute">{hint}</p>
    </div>
  );
}

function categoryBadge(category: string) {
  if (category === "v4-trial") return "🧪 v4 Trial";
  if (category === "hedge-pairs") return "Hedge / Pairs";
  return category;
}

function directionTone(direction: string) {
  const raw = direction.trim().toLowerCase();
  if (raw === "buy") return "bg-pine-soft text-pine-dark";
  if (raw === "sell") return "bg-clay-soft text-clay";
  return "bg-gold-soft text-gold";
}

function ApprovalQueue({
  items,
  workItems,
  approvedWork,
  busy,
  onApproval,
  onWorkApproval,
}: {
  items: DemoOutreachJSON[];
  workItems: FounderWorkJSON[];
  approvedWork: FounderWorkJSON[];
  busy: string | null;
  onApproval: (item: DemoOutreachJSON, demoApproval: "APPROVED" | "SKIPPED") => Promise<void>;
  onWorkApproval: (item: FounderWorkJSON, status: "APPROVED" | "SKIPPED") => Promise<void>;
}) {
  const waiting = items.length + workItems.length;
  return (
    <section className="card p-4">
      <h2 className="font-display text-xl">Approvals</h2>
      <p className="mt-1 text-sm text-mute">Read the details first. A demo, video, package, or public page is made only after you approve it.</p>
      {waiting === 0 ? <p className="mt-3 text-sm text-mute">Nothing is waiting for your approval.</p> : null}
      <div className="mt-3 grid gap-3">
        {workItems.map((item) => (
          <article key={item.id} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-medium">{item.title}</h3>
                <p className="text-xs text-mute">{item.kind === "TOOL" ? "Public tool" : "GitHub package"}</p>
              </div>
              <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold">Needs your approval</span>
            </div>
            <p className="mt-2 text-sm leading-5">{item.detail}</p>
            <p className="mt-2 whitespace-pre-wrap rounded-lg bg-paper px-3 py-2 text-sm leading-5">{item.prompt}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={item.prompt} label="Copy task prompt" />
              <button type="button" className="btn btn-primary px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onWorkApproval(item, "APPROVED")}>Approve work</button>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onWorkApproval(item, "SKIPPED")}>Skip</button>
            </div>
          </article>
        ))}
        {items.map((item) => (
          <article key={item.id} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-medium">{item.businessName}</h3>
                <p className="text-xs text-mute">{[item.businessArea, item.category].filter(Boolean).join(" · ")}</p>
              </div>
              <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold">Needs your approval</span>
            </div>
            <dl className="mt-2 grid gap-1 text-sm">
              <div><span className="text-mute">Contact: </span>{item.contactEmail || item.contactPhone || "Contact not found"}</div>
              <div><span className="text-mute">Best time: </span>{item.bestTimeLabel}</div>
              <div><span className="text-mute">What you are approving: </span>a demo or short video for this business. The outreach note can still be sent without that.</div>
            </dl>
            <p className="mt-2 text-sm font-medium">Subject: {item.outreachSubject || partnershipSubject(item.businessName)}</p>
            <p className="mt-2 whitespace-pre-wrap rounded-lg bg-paper px-3 py-2 text-sm leading-5">{item.outreachMessage || partnershipMessage(item.businessName, item.businessArea)}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={`Subject: ${item.outreachSubject || partnershipSubject(item.businessName)}\n\n${item.outreachMessage || partnershipMessage(item.businessName, item.businessArea)}`} label="Copy subject and note" />
              <button type="button" className="btn btn-primary px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onApproval(item, "APPROVED")}>Approve demo</button>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onApproval(item, "SKIPPED")}>Skip demo</button>
            </div>
          </article>
        ))}
        {approvedWork.map((item) => (
          <article key={item.id} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-medium">{item.title}</h3>
                <p className="text-xs text-mute">Approved. Build it, then publish the GitHub URL back to this desk.</p>
              </div>
              <span className="rounded-full bg-pine-soft px-2 py-0.5 text-[11px] font-semibold text-pine-dark">Approved</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap rounded-lg bg-paper px-3 py-2 text-sm leading-5">{item.prompt}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={item.prompt} label="Copy task prompt" />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function TradeSignalsPanel({
  items,
  subscribed,
  tab,
  busy,
  onTab,
  onStatus,
}: {
  items: TradeSignalJSON[];
  subscribed: boolean;
  tab: TradeSignalStatus;
  busy: string | null;
  onTab: (tab: TradeSignalStatus) => void;
  onStatus: (item: TradeSignalJSON, status: TradeSignalStatus, message: string) => Promise<void>;
}) {
  const counts = {
    pending: items.filter((item) => item.status === "pending").length,
    accepted: items.filter((item) => item.status === "accepted").length,
    rejected: items.filter((item) => item.status === "rejected").length,
    done: items.filter((item) => item.status === "done").length,
  };
  const visible = items.filter((item) => item.status === tab);
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <h2 className="font-display text-lg">Trade Signals</h2>
        <p className="text-xs text-mute">
          {subscribed ? "Ready tickets from the four desks. Place the Exness order yourself." : "Subscribe is off. New LiquidityPro signals are not saved."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-line px-4 py-3">
        {TRADE_TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`btn px-3 py-1.5 text-xs ${tab === item.key ? "btn-primary" : "btn-ghost"}`}
            onClick={() => onTab(item.key)}
          >
            {item.label} {counts[item.key]}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="px-5 py-8 text-sm text-mute">No {tab} trade signals.</p>
      ) : (
        <div className="grid items-stretch gap-3 p-3">
          {visible.map((item) => (
            <article key={item.id} className="flex h-full flex-col rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl">{item.symbol}</h3>
                  <p className="text-sm text-mute">
                    {item.timeframe} · {item.orderType} · Risk {item.risk}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${directionTone(item.direction)}`}>
                    {item.direction}
                  </span>
                  <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-semibold text-mute">
                    {categoryBadge(item.category)}
                  </span>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <TradeLevel label="Entry" value={item.entry} />
                <TradeLevel label="SL" value={item.sl} />
                <TradeLevel label="TP1" value={item.tp1} />
                <TradeLevel label="TP2" value={item.tp2} />
                <TradeLevel label="TP3" value={item.tp3} />
              </dl>
              {item.cancelIf ? (
                <p className="mt-3 text-sm text-mute">
                  <span className="font-medium text-ink">Cancel / invalidation:</span> {item.cancelIf}
                </p>
              ) : null}
              {item.notes ? <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{item.notes}</p> : null}
              {item.decidedAt ? <p className="mt-2 text-xs text-mute">Updated {formatStamp(item.decidedAt)}</p> : null}
              <div className="mt-auto flex flex-wrap gap-2 pt-3">
                {item.status === "pending" ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary px-3 py-1.5 text-xs"
                      disabled={busy === item.id}
                      onClick={() => onStatus(item, "accepted", "Trade accepted")}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger px-3 py-1.5 text-xs"
                      disabled={busy === item.id}
                      onClick={() => onStatus(item, "rejected", "Trade rejected")}
                    >
                      Reject
                    </button>
                  </>
                ) : null}
                {item.status === "accepted" ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary px-3 py-1.5 text-xs"
                      disabled={busy === item.id}
                      onClick={() => onStatus(item, "done", "Trade marked done")}
                    >
                      Mark Done
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost px-3 py-1.5 text-xs"
                      disabled={busy === item.id}
                      onClick={() => onStatus(item, "rejected", "Trade rejected")}
                    >
                      Reject
                    </button>
                  </>
                ) : null}
                {item.status === "rejected" || item.status === "done" ? (
                  <button
                    type="button"
                    className="btn btn-ghost px-3 py-1.5 text-xs"
                    disabled={busy === item.id}
                    onClick={() => onStatus(item, "pending", "Moved back to pending")}
                  >
                    Move to Pending
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function TradeLevel({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-lg bg-paper px-2 py-2">
      <dt className="text-[11px] text-mute">{label}</dt>
      <dd className="font-medium tabular-nums">{value || "—"}</dd>
    </div>
  );
}

function karachiDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function DemoOutreachPanel({
  items,
  today,
  busy,
  onToggle,
  onFollowUp,
  onDelete,
  onContact,
  onApproval,
}: {
  items: DemoOutreachJSON[];
  today: string;
  busy: string | null;
  onToggle: (item: DemoOutreachJSON) => Promise<void>;
  onFollowUp: (item: DemoOutreachJSON, action: "sent" | "close") => Promise<void>;
  onDelete: (item: DemoOutreachJSON) => Promise<void>;
  onContact: (item: DemoOutreachJSON, contactStatus: "FOUND" | "NOT_FOUND") => Promise<void>;
  onApproval: (item: DemoOutreachJSON, demoApproval: "NEEDS_APPROVAL" | "APPROVED" | "SKIPPED") => Promise<void>;
}) {
  const followUps = items.filter((item) => item.status === "DONE" && !item.followUpClosed && item.nextFollowUp && item.nextFollowUp <= today);
  const open = items.filter((item) => item.status !== "DONE");
  const waiting = items.filter((item) => item.status === "DONE" && !followUps.includes(item));
  const ordered = [...followUps, ...open, ...waiting];
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <h2 className="font-display text-2xl">Outreach</h2>
        <p className="text-sm text-mute">
          Target 10 new people today. Each white-label note has a subject, no link, and a 30-40% referral depending on the project type. Generic app types only. A demo is built only after you approve it.
        </p>
        <div className="mt-3 rounded-xl bg-paper px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">Partnership message</p>
          <p className="mt-2 text-sm font-medium">Subject: {partnershipSubject("Digital Glue")}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{partnershipMessage("Digital Glue", "Birmingham")}</p>
          <div className="mt-2">
            <CopyButton value={partnershipCopy("Digital Glue", "Birmingham")} label="Copy subject and message" />
          </div>
        </div>
      </div>
      {items.length === 0 ? <p className="px-5 py-8 text-sm text-mute">No outreach items yet. New people appear here with a ready message.</p> : null}
      <div className="grid items-stretch gap-4 p-5 lg:grid-cols-2">
        {ordered.map((item) => {
          const due = item.nextFollowUp ? followUpLabel(item.nextFollowUp, today) : null;
          const followUpDue = item.status === "DONE" && !item.followUpClosed && item.nextFollowUp && item.nextFollowUp <= today;
          return (
          <article key={item.id} className={`flex h-full flex-col rounded-2xl border p-4 ${item.status === "DONE" ? "border-line bg-paper/60" : "border-line bg-white"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-xl">{item.businessName}</h3>
                <p className="text-sm text-mute">{[item.businessArea, item.category].filter(Boolean).join(" · ")}</p>
                <p className="mt-1 text-xs font-medium text-pine">{item.bestTimeLabel}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${followUpDue ? "bg-clay-soft text-clay" : item.status === "DONE" ? "bg-pine-soft text-pine-dark" : "bg-gold-soft text-gold"}`}>
                  {followUpDue ? "Follow-up due" : item.status === "DONE" ? "Reached" : item.statusLabel}
                </span>
                {item.contactNotFound ? (
                  <span className="rounded-full bg-clay-soft px-2 py-0.5 text-[11px] font-semibold text-clay">Contact not found</span>
                ) : null}
                {item.demoApproval === "NEEDS_APPROVAL" ? (
                  <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold">Needs your approval</span>
                ) : null}
              </div>
            </div>
            {item.demoUrl ? (
              <a className="mt-2 inline-block text-sm font-medium text-pine hover:underline" href={item.demoUrl} target="_blank" rel="noreferrer">
                Open live demo
              </a>
            ) : item.demoApproval === "NEEDS_APPROVAL" ? (
              <p className="mt-2 text-sm text-gold">Waiting for your approval. No demo is built until you approve it.</p>
            ) : item.demoApproval === "APPROVED" ? (
              <p className="mt-2 text-sm text-pine">You approved a demo. It can be built now.</p>
            ) : item.demoApproval === "SKIPPED" ? (
              <p className="mt-2 text-sm text-mute">Demo skipped. Send the partnership message.</p>
            ) : (
              <p className="mt-2 text-sm text-mute">Ready to send. This card is the partnership message. A demo is not part of this send.</p>
            )}
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {item.contactPhone ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-mute">Phone / WhatsApp</dt>
                  <dd>{item.contactPhone}</dd>
                </div>
              ) : null}
              {item.contactEmail ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-mute">Email</dt>
                  <dd>{item.contactEmail}</dd>
                </div>
              ) : null}
              {!item.contactPhone && !item.contactEmail ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-mute">Contact</dt>
                  <dd>Contact not found</dd>
                </div>
              ) : null}
            </dl>
            <p className="mt-3 text-sm font-medium">Subject: {item.outreachSubject || partnershipSubject(item.businessName)}</p>
            <p className="mt-2 whitespace-pre-wrap rounded-xl bg-paper px-3 py-2 text-sm leading-6">
              {item.outreachMessage || partnershipMessage(item.businessName, item.businessArea)}
            </p>
            {item.status === "DONE" && item.followUpMessage && !item.followUpClosed ? (
              <div className="mt-3 rounded-xl border border-line px-3 py-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">
                  Follow-up {item.followUpCount > 0 ? `· sent ${item.followUpCount}` : ""} {due ? `· ${due.text}` : ""}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{item.followUpMessage}</p>
              </div>
            ) : null}
            {item.completedAt ? <p className="mt-2 text-xs text-mute">Reached {formatStamp(item.completedAt)}</p> : null}
            <div className="mt-auto flex flex-wrap gap-2 pt-3">
              <CopyButton value={`Subject: ${item.outreachSubject || partnershipSubject(item.businessName)}\n\n${item.outreachMessage || partnershipMessage(item.businessName, item.businessArea)}`} label="Copy subject and message" />
              {item.status === "DONE" && item.followUpMessage && !item.followUpClosed ? (
                <CopyButton value={item.followUpMessage} label="Copy Follow-up" />
              ) : null}
              {item.whatsappHref ? (
                <a className="btn btn-ghost px-3 py-1.5 text-xs" href={item.whatsappHref} target="_blank" rel="noreferrer">Open WhatsApp</a>
              ) : null}
              {item.phoneHref ? (
                <a className="btn btn-ghost px-3 py-1.5 text-xs" href={item.phoneHref}>Call</a>
              ) : null}
              {item.emailHref ? (
                <a className="btn btn-ghost px-3 py-1.5 text-xs" href={item.emailHref}>Email</a>
              ) : null}
              <button
                type="button"
                className="btn btn-ghost px-3 py-1.5 text-xs"
                disabled={busy === item.id}
                onClick={() => onContact(item, item.contactNotFound ? "FOUND" : "NOT_FOUND")}
              >
                {item.contactNotFound ? "Contact found" : "Contact not found"}
              </button>
              {item.demoApproval === "NEEDS_APPROVAL" ? (
                <>
                  <button type="button" className="btn btn-primary px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onApproval(item, "APPROVED")}>
                    Approve demo
                  </button>
                  <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onApproval(item, "SKIPPED")}>
                    Skip demo
                  </button>
                </>
              ) : item.demoApproval !== "APPROVED" ? (
                <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onApproval(item, "NEEDS_APPROVAL")}>
                  Needs my approval
                </button>
              ) : null}
              <button
                type="button"
                className={`btn px-4 py-2 text-sm ${item.status === "DONE" ? "btn-ghost" : "btn-primary"}`}
                disabled={busy === item.id}
                onClick={() => onToggle(item)}
              >
                {item.status === "DONE" ? "Mark pending" : "Mark Reached / Done"}
              </button>
              {followUpDue ? (
                <button type="button" className="btn btn-primary px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onFollowUp(item, "sent")}>
                  Follow-up sent
                </button>
              ) : null}
              {item.status === "DONE" && !item.followUpClosed ? (
                <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onFollowUp(item, "close")}>
                  Close follow-up
                </button>
              ) : null}
              <button type="button" className="btn btn-danger px-3 py-1.5 text-xs" disabled={busy === item.id} onClick={() => onDelete(item)}>
                Delete
              </button>
            </div>
          </article>
          );
        })}
      </div>
    </section>
  );
}

function copyLinkedInPost(content: string, hashtags: string | null) {
  const body = content.trim();
  const tags = (hashtags || "").trim();
  if (!tags) return body;
  if (body.includes(tags)) return body;
  return `${body}\n\n${tags}`;
}

function LinkedInImage({ src, alt, dateKey }: { src: string; alt: string; dateKey: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-line bg-paper">
      {failed ? (
        <p className="px-3 py-6 text-sm text-mute">The post image could not be previewed. Use Open or Download.</p>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          className="max-h-72 w-full object-contain bg-white"
          onError={() => setFailed(true)}
        />
      )}
      <div className="flex flex-wrap gap-2 px-3 py-2">
        <a className="btn btn-ghost px-3 py-1.5 text-xs" href={src} target="_blank" rel="noreferrer">
          Open
        </a>
        <a className="btn btn-ghost px-3 py-1.5 text-xs" href={src} download={`linkedin-${dateKey}`}>
          Download
        </a>
      </div>
    </div>
  );
}

function LinkedInHelper({
  data,
  busy,
  onDone,
  onPosted,
}: {
  data: FounderDashboardJSON;
  busy: string | null;
  onDone: (todo: FounderTodoJSON) => void;
  onPosted: () => Promise<void>;
}) {
  const todo = data.todos.find((item) => item.routineKey === "linkedin-post" && item.dueDate === data.today && item.status !== "DONE")
    ?? data.todos.find((item) => item.routineKey === "linkedin-post" && item.dueDate === data.today);
  const post = data.linkedin.post;
  return (
    <section className="card flex h-full flex-col p-5">
      <h2 className="font-display text-2xl">Daily LinkedIn Post</h2>
      <p className="mt-1 text-sm text-mute">
        {post ? "Copy today's ready post. It is written as you, one developer sharing a problem, a fix, and a checklist. Generic app types only." : "Today's post is prepared in your own voice, with generic app types only."}
      </p>
      <a className="btn btn-ghost mt-3 px-3 py-1.5 text-xs" href={data.linkedin.profileUrl} target="_blank" rel="noreferrer">
        Open LinkedIn
      </a>
      {post ? (
        <div className="mt-4 rounded-xl border border-line px-3 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium">{post.topic}</p>
              {post.competitorAngle ? <p className="mt-1 text-sm text-mute">{post.competitorAngle}</p> : null}
              {post.trendSource ? (
                <a className="mt-1 inline-block text-xs text-pine hover:underline" href={post.trendSource} target="_blank" rel="noreferrer">
                  Trend source
                </a>
              ) : null}
            </div>
            <CopyButton value={copyLinkedInPost(post.content, post.hashtags)} label="Copy Post" />
          </div>
          {post.imageUrl ? <LinkedInImage src={post.imageUrl} alt={post.topic} dateKey={post.dateKey} /> : null}
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{post.content}</p>
          {post.hashtags ? <p className="mt-3 text-sm font-medium text-pine">{post.hashtags}</p> : null}
          <p className="mt-2 text-xs text-mute">{post.status === "posted" ? "Posted" : "Draft"}</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.linkedin.ideas.map((idea) => (
            <li key={idea.title} className="rounded-xl border border-line px-3 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium">{idea.title}</p>
                <CopyButton value={idea.prompt} label="Copy prompt" />
              </div>
              <p className="mt-1 text-sm leading-6 text-mute">{idea.prompt}</p>
            </li>
          ))}
        </ul>
      )}
      {post ? (
        <button
          type="button"
          className="btn btn-primary mt-4"
          disabled={busy === "linkedin-posted" || post.status === "posted"}
          onClick={() => onPosted()}
        >
          {post.status === "posted" ? "Today's LinkedIn post is done" : "Mark Posted / Done"}
        </button>
      ) : todo ? (
        <button
          type="button"
          className="btn btn-primary mt-4"
          disabled={busy === todo.id || todo.status === "DONE"}
          onClick={() => onDone(todo)}
        >
          {todo.status === "DONE" ? "Today's LinkedIn post is done" : "Mark LinkedIn post done"}
        </button>
      ) : (
        <p className="mt-4 text-sm text-mute">Today&apos;s LinkedIn task will appear with the repeating daily list.</p>
      )}
    </section>
  );
}

function DailyTemplatesPanel({
  templates,
  form,
  editing,
  showForm,
  busy,
  onForm,
  onShowForm,
  onEdit,
  onCancel,
  onSave,
  onToggle,
  onDelete,
}: {
  templates: DailyTaskTemplateJSON[];
  form: typeof emptyTemplate;
  editing: string | null;
  showForm: boolean;
  busy: string | null;
  onForm: (form: typeof emptyTemplate) => void;
  onShowForm: (show: boolean) => void;
  onEdit: (template: DailyTaskTemplateJSON) => void;
  onCancel: () => void;
  onSave: (event: React.FormEvent) => Promise<void>;
  onToggle: (template: DailyTaskTemplateJSON) => Promise<void>;
  onDelete: (template: DailyTaskTemplateJSON) => Promise<void>;
}) {
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Manage Daily Repeating Tasks</h2>
          <p className="text-sm text-mute">These tasks are created automatically every Pakistan day. Pause one to skip it. Add a new daily item only if you need to.</p>
        </div>
        <button
          type="button"
          className="btn btn-ghost px-3 py-1.5 text-xs"
          onClick={() => {
            if (editing) onCancel();
            else onShowForm(!showForm);
          }}
        >
          {showForm || editing ? "Hide manual form" : "+ Add manually"}
        </button>
      </div>
      {showForm || editing ? (
      <form onSubmit={onSave} className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="md:col-span-2">
          <span className="label">Repeating task</span>
          <input className="field" value={form.title} onChange={(event) => onForm({ ...form, title: event.target.value })} required maxLength={240} />
        </label>
        <label className="md:col-span-2">
          <span className="label">Detail</span>
          <textarea className="field" rows={2} value={form.detail} onChange={(event) => onForm({ ...form, detail: event.target.value })} />
        </label>
        <label>
          <span className="label">Category</span>
          <select className="field" value={form.category} onChange={(event) => onForm({ ...form, category: event.target.value as TodoCategoryKey })}>
            {CATEGORIES.filter((item) => item.key && item.key !== "TRADING").map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Priority</span>
          <select className="field" value={form.priority} onChange={(event) => onForm({ ...form, priority: event.target.value as TodoPriorityKey })}>
            {PRIORITIES.filter((item) => item.key).map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Time</span>
          <input className="field" type="time" value={form.dueTime} onChange={(event) => onForm({ ...form, dueTime: event.target.value })} />
        </label>
        <div className="flex flex-wrap gap-2 md:col-span-2">
          <button className="btn btn-primary" disabled={busy === "template-save"}>{editing ? "Save repeating task" : "Add repeating task"}</button>
          {editing || showForm ? (
            <button type="button" className="btn btn-ghost" onClick={onCancel}>{editing ? "Cancel edit" : "Cancel"}</button>
          ) : null}
        </div>
      </form>
      ) : null}
      <ul className="mt-4 divide-y divide-line">
        {templates.map((template) => (
          <li key={template.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
            <div>
              <p className={`font-medium ${template.active ? "" : "text-mute"}`}>{template.title}</p>
              <p className="text-xs text-mute">
                {template.categoryLabel} · {template.priorityLabel} · {template.dueTime ? `${template.dueTime} PKT` : "No time"} · {template.active ? "Active" : "Paused"}
              </p>
              {template.detail ? <p className="mt-1 text-sm text-mute">{template.detail}</p> : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy === template.id} onClick={() => onToggle(template)}>
                {template.active ? "Pause" : "Resume"}
              </button>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => onEdit(template)}>Edit</button>
              <button type="button" className="btn btn-danger px-3 py-1.5 text-xs" disabled={busy === template.id} onClick={() => onDelete(template)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OutreachStatsCard({ data }: { data: FounderDashboardJSON }) {
  const stats = data.outreachStats;
  return (
    <section className="card flex h-full flex-col overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <h2 className="font-display text-2xl">Outreach Stats</h2>
        <p className="text-sm text-mute">
          Marketing Manager progress at a glance. Email and WhatsApp/phone outreach stay on their daily TODO queue.
        </p>
      </div>
      <div className="grid gap-3 p-5 sm:grid-cols-3">
        <Metric label="Total leads" value={stats.total} />
        <Metric label="Done / contacted" value={stats.done} />
        <Metric label="Not done / remaining" value={stats.remaining} />
      </div>
      <div className="grid gap-4 border-t border-line p-5 md:grid-cols-2">
        <ChannelStat
          title="Email"
          total={stats.email.total}
          done={stats.email.done}
          remaining={stats.email.remaining}
        />
        <ChannelStat
          title="Direct Contact (WhatsApp/Phone)"
          total={stats.directContact.total}
          done={stats.directContact.done}
          remaining={stats.directContact.remaining}
        />
      </div>
    </section>
  );
}

function ChannelStat({ title, total, done, remaining }: { title: string; total: number; done: number; remaining: number }) {
  return (
    <div className="rounded-2xl border border-line p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">{title}</p>
      <p className="mt-2 font-display text-3xl tabular-nums">{total}</p>
      <p className="mt-1 text-sm text-mute">{done} done · {remaining} not done</p>
    </div>
  );
}

function LinkedText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((part, index) =>
        /^https?:\/\//.test(part) ? (
          <a key={`${part}-${index}`} className="text-pine hover:underline" href={part} target="_blank" rel="noreferrer">
            {part.replace(/^https:\/\//, "")}
          </a>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </>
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
  const [showManual, setShowManual] = useState(false);
  const open = todos.filter((todo) => todo.status !== "DONE");
  const done = todos.filter((todo) => todo.status === "DONE");
  return (
    <section className="card flex h-full flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl">Trading todos</h2>
          <p className="mt-1 text-sm text-mute">Only trading work is added here. Review setups on the four desks, then place or trail the order yourself on Exness.</p>
        </div>
        <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => setShowManual((openForm) => !openForm)}>
          {showManual ? "Hide manual form" : "+ Add manually"}
        </button>
      </div>
      <div className="mt-4 rounded-2xl border border-line p-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">Where to review</p>
        <ul className="mt-2 space-y-2">
          {TRADING_REVIEW_LINKS.map((item) => (
            <li key={item.href}>
              <a className="text-sm font-medium text-pine hover:underline" href={item.href} target="_blank" rel="noreferrer">
                {item.label}
              </a>
              <p className="text-xs text-mute">{item.detail}</p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-mute">Ready tickets also land in Trade Signals below. Public desk prices are not Exness fills. Sat–Sun PKT the desks watch BTCUSD and ETHUSD only.</p>
      </div>
      {showManual ? (
      <form
        className="mt-4 flex gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const next = title.trim();
          if (!next) return;
          await onAdd(next);
          setTitle("");
          setShowManual(false);
        }}
      >
        <input className="field" placeholder="Add a trading task" value={title} onChange={(event) => setTitle(event.target.value)} />
        <button className="btn btn-primary shrink-0" disabled={busy === "trading-add"}>Add</button>
      </form>
      ) : null}
      <ul className="mt-4 space-y-2">
        {open.length === 0 ? <li className="text-sm text-mute">No open trading tasks.</li> : null}
        {open.map((todo) => (
          <li key={todo.id} className="flex items-start gap-2 rounded-xl border border-line px-3 py-2">
            <button type="button" className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-line bg-white" aria-label="Mark done" onClick={() => onToggle(todo)} />
            <div>
              <p className="text-sm font-medium">{todo.title}</p>
              {todo.carriedOver && todo.carriedFrom ? (
                <p className="text-xs text-clay">Carried over from {formatDateOnly(todo.carriedFrom)}</p>
              ) : null}
              {todo.detail ? <p className="text-xs text-mute"><LinkedText text={todo.detail} /></p> : null}
            </div>
          </li>
        ))}
      </ul>
      {done.length ? (
        <ul className="mt-3 space-y-2">
          {done.map((todo) => (
            <li key={todo.id} className="flex items-start gap-2 rounded-xl border border-line bg-paper/60 px-3 py-2">
              <button type="button" className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-pine bg-pine" aria-label="Reopen" onClick={() => onToggle(todo)} />
              <div>
                <p className="text-sm font-medium text-mute line-through">{todo.title}</p>
                {todo.detail ? <p className="text-xs text-mute"><LinkedText text={todo.detail} /></p> : null}
              </div>
            </li>
          ))}
        </ul>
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
  const developer = person.reportKind === "developer";
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl">{person.name}</h3>
          <p className="text-sm text-mute">
            {developer ? "Developer work report" : "Outreach performance"} · {person.email}
          </p>
        </div>
      </div>
      <div className={`mt-4 grid gap-3 ${days.length === 2 ? "lg:grid-cols-2" : ""}`}>
        {days.map((day) => (
          developer ? (
            <DeveloperDayCard
              key={day.date}
              title={day.date === today ? "Today's Work Report" : "Previous Working Day Work Report"}
              day={day}
              reviewedBusy={busy === `review:${person.id}:${day.date}`}
              onReview={() => onReview(person.id, day.date)}
            />
          ) : (
            <OutreachDayCard
              key={day.date}
              title={day.date === today ? "Today" : "Previous working day"}
              day={day}
              reviewedBusy={busy === `review:${person.id}:${day.date}`}
              onReview={() => onReview(person.id, day.date)}
            />
          )
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-line p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">
          {developer ? `Add Action / Next Task for ${person.name}` : `My Actions for ${person.name}`}
        </p>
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
            placeholder={developer ? `Add a next task for ${person.name}` : `Add an action for ${person.name}`}
            value={action}
            onChange={(event) => setAction(event.target.value)}
          />
          <button className="btn btn-primary shrink-0" disabled={busy === `action:${person.id}`}>
            {developer ? "Add next task" : "Add action"}
          </button>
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

function ReviewControls({
  day,
  reviewedBusy,
  onReview,
}: {
  day: DayMetricsJSON;
  reviewedBusy: boolean;
  onReview: () => void;
}) {
  return day.reviewed ? (
    <span className="rounded-full bg-pine-soft px-2 py-0.5 text-[11px] font-semibold text-pine-dark">Reviewed</span>
  ) : (
    <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={reviewedBusy} onClick={onReview}>
      Mark Reviewed
    </button>
  );
}

function AttendanceLine({ day }: { day: DayMetricsJSON }) {
  return (
    <p className="mt-3 text-xs text-mute">
      {day.checkedIn
        ? `Checked in${day.checkInAt ? ` ${formatStamp(day.checkInAt)}` : ""}${day.checkOutAt ? ` · out ${formatStamp(day.checkOutAt)}` : ""}${day.hoursLabel ? ` · ${day.hoursLabel}` : ""}`
        : "No attendance check-in"}
    </p>
  );
}

function DeveloperDayCard({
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
        <ReviewControls day={day} reviewedBusy={reviewedBusy} onReview={onReview} />
      </div>
      <AttendanceLine day={day} />
      <div className="mt-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">Work report</p>
        {day.reports.length === 0 ? <p className="mt-1 text-sm text-mute">No daily report filed.</p> : null}
        {day.reports.map((report) => (
          <div key={report.id} className="mt-2 rounded-xl bg-paper px-3 py-3">
            {report.projectName ? <p className="text-xs text-mute">{report.projectName}</p> : null}
            {report.body ? <p className="whitespace-pre-wrap text-sm leading-6">{report.body}</p> : <p className="text-sm text-mute">Voice note only.</p>}
            {report.hasVoice ? <audio controls preload="none" src={`/api/work/${report.id}/voice`} className="mt-2 w-full" /> : null}
            <p className="mt-2 text-xs text-mute">Updated {formatStamp(report.updatedAt)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function OutreachDayCard({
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
        <ReviewControls day={day} reviewedBusy={reviewedBusy} onReview={onReview} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <Metric label="Leads contacted" value={day.leadsContacted} />
        <Metric label="Replies" value={day.replies} />
        <Metric label="Proposals sent" value={day.proposals} />
        <Metric label="Won deals" value={day.won} />
        <Metric label="Overdue follow-ups" value={day.overdueFollowUps} />
        <Metric label="Updates" value={day.activityCount} />
      </dl>
      <AttendanceLine day={day} />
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
