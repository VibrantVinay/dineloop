"use client";

import React, { useEffect, useState } from "react";
import { MessageCircle, Ban, CheckCheck } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { formatInr, formatIstDateTime } from "@/lib/utils";

interface SandboxMsg {
  id: string;
  guestId?: string | null;
  guestName: string;
  guestOptedIn: boolean;
  recipientMasked: string;
  channel: string;
  routeCategory: string;
  dltHeaderType?: string | null;
  status: string;
  estimatedCostPaise: number;
  renderedBody: string;
  createdAt: string;
  whatsAppDeepLink?: string | null;
}

export default function SandboxInboxPage() {
  const [messages, setMessages] = useState<SandboxMsg[]>([]);

  async function load() {
    const res = await fetch("/api/app/messaging/sandbox");
    if (res.ok) {
      const d = (await res.json()) as { messages: SandboxMsg[] };
      setMessages(d.messages);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function setStatus(id: string, status: "DELIVERED" | "READ" | "FAILED") {
    await fetch("/api/app/messaging/sandbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    void load();
  }

  async function simulateStop(guestId: string) {
    await fetch("/api/app/messaging/sandbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guestId }),
    });
    void load();
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Live Delivery Inspector"
        title="WhatsApp & SMS Sandbox Inbox"
        description="Inspect every outbound message rendered from your database, test STOP opt-outs, or tap Send via WhatsApp to dispatch directly using wa.me links."
      />

      <div className="space-y-4">
        {messages.map((m) => (
          <Card key={m.id} className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-sm">{m.guestName}</span>
                <span className="text-xs text-[#7A7265] tabular-nums">{m.recipientMasked}</span>
                <Badge variant="gold">{m.channel}</Badge>
                <Badge variant={m.routeCategory === "UTILITY" ? "teal" : "neutral"}>
                  {m.routeCategory} {m.dltHeaderType === "PROMO" ? "(-P)" : m.dltHeaderType === "TRANSACTIONAL" ? "(-T)" : ""}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#7A7265] tabular-nums">{formatInr(m.estimatedCostPaise, true)}</span>
                <Badge variant={m.status === "READ" || m.status === "DELIVERED" ? "teal" : m.status.startsWith("SKIPPED") ? "coral" : "neutral"}>
                  {m.status}
                </Badge>
              </div>
            </div>

            <div className="rounded-2xl rounded-tl-sm bg-[#FAF7F2] border border-[#E6DEC8] p-4 text-sm text-[#17181C] leading-relaxed">
              {m.renderedBody}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#8A8275]">{formatIstDateTime(m.createdAt)} IST</span>
              <div className="flex flex-wrap gap-2">
                {m.whatsAppDeepLink && (
                  <a href={m.whatsAppDeepLink} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="teal">
                      <MessageCircle className="w-3.5 h-3.5" /> Send via WhatsApp
                    </Button>
                  </a>
                )}
                <Button size="sm" variant="outline" onClick={() => void setStatus(m.id, "READ")}>
                  <CheckCheck className="w-3.5 h-3.5" /> Mark Read
                </Button>
                {m.guestId && m.guestOptedIn && (
                  <Button size="sm" variant="ghost" className="text-[#A84336]" onClick={() => void simulateStop(m.guestId!)}>
                    <Ban className="w-3.5 h-3.5" /> Simulate STOP
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </DashboardShell>
  );
}
