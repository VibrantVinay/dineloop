"use client";

import React, { useEffect, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, Input, PageHeader, Select } from "@/components/ui";
import { formatInr } from "@/lib/utils";

interface CampaignPayload {
  campaigns: Array<{ id: string; name: string; channel: string; status: string; statsJson: Record<string, number> }>;
  templates: Array<{ id: string; name: string; channel: string; bodyText: string; festivalTag?: string | null }>;
  optedInBySegment: Record<string, number>;
  walletBalancePaise: number;
}

export default function CampaignsPage() {
  const [data, setData] = useState<CampaignPayload | null>(null);
  const [name, setName] = useState("");
  const [segment, setSegment] = useState("ALL");
  const [channel, setChannel] = useState<"WHATSAPP" | "SMS">("WHATSAPP");
  const [customBody, setCustomBody] = useState("Hi {{name}}! Enjoy a special chef's treat at {{venue}} this week with code {{code}}. Reply STOP to opt out.");
  const [notice, setNotice] = useState("");

  async function load() {
    const res = await fetch("/api/app/campaigns");
    if (res.ok) setData((await res.json()) as CampaignPayload);
  }

  useEffect(() => {
    void load();
  }, []);

  const estAudience =
    segment === "ALL"
      ? Object.values(data?.optedInBySegment ?? {}).reduce((a, b) => a + b, 0)
      : data?.optedInBySegment[segment] ?? 0;
  const estCostPaise = estAudience * (channel === "WHATSAPP" ? 88 : 22);

  async function launch(sendNow: boolean) {
    setNotice("");
    const res = await fetch("/api/app/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, segment, channel, customBody, sendNow }),
    });
    const d = (await res.json()) as { error?: string; audienceCount?: number };
    if (res.ok) {
      setNotice(sendNow ? `Dispatched to ${d.audienceCount} opted-in guests (with cap & DLT guards). View in WhatsApp/SMS Sandbox!` : "Campaign saved as draft.");
      setName("");
      void load();
    } else {
      setNotice(d.error || "Failed to save campaign");
    }
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Lifecycle & Festival Drops"
        title="Campaign Builder"
        description="Target opted-in guests by RFM segment with Indian festival presets, live variable preview, and cost estimator before sending."
      />

      {notice && (
        <div className="mb-5 rounded-xl bg-[#E8F4F2] border border-[#BFE0DA] px-4 py-3 text-xs text-[#156056]">
          {notice}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 mb-6">
        <Card className="lg:col-span-7 p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold">Compose Broadcast</h2>
          <Input placeholder="Campaign Name (e.g. Onam Sadhya Pre-Order)" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid sm:grid-cols-2 gap-3">
            <Select value={segment} onChange={(e) => setSegment(e.target.value)}>
              <option value="ALL">All Opted-In Guests</option>
              <option value="CHAMPION">CHAMPION (VIP Regulars)</option>
              <option value="LOYAL">LOYAL</option>
              <option value="NEW_ONE_TIMER">NEW / 1-TIMER</option>
              <option value="AT_RISK">AT RISK (30–59d)</option>
              <option value="DORMANT">DORMANT (60d+)</option>
            </Select>
            <Select value={channel} onChange={(e) => setChannel(e.target.value as "WHATSAPP" | "SMS")}>
              <option value="WHATSAPP">WhatsApp Marketing (₹0.88/msg)</option>
              <option value="SMS">TRAI DLT Promo SMS -P (₹0.22/msg)</option>
            </Select>
          </div>
          <textarea
            rows={4}
            value={customBody}
            onChange={(e) => setCustomBody(e.target.value)}
            className="w-full rounded-xl border border-[#DDD4BE] bg-[#FAF7F2] p-3 text-sm focus:outline-none focus:border-[#B88B32]"
          />
          <div className="rounded-xl bg-[#FBF4E4] border border-[#E8D5A8] px-4 py-3 text-xs text-[#7E5D1A] flex flex-wrap justify-between gap-2">
            <span>Est. Audience: <strong>{estAudience} opted-in</strong></span>
            <span>Est. Cost: <strong>{formatInr(estCostPaise, true)}</strong></span>
            <span>Wallet: <strong>{formatInr(data?.walletBalancePaise ?? 0, true)}</strong></span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void launch(false)} disabled={!name}>Save Draft</Button>
            <Button variant="teal" onClick={() => void launch(true)} disabled={!name}>
              <Send className="w-4 h-4" /> Send Now (Guarded)
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B88B32]" /> India Festival &amp; Preset Templates
          </h2>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {data?.templates.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setName(t.name);
                  setCustomBody(t.bodyText);
                  setChannel(t.channel === "SMS" ? "SMS" : "WHATSAPP");
                }}
                className="w-full text-left rounded-xl border border-[#E6DEC8] bg-[#FAF7F2] hover:bg-[#FBF4E4] p-3 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#17181C]">{t.name}</span>
                  {t.festivalTag && <Badge variant="gold">{t.festivalTag}</Badge>}
                </div>
                <p className="text-[11px] text-[#635D53] mt-1 line-clamp-2">{t.bodyText}</p>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="px-5 py-3 bg-[#F3EEE4] border-b border-[#E6DEC8] text-sm font-semibold">Recent Campaigns</div>
        <div className="divide-y divide-[#EEE7D7]">
          {data?.campaigns.map((c) => (
            <div key={c.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sm">{c.name}</p>
                <p className="text-xs text-[#635D53]">{c.channel} · Sent: {c.statsJson?.sent ?? 0} · Skipped: {c.statsJson?.skipped ?? 0}</p>
              </div>
              <Badge variant={c.status === "COMPLETED" ? "teal" : "neutral"}>{c.status}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </DashboardShell>
  );
}
