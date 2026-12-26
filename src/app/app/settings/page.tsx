"use client";

import React, { useEffect, useState } from "react";
import { Save, Sparkles } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, Input, PageHeader, Select } from "@/components/ui";
import { formatInr } from "@/lib/utils";

interface SettingsPayload {
  tenant: {
    name: string;
    fssaiNumber?: string | null;
    gstin?: string | null;
    monthlyPromoCap: number;
    brandConfig: { theme: "cream" | "obsidian"; primaryColor: string; accentColor: string };
    plan: { name: string; priceInrPaise: number };
    creditWallet?: { balancePaise: number } | null;
    outlets: Array<{ id: string; name: string; googleReviewUrl?: string | null }>;
  };
  creditLedger: Array<{ id: string; direction: string; amountPaise: number; reason: string }>;
  faqs: Array<{ id: string; question: string; answer: string }>;
}

export default function SettingsPage() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [theme, setTheme] = useState<"cream" | "obsidian">("cream");
  const [fssai, setFssai] = useState("");
  const [gstin, setGstin] = useState("");
  const [cap, setCap] = useState("4");
  const [googleUrl, setGoogleUrl] = useState("");
  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");
  const [saved, setSaved] = useState("");

  async function load() {
    const res = await fetch("/api/app/settings");
    if (res.ok) {
      const d = (await res.json()) as SettingsPayload;
      setData(d);
      setTheme(d.tenant.brandConfig?.theme || "cream");
      setFssai(d.tenant.fssaiNumber || "");
      setGstin(d.tenant.gstin || "");
      setCap(String(d.tenant.monthlyPromoCap || 4));
      setGoogleUrl(d.tenant.outlets[0]?.googleReviewUrl || "");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveSettings() {
    setSaved("");
    const res = await fetch("/api/app/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brandConfig: { theme, primaryColor: "#B88B32", accentColor: "#1D7A6E" },
        fssaiNumber: fssai,
        gstin,
        monthlyPromoCap: Number(cap),
        outletId: data?.tenant.outlets[0]?.id,
        googleReviewUrl: googleUrl,
      }),
    });
    if (res.ok) setSaved("Settings saved securely!");
  }

  async function addFaq(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.tenant.outlets[0]) return;
    await fetch("/api/app/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        newFaq: { outletId: data.tenant.outlets[0].id, question: faqQ, answer: faqA },
      }),
    });
    setFaqQ("");
    setFaqA("");
    void load();
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Venue Configuration"
        title="Settings, Branding & AI FAQs"
        description="Customize your guest page theme preset, FSSAI/GSTIN e-bill info, DPDP frequency caps, and AI Concierge FAQ knowledge."
        actions={<Button onClick={() => void saveSettings()}><Save className="w-4 h-4" /> Save Changes</Button>}
      />

      {saved && <div className="mb-4 rounded-xl bg-[#E8F4F2] border border-[#BFE0DA] px-4 py-2.5 text-xs text-[#156056]">{saved}</div>}

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold">Branding &amp; Compliance</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-[#5D574D] block mb-1">Guest Theme Preset</label>
              <Select value={theme} onChange={(e) => setTheme(e.target.value as "cream" | "obsidian")}>
                <option value="cream">Warm Cream Editorial (Default)</option>
                <option value="obsidian">Dark Gold Luxury</option>
              </Select>
            </div>
            <div>
              <label className="text-xs text-[#5D574D] block mb-1">Monthly Promo Message Cap</label>
              <Input type="number" min="1" max="12" value={cap} onChange={(e) => setCap(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-[#5D574D] block mb-1">FSSAI License #</label>
              <Input value={fssai} onChange={(e) => setFssai(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-[#5D574D] block mb-1">GSTIN</label>
              <Input value={gstin} onChange={(e) => setGstin(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="text-xs text-[#5D574D] block mb-1">Google Maps Review Link</label>
            <Input value={googleUrl} onChange={(e) => setGoogleUrl(e.target.value)} />
          </div>
        </Card>

        <Card className="lg:col-span-5 p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold">Subscription &amp; Messaging Wallet</h2>
          {data && (
            <>
              <div className="rounded-xl bg-[#FBF4E4] border border-[#E8D5A8] p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#7E5D1A]">Active Plan</p>
                  <p className="font-display text-xl font-semibold">{data.tenant.plan.name}</p>
                </div>
                <Badge variant="gold">{formatInr(data.tenant.plan.priceInrPaise)}/mo</Badge>
              </div>
              <div className="rounded-xl bg-[#E8F4F2] border border-[#BFE0DA] p-4">
                <p className="text-xs text-[#156056]">Credit Balance</p>
                <p className="text-2xl font-bold tabular-nums text-[#156056]">
                  {formatInr(data.tenant.creditWallet?.balancePaise ?? 0, true)}
                </p>
              </div>
            </>
          )}
        </Card>

        <Card className="lg:col-span-12 p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B88B32]" /> AI Concierge FAQ Knowledge (Powered by Groq)
          </h2>
          <form onSubmit={(e) => void addFaq(e)} className="grid sm:grid-cols-3 gap-3">
            <Input required placeholder="Guest question..." value={faqQ} onChange={(e) => setFaqQ(e.target.value)} />
            <Input required placeholder="Approved answer..." value={faqA} onChange={(e) => setFaqA(e.target.value)} />
            <Button type="submit" variant="teal">Add FAQ</Button>
          </form>
          <div className="grid md:grid-cols-2 gap-3">
            {data?.faqs.map((f) => (
              <div key={f.id} className="rounded-xl bg-[#FAF7F2] border border-[#E6DEC8] p-3 text-xs">
                <p className="font-semibold text-[#17181C]">{f.question}</p>
                <p className="text-[#635D53] mt-1">{f.answer}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
