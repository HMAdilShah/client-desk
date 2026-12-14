"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { karachiDate } from "@/lib/dates";
import { useCurrentUser } from "./Shell";
import { WorkReports } from "./WorkReports";
import { Skeleton } from "./ui";

type Row = {
  id: string;
  name: string;
  role: string;
  receivesNewLeads: boolean;
  openLeads: number;
  newThisMonth: number;
  outreach: number;
  contacted: number;
  replies: number;
  won: number;
};

export function ReportView() {
  const me = useCurrentUser();
  const leads = me.role === "ADMIN" || me.duty === "OUTREACH";
  const [month, setMonth] = useState(karachiDate().slice(0, 7));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setRows(null);
    api<{ people: Row[] }>(`/api/report?month=${month}`)
      .then((data) => setRows(data.people))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the report"));
  }, [month]);

  return (
    <div data-testid="report" className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-mute">
            {me.role === "ADMIN"
              ? "File your own day. You also see every person's reports, attendance, and lead numbers."
              : leads
                ? "File the day's work and review your own lead numbers."
                : "File what you did on each assigned project. You only see your own reports."}
          </p>
        </div>
        {leads ? <label>
          <span className="label">Month</span>
          <input className="field" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        </label> : null}
      </div>
      <div className="mt-5">
        <WorkReports />
      </div>
      {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}
      {!rows && !error ? <Skeleton className="mt-6 h-48" /> : null}
      {leads && rows ? (
        <div className="card mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-mute">
              <tr>
                {["Person", "Open leads", "New this month", "Outreach", "Contacted", "Replies", "Won"].map((label) => (
                  <th key={label} className="px-4 py-3 font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line/80 last:border-0">
                  <td className="px-4 py-3 font-medium">
                    {row.name}
                    {row.receivesNewLeads ? <span className="ml-2 text-xs font-semibold text-pine">New leads</span> : null}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{row.openLeads}</td>
                  <td className="px-4 py-3 tabular-nums">{row.newThisMonth}</td>
                  <td className="px-4 py-3 tabular-nums">{row.outreach}</td>
                  <td className="px-4 py-3 tabular-nums">{row.contacted}</td>
                  <td className="px-4 py-3 tabular-nums">{row.replies}</td>
                  <td className="px-4 py-3 tabular-nums">{row.won}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
