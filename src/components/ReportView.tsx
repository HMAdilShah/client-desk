"use client";

import { useState } from "react";
import { karachiDate } from "@/lib/dates";
import { WorkReports } from "./WorkReports";

export function ReportView() {
  const [month, setMonth] = useState(karachiDate().slice(0, 7));

  return (
    <div data-testid="report" className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl tracking-tight">Reports</h1>
        <label>
          <span className="label">Month</span>
          <input className="field" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        </label>
      </div>
      <div className="mt-5">
        <WorkReports month={month} />
      </div>
    </div>
  );
}
