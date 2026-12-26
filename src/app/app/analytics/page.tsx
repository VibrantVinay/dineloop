"use client";

import React, { useEffect, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from "recharts";
import { DashboardShell } from "@/components/DashboardShell";
import { Card, PageHeader } from "@/components/ui";

interface AnalyticsPayload {
  sourceAttribution: Array<{ name: string; type: string; scans: number; signups: number; conversion: number }>;
  roiWaterfall: Array<{ stage: string; amount: number }>;
  referralCount: number;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  useEffect(() => {
    fetch("/api/app/analytics")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AnalyticsPayload | null) => setData(d));
  }, []);

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Profit & Attribution"
        title="Analytics & ROI Waterfall"
        description="See exactly which table tents, waiters, and campaigns drive profitable repeat revenue."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-6">
          <h2 className="font-display text-lg font-semibold mb-1">ROI Waterfall (₹)</h2>
          <p className="text-xs text-[#635D53] mb-4">Repeat sales minus discounts, est. COGS, messages &amp; subscription</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.roiWaterfall ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DA" />
                <XAxis dataKey="stage" stroke="#8A8275" fontSize={11} />
                <YAxis stroke="#8A8275" fontSize={11} />
                <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid #E6DEC8" }} />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                  {(data?.roiWaterfall ?? []).map((entry, idx) => (
                    <Cell key={idx} fill={entry.amount >= 0 ? "#1D7A6E" : "#C85A4B"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-6">
          <h2 className="font-display text-lg font-semibold mb-3">QR Attribution Funnel</h2>
          <div className="space-y-3">
            {data?.sourceAttribution.map((s) => (
              <div key={s.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#17181C]">{s.name}</span>
                  <span className="text-[#635D53] tabular-nums">{s.signups}/{s.scans} ({s.conversion}%)</span>
                </div>
                <div className="h-2 rounded-full bg-[#EFE8DA] overflow-hidden">
                  <div className="h-full bg-[#B88B32] rounded-full" style={{ width: `${Math.min(100, s.conversion)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
