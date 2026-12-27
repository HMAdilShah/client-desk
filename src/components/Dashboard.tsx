"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { followUpLabel, formatDateOnly, formatStamp } from "@/lib/dates";
import { PIPELINE, STATUS_LABEL, statusTone } from "@/lib/labels";
import type { DashboardJSON, OutreachQueueLeadJSON } from "@/lib/types";
import { useCurrentUser } from "./Shell";
import { AttendanceStrip } from "./AttendanceView";
import { Approvals } from "./Approvals";
import { DueChip, PriorityPill, Skeleton, Toast } from "./ui";

export function Dashboard() {
  const me = useCurrentUser();
  const [data, setData] = useState<DashboardJSON | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const next = await api<DashboardJSON>("/api/dashboard");
    setData(next);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load"));
  }, []);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  }

  async function act(id: string, action: "contacted" | "reply" | "snooze" | "no_response") {
    setBusy(`${id}:${action}`);
    try {
      await api(`/api/leads/${id}/actions`, { method: "POST", body: JSON.stringify({ action }) });
      await load();
      const labels = { contacted: "Marked contacted", reply: "Reply logged", snooze: "Snoozed 3 days", no_response: "Marked no response" };
      notify(labels[action]);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update");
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
        <div className="grid gap-3 sm:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  const leadsDesk = me.role === "ADMIN" || me.duty === "OUTREACH";
  const stages = PIPELINE.map((key) => STATUS_LABEL[key]);
  const max = Math.max(...stages.map((stage) => data.counts[stage] || 0), 1);
  const closed = (data.counts.Won || 0) + (data.counts.Lost || 0) + (data.counts["No response"] || 0) + (data.counts["Not a fit"] || 0);
  const overdueItems = data.followUps.filter((item) => item.nextFollowUp < data.today);
  const todayItems = data.followUps.filter((item) => item.nextFollowUp === data.today);

  return (
    <div data-testid="dashboard" className="mx-auto max-w-6xl">
      <header className="mb-6">
        <p className="text-sm text-mute">{data.dateLabel}</p>
        <h1 className="font-display text-4xl tracking-tight">{data.greeting}</h1>
      </header>
      {me.role === "ADMIN" ? (
        <Link href="/founder" className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-5 transition hover:-translate-y-0.5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">Founder</p>
            <h2 className="font-display text-2xl">My Dashboard</h2>
            <p className="mt-1 text-sm text-mute">Todos, Azam’s report, team actions, outreach, and trading.</p>
          </div>
          <span className="btn btn-primary">Open My Dashboard</span>
        </Link>
      ) : null}
      <AttendanceStrip />
      {me.role === "ADMIN" ? <Approvals /> : null}

      {leadsDesk ? <>
      <OutreachTodoQueue data={data} busy={busy} onAct={act} />

      <section data-testid="followups" className="card mt-4 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-2xl">Follow-ups due</h2>
            <p className="text-sm text-mute">
              {data.dueToday} due today · {data.overdue} overdue
            </p>
          </div>
          <Link href="/leads?due=today" className="text-sm font-medium text-pine">
            Open in leads
          </Link>
        </div>
        {data.followUps.length === 0 ? (
          <p className="px-5 py-8 text-sm text-mute">Nothing due today. Later follow-ups are on the leads board.</p>
        ) : (
          <div className="max-h-[34rem] divide-y divide-line overflow-auto">
            {overdueItems.length ? <Group label="Overdue" items={overdueItems} today={data.today} busy={busy} onAct={act} /> : null}
            {todayItems.length ? <Group label="Due today" items={todayItems} today={data.today} busy={busy} onAct={act} /> : null}
          </div>
        )}
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat href="/leads?due=today" label="Due today" value={data.dueToday} hint="Still open" />
        <Stat href="/leads?due=overdue" label="Overdue" value={data.overdue} hint="Needs a nudge" tone="clay" />
        <Stat href="/leads?added=today" label="New leads today" value={data.newToday} hint="Added in Pakistan today" />
        <Stat href="/leads?status=Replied" label="Replies waiting" value={data.replies} hint="Status is Replied" tone="pine" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-3">
          <h2 className="font-display text-2xl">Pipeline</h2>
          <p className="mt-1 text-sm text-mute">Where leads sit right now.</p>
          <div className="mt-5 space-y-3">
            {stages.map((stage) => {
              const count = data.counts[stage] || 0;
              return (
                <div key={stage}>
                  <div className="mb-1 flex items-baseline justify-between text-sm">
                    <span>{stage}</span>
                    <span className="font-medium tabular-nums">{count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#efeae1]">
                    <div className="h-full rounded-full bg-pine" style={{ width: `${Math.max(count ? 6 : 0, (count / max) * 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-mute">
            {closed === 0 ? "No closed leads yet." : `Won ${data.counts.Won || 0} of ${closed} closed.`} Lost {data.counts.Lost || 0} · No response {data.counts["No response"] || 0} · Not a fit {data.counts["Not a fit"] || 0}
          </p>
        </div>
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-display text-2xl">This week</h2>
          <p className="mt-1 text-sm text-mute">{data.weekActivity} updates since Monday, imports aside.</p>
          <ul className="mt-4 space-y-3">
            {data.byPerson.map((person) => (
              <li key={person.id} className="rounded-xl border border-line px-3 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{person.name}</p>
                  <p className="font-display text-2xl leading-none tabular-nums">{person.count}</p>
                </div>
                <p className="mt-1 text-xs text-mute">{person.role === "ADMIN" ? "Admin" : "Member"}</p>
                {person.latest ? (
                  <p className="mt-2 line-clamp-2 text-sm text-ink/80">
                    {person.latest.body.split("\n")[0]}
                    <span className="text-mute"> · {formatStamp(person.latest.at)}</span>
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-mute">No outreach logged yet.</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-4 card p-5">
        <h2 className="font-display text-2xl">By status</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries(data.counts).map(([status, count]) => (
            <Link key={status} href={`/leads?status=${encodeURIComponent(status)}`} className={`rounded-full px-3 py-1.5 text-sm font-medium ${statusTone(status)}`}>
              {status} <span className="tabular-nums">{count}</span>
            </Link>
          ))}
        </div>
      </section>
      </> : null}
      <Toast message={toast} />
      <p className="sr-only">{formatDateOnly(data.today)}</p>
    </div>
  );
}

function OutreachTodoQueue({
  data,
  busy,
  onAct,
}: {
  data: DashboardJSON;
  busy: string | null;
  onAct: (id: string, action: "contacted" | "reply" | "snooze" | "no_response") => void;
}) {
  const queue = data.outreachQueue || { email: [], directContact: [], followUps: [] };
  return (
    <section data-testid="outreach-todo-queue" className="card overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <h2 className="font-display text-2xl">Today&apos;s outreach TODO</h2>
        <p className="text-sm text-mute">
          Email leads and WhatsApp/phone leads that still need a first contact or a follow-up. Work the list, then mark contacted.
        </p>
      </div>
      <QueueGroup
        label={`Email leads · ${queue.email.length}`}
        items={queue.email}
        empty="No email leads waiting."
        busy={busy}
        onAct={onAct}
      />
      <QueueGroup
        label={`Direct contact (WhatsApp/Phone) · ${queue.directContact.length}`}
        items={queue.directContact}
        empty="No WhatsApp or phone leads waiting."
        busy={busy}
        onAct={onAct}
      />
      <QueueGroup
        label={`Follow-ups due · ${queue.followUps.length}`}
        items={queue.followUps}
        empty="No follow-ups due with a direct contact."
        busy={busy}
        onAct={onAct}
      />
    </section>
  );
}

function QueueGroup({
  label,
  items,
  empty,
  busy,
  onAct,
}: {
  label: string;
  items: OutreachQueueLeadJSON[];
  empty: string;
  busy: string | null;
  onAct: (id: string, action: "contacted" | "reply" | "snooze" | "no_response") => void;
}) {
  return (
    <div className="border-b border-line last:border-b-0">
      <p className="bg-paper/80 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">{label}</p>
      {items.length === 0 ? <p className="px-5 py-4 text-sm text-mute">{empty}</p> : null}
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={`${label}:${item.id}`} className="px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/leads?lead=${item.id}`} className="font-medium hover:text-pine">
                {item.clientName}
              </Link>
              <PriorityPill priority={item.priority} />
              <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-semibold text-mute">
                {item.reason === "follow_up" ? "Follow-up" : "To contact"}
              </span>
            </div>
            <p className="mt-1 text-xs text-mute">
              {[item.company && item.company !== item.clientName ? item.company : "", item.location, item.email, item.whatsapp || item.phone]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {item.need ? <p className="mt-1 line-clamp-2 text-sm text-mute">{item.need}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {item.emailHref ? (
                <a className="btn btn-primary px-3 py-1.5 text-xs" href={item.emailHref}>Email</a>
              ) : null}
              {item.whatsappHref ? (
                <a className="btn btn-primary px-3 py-1.5 text-xs" href={item.whatsappHref} target="_blank" rel="noreferrer">WhatsApp</a>
              ) : null}
              {item.phoneHref ? (
                <a className="btn btn-ghost px-3 py-1.5 text-xs" href={item.phoneHref}>Call</a>
              ) : null}
              <Action label="Contacted" disabled={busy === `${item.id}:contacted`} onClick={() => onAct(item.id, "contacted")} />
              <Link href={`/leads?lead=${item.id}`} className="btn btn-ghost px-3 py-1.5 text-xs">Open lead</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ href, label, value, hint, tone = "ink" }: { href: string; label: string; value: number; hint: string; tone?: "ink" | "clay" | "pine" }) {
  const color = tone === "clay" ? "text-clay" : tone === "pine" ? "text-pine" : "text-ink";
  return (
    <Link href={href} className="card block p-4 transition hover:-translate-y-0.5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">{label}</p>
      <p className={`mt-2 font-display text-4xl tabular-nums ${color}`}>{value}</p>
      <p className="mt-1 text-sm text-mute">{hint}</p>
    </Link>
  );
}

function Group({
  label,
  items,
  today,
  busy,
  onAct,
}: {
  label: string;
  items: DashboardJSON["followUps"];
  today: string;
  busy: string | null;
  onAct: (id: string, action: "contacted" | "reply" | "snooze" | "no_response") => void;
}) {
  return (
    <div>
      <p className="bg-paper/80 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">{label}</p>
      <ul>
        {items.map((item) => {
          const due = followUpLabel(item.nextFollowUp, today);
          return (
            <li key={item.id} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/leads?lead=${item.id}`} className="font-medium hover:text-pine">
                      {item.clientName}
                    </Link>
                    <PriorityPill priority={item.priority} />
                    <DueChip tone={due.tone} text={due.text} />
                    {!item.hasDirectContact ? (
                      <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold">No direct contact yet</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-mute">
                    {[item.company && item.company !== item.clientName ? item.company : "", item.location, item.assignee ? `Assigned to ${item.assignee}` : "Unassigned"]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Action label="Contacted" disabled={busy === `${item.id}:contacted`} onClick={() => onAct(item.id, "contacted")} />
                <Action label="Log reply" disabled={busy === `${item.id}:reply`} onClick={() => onAct(item.id, "reply")} />
                <Action label="Snooze 3d" disabled={busy === `${item.id}:snooze`} onClick={() => onAct(item.id, "snooze")} />
                <Action label="No response" disabled={busy === `${item.id}:no_response`} onClick={() => onAct(item.id, "no_response")} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Action({ label, onClick, disabled }: { label: string; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={onClick} disabled={disabled}>
      {label}
    </button>
  );
}
