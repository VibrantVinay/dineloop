"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Hotel } from "lucide-react";
import { Badge, BrandLogo, Button, Card } from "@/components/ui";

interface Ticket {
  id: string;
  type: string;
  roomLabel?: string | null;
  guestName?: string | null;
  message: string;
  status: string;
  assignedTo?: string | null;
}

export default function HousekeepingBoardPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);

  async function load() {
    const res = await fetch("/api/staff/housekeeping");
    if (res.ok) {
      const d = (await res.json()) as { requests: Ticket[] };
      setTickets(d.requests);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function move(id: string, status: string) {
    await fetch("/api/staff/housekeeping", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    void load();
  }

  const cols: Array<{ key: string; label: string }> = [
    { key: "NEW", label: "New Requests" },
    { key: "ASSIGNED", label: "Assigned / Active" },
    { key: "DONE", label: "Completed" },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span className="text-xs text-[#635D53] hidden sm:inline">Housekeeping &amp; Concierge Board</span>
          </div>
          <Link href="/app/hotel" className="text-xs font-medium text-[#635D53] hover:text-[#17181C] inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Hotel Suite
          </Link>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-semibold flex items-center gap-2">
          <Hotel className="w-6 h-6 text-[#B88B32]" /> Service Ticket Board
        </h1>

        <div className="grid md:grid-cols-3 gap-5">
          {cols.map((c) => {
            const list = tickets.filter((t) =>
              c.key === "ASSIGNED"
                ? t.status === "ASSIGNED" || t.status === "IN_PROGRESS"
                : t.status === c.key
            );
            return (
              <div key={c.key} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-[#4E4940]">{c.label}</h2>
                  <Badge variant="neutral">{list.length}</Badge>
                </div>
                {list.map((t) => (
                  <Card key={t.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <Badge variant={t.type === "BANQUET_LEAD" ? "gold" : "teal"}>
                        {t.type.replace("_", " ")}
                      </Badge>
                      {t.roomLabel && <span className="text-xs font-semibold">Room {t.roomLabel}</span>}
                    </div>
                    <p className="text-xs text-[#4A453C]">{t.message}</p>
                    {t.guestName && <p className="text-[11px] text-[#7A7265]">Guest: {t.guestName}</p>}
                    <div className="flex gap-2 pt-1">
                      {c.key === "NEW" && (
                        <Button size="sm" variant="outline" className="w-full" onClick={() => void move(t.id, "ASSIGNED")}>
                          Assign
                        </Button>
                      )}
                      {c.key !== "DONE" && (
                        <Button size="sm" variant="teal" className="w-full" onClick={() => void move(t.id, "DONE")}>
                          Done
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
                {list.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-[#DDD4BE] p-5 text-center text-xs text-[#8A8275]">
                    No tickets here
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
