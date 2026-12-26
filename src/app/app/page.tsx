"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  CartesianGrid,
} from "recharts";
import {
  QrCode,
  Users,
  TicketPercent,
  IndianRupee,
  Cake,
  AlertCircle,
  Wallet,
  ArrowRight,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, PageHeader, Skeleton } from "@/components/ui";
import { formatInr, formatMonthDay } from "@/lib/utils";

interface OverviewData {
  tenant: {
    name: string;
    businessType: string;
    plan: { name: string };
    outlets: Array<{ id: string; name: string; slug: string }>;
  };
  kpis: {
    guestCount: number;
    optedInCount: number;
    totalScans: number;
    totalSignups: number;
    scanToSubmitPct: number;
    vouchersRedeemed: number;
    repeatReturnPct: number;
    trackedRevenuePaise: number;
    avgBillPaise: number;
    openComplaints: number;
    walletBalancePaise: number;
  };
  topSources: Array<{ label: string; code: string; scans: number; signups: number }>;
  upcomingBirthdays: Array<{
    id: string;
    fullName: string;
    phoneMasked: string;
    birthdayDay: number;
    birthdayMonth: number;
    daysAway: number;
  }>;
  trendSeries: Array<{ week: string; signups: number; redeemed: number; revenue: number }>;
}

export default function AppOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/app/overview")
      .then(async (r) => {
        if (r.status === 401) {
          setError("auth");
          return;
        }
        const d = (await r.json()) as OverviewData & { error?: string };
        if (!r.ok) setError(d.error || "Failed to load overview");
        else setData(d);
      })
      .catch(() => setError("Network error"));
  }, []);

  if (error === "auth") {
    return (
      <DashboardShell>
        <Card className="max-w-md mx-auto mt-16 p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold">Sign in required</h1>
          <p className="text-sm text-[#635D53]">Please sign in with your venue owner account to view live retention metrics.</p>
          <Link href="/login"><Button>Go to Login</Button></Link>
        </Card>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow={data?.tenant ? `${data.tenant.plan.name} Plan · Live Data` : "Executive Overview"}
        title={data?.tenant ? data.tenant.name : "Dashboard Overview"}
        description="Track QR guest acquisition, time-locked voucher redemptions, repeat revenue, and upcoming celebrations."
        actions={
          <>
            <Link href="/app/qr-studio">
              <Button variant="outline" size="sm">
                <QrCode className="w-4 h-4" /> New QR Code
              </Button>
            </Link>
            <Link href="/staff/verify">
              <Button variant="teal" size="sm">Verify Voucher</Button>
            </Link>
          </>
        }
      />

      {!data ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 w-full" />)}
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: "Total QR Sign-Ups",
                value: data.kpis.totalSignups.toLocaleString("en-IN"),
                sub: `${data.kpis.scanToSubmitPct}% scan-to-submit · ${data.kpis.totalScans} scans`,
                icon: QrCode,
                accent: "text-[#B88B32] bg-[#FBF4E4]",
              },
              {
                label: "Guest List (Opted-In)",
                value: `${data.kpis.guestCount}`,
                sub: `${data.kpis.optedInCount} promo WhatsApp/SMS opted-in`,
                icon: Users,
                accent: "text-[#1D7A6E] bg-[#E8F4F2]",
              },
              {
                label: "Vouchers Redeemed",
                value: `${data.kpis.vouchersRedeemed}`,
                sub: `${data.kpis.repeatReturnPct}% repeat return rate`,
                icon: TicketPercent,
                accent: "text-[#1D7A6E] bg-[#E8F4F2]",
              },
              {
                label: "Tracked Repeat Revenue",
                value: formatInr(data.kpis.trackedRevenuePaise),
                sub: `Avg bill ${formatInr(data.kpis.avgBillPaise)}`,
                icon: IndianRupee,
                accent: "text-[#B88B32] bg-[#FBF4E4]",
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label} hover className="p-5">
                  <div className="flex items-start justify-between">
                    <p className="text-xs font-medium text-[#635D53]">{kpi.label}</p>
                    <div className={`h-8 w-8 rounded-xl flex items-center justify-center ${kpi.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#17181C] tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-[#7A7265]">{kpi.sub}</p>
                </Card>
              );
            })}
          </div>

          {/* Alerts Row */}
          <div className="grid sm:grid-cols-2 gap-4">
            <Card className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#FBF4E4] text-[#B88B32] flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs text-[#635D53]">Messaging Credit Wallet</p>
                  <p className="font-bold tabular-nums text-[#17181C]">{formatInr(data.kpis.walletBalancePaise, true)}</p>
                </div>
              </div>
              <Link href="/app/settings">
                <Button variant="ghost" size="sm">Manage <ArrowRight className="w-3.5 h-3.5" /></Button>
              </Link>
            </Card>
            <Card className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#FCEDEB] text-[#C85A4B] flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs text-[#635D53]">Open Low-Rating Alerts</p>
                  <p className="font-bold tabular-nums text-[#17181C]">{data.kpis.openComplaints} waiting reply</p>
                </div>
              </div>
              <Link href="/app/reviews">
                <Button variant="ghost" size="sm">Resolve <ArrowRight className="w-3.5 h-3.5" /></Button>
              </Link>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7 p-6">
              <h2 className="font-display text-lg font-semibold mb-1">8-Week Retention Trend</h2>
              <p className="text-xs text-[#635D53] mb-4">QR sign-ups vs voucher redemptions</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.trendSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DA" />
                    <XAxis dataKey="week" stroke="#8A8275" fontSize={12} />
                    <YAxis stroke="#8A8275" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        border: "1px solid #E6DEC8",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Area type="monotone" dataKey="signups" stroke="#B88B32" fill="#FBF4E4" strokeWidth={2.5} name="Sign-ups" />
                    <Area type="monotone" dataKey="redeemed" stroke="#1D7A6E" fill="#E8F4F2" strokeWidth={2.5} name="Redeemed" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 p-6">
              <h2 className="font-display text-lg font-semibold mb-1">Top QR Scan Sources</h2>
              <p className="text-xs text-[#635D53] mb-4">Scans converted to guest records</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.topSources} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DA" />
                    <XAxis type="number" stroke="#8A8275" fontSize={11} />
                    <YAxis type="category" dataKey="code" stroke="#8A8275" fontSize={11} width={62} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        border: "1px solid #E6DEC8",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="scans" fill="#E8D5A8" radius={[0, 6, 6, 0]} name="Scans" />
                    <Bar dataKey="signups" fill="#1D7A6E" radius={[0, 6, 6, 0]} name="Sign-ups" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Upcoming Birthdays Queue */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                  <Cake className="w-5 h-5 text-[#B88B32]" /> Upcoming Birthdays Queue
                </h2>
                <p className="text-xs text-[#635D53]">Automatically triggered at 9:00 AM IST via idempotent scheduler</p>
              </div>
              <Link href="/app/automations">
                <Button variant="outline" size="sm">Manage Automations</Button>
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.upcomingBirthdays.map((g) => (
                <div key={g.id} className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F2] p-3.5 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#17181C]">{g.fullName}</p>
                    <p className="text-xs text-[#635D53] tabular-nums">{g.phoneMasked}</p>
                  </div>
                  <Badge variant={g.daysAway === 0 ? "gold" : "neutral"}>
                    {g.daysAway === 0 ? (
                      <>
                        <Cake className="w-3 h-3" /> Today
                      </>
                    ) : (
                      formatMonthDay(g.birthdayDay, g.birthdayMonth)
                    )}
                  </Badge>
                </div>
              ))}
              {data.upcomingBirthdays.length === 0 && (
                <p className="text-xs text-[#7A7265]">No birthdays in the next 14 days.</p>
              )}
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
