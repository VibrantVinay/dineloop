"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, UtensilsCrossed, Users } from "lucide-react";
import { Badge, BrandLogo, Button, Card } from "@/components/ui";
import { formatInr } from "@/lib/utils";

interface OrderRow {
  id: string;
  orderNumber: string;
  tableOrRoomLabel: string;
  customerName: string;
  status: string;
  totalPaise: number;
  items: Array<{ id: string; nameSnapshot: string; quantity: number }>;
}

interface WaitlistRow {
  id: string;
  guestName: string;
  partySize: number;
  status: string;
  estimatedWaitMins: number;
}

export default function StaffOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistRow[]>([]);

  async function load() {
    const res = await fetch("/api/staff/orders");
    if (res.ok) {
      const d = (await res.json()) as { orders: OrderRow[]; waitlist: WaitlistRow[] };
      setOrders(d.orders);
      setWaitlist(d.waitlist);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function updateStatus(kind: "order" | "waitlist", id: string, status: string) {
    await fetch("/api/staff/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, status }),
    });
    void load();
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo size="sm" />
          <Link href="/app" className="text-xs font-medium text-[#635D53] hover:text-[#17181C] inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </Link>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h1 className="font-display text-2xl font-semibold flex items-center gap-2">
              <UtensilsCrossed className="w-5 h-5 text-[#B88B32]" /> Kitchen Order Queue
            </h1>
            {orders.length === 0 ? (
              <Card className="p-6 text-sm text-[#635D53]">No active orders right now. Sign in as Owner/Cashier to view.</Card>
            ) : (
              orders.map((o) => (
                <Card key={o.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold">{o.orderNumber}</span>
                      <Badge variant={o.status === "COMPLETED" ? "teal" : "gold"}>{o.status}</Badge>
                      <span className="text-xs text-[#635D53]">{o.tableOrRoomLabel}</span>
                    </div>
                    <p className="text-xs text-[#5D574D] mt-1">
                      {o.items.map((i) => `${i.quantity}× ${i.nameSnapshot}`).join(", ")}
                    </p>
                    <p className="text-sm font-semibold mt-1 tabular-nums">{formatInr(o.totalPaise)}</p>
                  </div>
                  <div className="flex gap-2">
                    {o.status !== "PREPARING" && o.status !== "COMPLETED" && (
                      <Button size="sm" variant="outline" onClick={() => void updateStatus("order", o.id, "PREPARING")}>
                        Start Prep
                      </Button>
                    )}
                    {o.status !== "COMPLETED" && (
                      <Button size="sm" variant="teal" onClick={() => void updateStatus("order", o.id, "COMPLETED")}>
                        Mark Ready
                      </Button>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <Users className="w-5 h-5 text-[#1D7A6E]" /> Waitlist
            </h2>
            {waitlist.map((w) => (
              <Card key={w.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-sm">{w.guestName}</p>
                  <Badge variant={w.status === "SEATED" ? "teal" : "gold"}>{w.status}</Badge>
                </div>
                <p className="text-xs text-[#635D53]">Party of {w.partySize} · ~{w.estimatedWaitMins} min wait</p>
                {w.status === "WAITING" && (
                  <Button size="sm" variant="outline" className="w-full" onClick={() => void updateStatus("waitlist", w.id, "SEATED")}>
                    Mark Seated
                  </Button>
                )}
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
