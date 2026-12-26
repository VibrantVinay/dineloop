"use client";

import React, { useEffect, useState } from "react";
import { Plus, Award, Gift, CreditCard } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, Input, PageHeader, Select } from "@/components/ui";
import { formatInr, formatIstDateTime } from "@/lib/utils";

interface VouchersPayload {
  rules: Array<{
    id: string;
    name: string;
    rewardType: string;
    discountValue: number;
    minBillPaise: number;
    maxDiscountPaise: number;
    nextVisitDelayHours: number;
    validityDays: number;
  }>;
  vouchers: Array<{
    id: string;
    code: string;
    status: string;
    activatesAt: string;
    expiresAt: string;
    guest: { fullName: string; phoneMasked: string };
    voucherRule: { name: string };
  }>;
  stampPrograms: Array<{ id: string; name: string; stampsRequired: number; rewardLabel: string; _count: { progress: number } }>;
  giftCards: Array<{ id: string; code: string; recipientName?: string | null; currentBalancePaise: number; initialBalancePaise: number }>;
  loyaltyAccounts: Array<{ id: string; tier: string; pointsBalance: number; guest: { fullName: string } }>;
}

export default function VouchersPage() {
  const [data, setData] = useState<VouchersPayload | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [rewardType, setRewardType] = useState("PERCENT_OFF");
  const [discountValue, setDiscountValue] = useState("10");
  const [delay, setDelay] = useState("4");

  async function load() {
    const res = await fetch("/api/app/vouchers");
    if (res.ok) setData((await res.json()) as VouchersPayload);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createRule(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/vouchers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        rewardType,
        discountValue: Number(discountValue),
        minBillRupees: 500,
        maxDiscountRupees: 500,
        nextVisitDelayHours: Number(delay),
        validityDays: 30,
      }),
    });
    if (res.ok) {
      setOpen(false);
      setName("");
      void load();
    }
  }

  async function voidVoucher(voucherId: string) {
    const reason = prompt("Reason for voiding voucher?");
    if (!reason) return;
    await fetch("/api/app/vouchers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voucherId, reason }),
    });
    void load();
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Rewards & Margin Protection"
        title="Vouchers, Loyalty & Gift Cards"
        description="Configure time-locked next-visit rules, stamp cards, VIP tiers, and gift cards."
        actions={<Button onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> New Rule</Button>}
      />

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        {data?.stampPrograms.map((s) => (
          <Card key={s.id} className="p-5">
            <Award className="w-5 h-5 text-[#B88B32] mb-2" />
            <h3 className="font-semibold text-sm">{s.name}</h3>
            <p className="text-xs text-[#635D53] mt-1">{s.stampsRequired} stamps → {s.rewardLabel}</p>
            <Badge variant="gold" className="mt-2">{s._count.progress} active guests</Badge>
          </Card>
        ))}
        {data?.giftCards.map((gc) => (
          <Card key={gc.id} className="p-5">
            <CreditCard className="w-5 h-5 text-[#1D7A6E] mb-2" />
            <h3 className="font-mono font-semibold text-sm">{gc.code}</h3>
            <p className="text-xs text-[#635D53] mt-1">For {gc.recipientName || "Guest"}</p>
            <p className="text-lg font-bold tabular-nums mt-1">{formatInr(gc.currentBalancePaise)}</p>
          </Card>
        ))}
        <Card className="p-5">
          <Gift className="w-5 h-5 text-[#B88B32] mb-2" />
          <h3 className="font-semibold text-sm">VIP Loyalty Tiers</h3>
          <p className="text-xs text-[#635D53] mt-1">{data?.loyaltyAccounts.length ?? 0} enrolled Silver / Gold / Platinum members</p>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden mb-6">
        <div className="px-5 py-3.5 border-b border-[#E6DEC8] bg-[#F3EEE4] font-semibold text-sm">
          Issued Voucher Ledger
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase text-[#635D53] border-b border-[#EEE7D7]">
              <tr>
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Guest</th>
                <th className="px-4 py-2.5">Rule</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Unlocks (IST)</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEE7D7]">
              {data?.vouchers.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-3 font-mono font-semibold">{v.code}</td>
                  <td className="px-4 py-3 text-xs">{v.guest.fullName} · {v.guest.phoneMasked}</td>
                  <td className="px-4 py-3 text-xs">{v.voucherRule.name}</td>
                  <td className="px-4 py-3">
                    <Badge variant={v.status === "ACTIVE" || v.status === "REDEEMED" ? "teal" : v.status === "LOCKED" ? "gold" : "coral"}>
                      {v.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#635D53]">{formatIstDateTime(v.activatesAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {v.status !== "REDEEMED" && v.status !== "VOID" && (
                      <Button size="sm" variant="ghost" className="text-[#A84336]" onClick={() => void voidVoucher(v.id)}>
                        Void
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-6">
            <h2 className="font-display text-xl font-semibold mb-4">New Voucher Rule</h2>
            <form onSubmit={(e) => void createRule(e)} className="space-y-3">
              <Input required placeholder="Rule Name (e.g. ₹150 Off Weekday Dinner)" value={name} onChange={(e) => setName(e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <Select value={rewardType} onChange={(e) => setRewardType(e.target.value)}>
                  <option value="PERCENT_OFF">Percent Off (%)</option>
                  <option value="FLAT_OFF">Flat Off (₹)</option>
                </Select>
                <Input required type="number" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="Value" />
              </div>
              <div>
                <label className="text-xs text-[#5D574D] block mb-1">Next-Visit Time-Lock Delay (hours)</label>
                <Input type="number" min="0" max="48" value={delay} onChange={(e) => setDelay(e.target.value)} />
              </div>
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" className="flex-1">Save Rule</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
