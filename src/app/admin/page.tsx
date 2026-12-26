"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, PlusCircle } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { formatInr } from "@/lib/utils";

interface AdminPayload {
  mrrPaise: number;
  tenants: Array<{
    id: string;
    name: string;
    businessType: string;
    subscriptionStatus: string;
    dltVerified: boolean;
    metaVerified: boolean;
    plan: { name: string; priceInrPaise: number };
    creditWallet?: { balancePaise: number } | null;
    _count: { outlets: number; guests: number; vouchers: number; messageLogs: number };
  }>;
  rates: Array<{ id: string; channel: string; category: string; ratePaiseExGst: number; gstPercent: number; inrBillingReady: boolean }>;
  jobs: Array<{ id: string; jobName: string; status: string; durationMs: number }>;
}

export default function SuperAdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [err, setErr] = useState("");

  async function load() {
    const res = await fetch("/api/admin/overview");
    if (!res.ok) {
      setErr("Sign in as Super Admin (admin@dineloop.in) to access platform console.");
      return;
    }
    setData((await res.json()) as AdminPayload);
  }

  useEffect(() => {
    void load();
  }, []);

  async function topUp(tenantId: string) {
    const amt = Number(prompt("Top-up INR amount (e.g. 500):", "500"));
    if (!amt || amt <= 0) return;
    await fetch("/api/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "topup_credits", tenantId, amountRupees: amt }),
    });
    void load();
  }

  return (
    <DashboardShell adminMode>
      <PageHeader
        eyebrow="Platform Control Center"
        title="DineLoop Super-Admin Console"
        description="Manage tenants, subscription MRR, messaging credit top-ups, India rate cards, and DLT/Meta readiness."
      />

      {err && <Card className="p-6 text-sm text-[#A84336]">{err}</Card>}

      {data && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <Card className="p-5">
              <p className="text-xs text-[#635D53]">Monthly Recurring Revenue</p>
              <p className="text-3xl font-bold tabular-nums mt-1">{formatInr(data.mrrPaise)}</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-[#635D53]">Active Tenants</p>
              <p className="text-3xl font-bold tabular-nums mt-1">{data.tenants.length}</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-[#635D53]">INR Billing Readiness</p>
              <Badge variant="teal" className="mt-2"><ShieldCheck className="w-3.5 h-3.5" /> Verified</Badge>
            </Card>
          </div>

          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F3EEE4] border-b border-[#E6DEC8] text-sm font-semibold">Tenants</div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[11px] uppercase text-[#635D53] border-b border-[#EEE7D7]">
                  <tr>
                    <th className="px-4 py-2.5">Venue</th>
                    <th className="px-4 py-2.5">Plan</th>
                    <th className="px-4 py-2.5">Guests / Vouchers</th>
                    <th className="px-4 py-2.5">Wallet</th>
                    <th className="px-4 py-2.5">Compliance</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEE7D7]">
                  {data.tenants.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-semibold">{t.name} <span className="text-xs font-normal text-[#635D53]">({t.businessType})</span></td>
                      <td className="px-4 py-3 text-xs">{t.plan.name}</td>
                      <td className="px-4 py-3 text-xs tabular-nums">{t._count.guests} / {t._count.vouchers}</td>
                      <td className="px-4 py-3 text-xs tabular-nums">{formatInr(t.creditWallet?.balancePaise ?? 0, true)}</td>
                      <td className="px-4 py-3 space-x-1">
                        <Badge variant={t.dltVerified ? "teal" : "neutral"}>DLT</Badge>
                        <Badge variant={t.metaVerified ? "teal" : "neutral"}>Meta</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => void topUp(t.id)}>
                          <PlusCircle className="w-3.5 h-3.5" /> Top Up
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-semibold mb-3">Platform Rate Card (ex-GST)</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {data.rates.map((r) => (
                <div key={r.id} className="rounded-xl bg-[#FAF7F2] border border-[#E6DEC8] p-3 text-xs">
                  <p className="font-semibold">{r.channel} · {r.category}</p>
                  <p className="text-lg font-bold tabular-nums mt-1">{formatInr(r.ratePaiseExGst, true)}</p>
                  <p className="text-[#7A7265]">+{r.gstPercent}% GST</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
