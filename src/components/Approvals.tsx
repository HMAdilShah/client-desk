"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";

type Order = { id: string; title: string; detail: string; assigneeName: string; status: string };

export function Approvals() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ orders: Order[] }>("/api/approvals");
    setOrders(data.orders);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load approvals"));
  }, []);

  async function decide(id: string, status: "APPROVED" | "DECLINED") {
    setError("");
    try {
      const data = await api<{ orders: Order[] }>("/api/approvals", {
        method: "PATCH",
        body: JSON.stringify({ id, status }),
      });
      setOrders(data.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update that");
    }
  }

  const pending = (orders || []).filter((order) => order.status === "PENDING");

  return (
    <section className="card mb-4 p-5">
      <h2 className="font-display text-2xl">Approvals</h2>
      <p className="mt-1 text-sm text-mute">
        Work proposed for the team waits here. It is not assigned until you approve it.
      </p>
      {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
      {orders && pending.length === 0 ? <p className="mt-3 text-sm text-mute">Nothing is waiting for approval.</p> : null}
      <ul className="mt-3 space-y-3">
        {pending.map((order) => (
          <li key={order.id} className="rounded-2xl border border-line p-4">
            <p className="font-medium">{order.title}</p>
            {order.assigneeName ? <p className="text-sm text-mute">For {order.assigneeName}</p> : null}
            {order.detail ? <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{order.detail}</p> : null}
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-primary px-3 py-1.5 text-xs" onClick={() => decide(order.id, "APPROVED")}>Approve</button>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => decide(order.id, "DECLINED")}>Decline</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
