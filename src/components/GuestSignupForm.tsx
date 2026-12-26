"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Gift, ShieldCheck, X, Loader2, Sparkles } from "lucide-react";
import { Button, Input, Select, Badge } from "@/components/ui";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function GuestSignupForm({
  qrCode,
  outletSlug,
  venueName,
  label,
  tagline,
  ctaLabel = "Claim 10% Next-Visit Voucher",
  wifiMode = false,
  wifiSsid,
}: {
  qrCode?: string;
  outletSlug?: string;
  venueName: string;
  label?: string;
  tagline?: string;
  ctaLabel?: string;
  wifiMode?: boolean;
  wifiSsid?: string | null;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthdayDay, setBirthdayDay] = useState("15");
  const [birthdayMonth, setBirthdayMonth] = useState("8");
  const [optedInPromo, setOptedInPromo] = useState(false); // STRICTLY pre-unchecked!
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/public/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrCode,
          outletSlug,
          fullName,
          phone,
          birthdayDay: Number(birthdayDay),
          birthdayMonth: Number(birthdayMonth),
          optedInPromo,
        }),
      });
      const data = (await res.json()) as {
        voucherUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.voucherUrl) {
        setError(data.error || "Please check your details and try again.");
        return;
      }
      router.push(data.voucherUrl + (wifiMode ? "?wifi=connected" : ""));
    } catch {
      setError("Network issue — please try once more.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen cream-gradient-hero px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-md cream-card rounded-3xl p-6 sm:p-7">
        <div className="text-center mb-6">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF4E4] border border-[#E8D5A8] text-[#B88B32] mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          {label && (
            <div className="mb-2">
              <Badge variant="gold">{label}</Badge>
            </div>
          )}
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#17181C]">
            {venueName}
          </h1>
          <p className="mt-1.5 text-sm text-[#635D53]">
            {wifiMode
              ? `Connect to ${wifiSsid || "Guest Wi-Fi"} & get 10% off your next visit`
              : tagline || "Enter 3 quick details to unlock 10% off your next visit + birthday treats."}
          </p>
        </div>

        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#4E4940] mb-1.5">
              1. Full Name
            </label>
            <Input
              required
              autoComplete="name"
              placeholder="e.g. Ananya Nair"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E4940] mb-1.5">
              2. WhatsApp / Mobile Number (+91 default)
            </label>
            <Input
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="98470 12345"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E4940] mb-1.5">
              3. Birthday (Day &amp; Month only — no birth year)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <Select
                value={birthdayDay}
                onChange={(e) => setBirthdayDay(e.target.value)}
                aria-label="Birthday day"
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </Select>
              <Select
                value={birthdayMonth}
                onChange={(e) => setBirthdayMonth(e.target.value)}
                aria-label="Birthday month"
              >
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>{m}</option>
                ))}
              </Select>
            </div>
          </div>

          {/* Standalone Pre-Unchecked Promotional Consent Checkbox (DPDP Compliant) */}
          <label className="flex items-start gap-2.5 rounded-2xl border border-[#E6DEC8] bg-[#FAF7F2] p-3.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={optedInPromo}
              onChange={(e) => setOptedInPromo(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#1D7A6E]"
            />
            <span className="text-xs text-[#555046] leading-relaxed">
              Send me birthday treats, festive menus &amp; special offers from{" "}
              <strong className="text-[#17181C]">{venueName}</strong> via WhatsApp/SMS
              (max 4 msgs/month). Reply <strong>STOP</strong> anytime to opt out.{" "}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setPrivacyOpen(true);
                }}
                className="underline text-[#1D7A6E] font-medium cursor-pointer"
              >
                Privacy Notice
              </button>
            </span>
          </label>

          {error && (
            <p className="text-xs font-medium text-[#A84336] bg-[#FCEDEB] border border-[#F0C6BF] rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
            {ctaLabel}
          </Button>

          <p className="text-center text-[11px] text-[#7A7265] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1D7A6E]" />
            Optional promo opt-in · Single-use voucher issued either way
          </p>
        </form>
      </div>

      {/* Privacy Notice Drawer */}
      {privacyOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 border border-[#E6DEC8] shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold">Privacy Notice (DPDP)</h2>
              <button
                onClick={() => setPrivacyOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F3EEE4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#555046] space-y-2.5 leading-relaxed">
              <p>
                <strong>{venueName}</strong> owns your guest record directly. We collect only your name, phone number, and birthday day/month (never your birth year) to deliver your voucher pass and birthday treats.
              </p>
              <p>
                Promotional messages are strictly optional (pre-unchecked above), capped at 4/month, and sent only within India&apos;s TRAI DLT window (10 AM–9 PM IST for promo SMS).
              </p>
              <p>
                Reply <strong>STOP</strong> anytime to unsubscribe immediately, or ask the outlet manager to export or erase your personal record.
              </p>
            </div>
            <Button onClick={() => setPrivacyOpen(false)} variant="outline" size="sm" className="w-full mt-5">
              Got it
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
