"use client";

import { useState } from "react";
import { priorityTone, statusTone } from "@/lib/labels";

export function StatusPill({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusTone(status)}`}>{status}</span>;
}

export function PriorityPill({ priority }: { priority: string }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${priorityTone(priority)}`}>{priority}</span>;
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [text, setText] = useState(label);
  return (
    <button
      type="button"
      className="btn btn-ghost px-2.5 py-1 text-xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setText("Copied");
        } catch {
          setText("Could not copy");
        }
        window.setTimeout(() => setText(label), 1400);
      }}
    >
      {text}
    </button>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-paper shadow-card md:bottom-6">
      {message}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#e7e1d6] ${className}`} />;
}

export function DueChip({ tone, text }: { tone: string; text: string }) {
  return <span className={`due-${tone} inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold`}>{text}</span>;
}
