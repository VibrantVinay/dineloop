"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  QrCode,
  Clock,
  ShieldCheck,
  MessageCircle,
  KeyRound,
  Star,
  Hotel,
  Sparkles,
  Check,
  ArrowRight,
  Gift,
  TrendingUp,
} from "lucide-react";
import { BrandLogo, Badge, Button, Card } from "@/components/ui";
import { ConciergeWidget } from "@/components/ConciergeWidget";
import { BRAND } from "@/lib/brand";

const FEATURES = [
  {
    icon: QrCode,
    title: "3-Field Instant QR Capture",
    desc: "Zero app download. Guests scan a table tent or bill card and enter only Name, Phone (+91), and Birthday (DD/MM).",
  },
  {
    icon: Clock,
    title: "Time-Locked Margin Protection",
    desc: "10% next-visit vouchers automatically stay locked for 4–12 hours so discounts drive repeat visits, never shrink today's bill.",
  },
  {
    icon: KeyRound,
    title: "4-Digit PIN Counter Verify",
    desc: "No POS replacement needed. Cashiers redeem vouchers on any phone with a staff PIN and POS invoice number.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp & DLT Automations",
    desc: "Birthday treats, win-back nudges, festival drops & one-tap WhatsApp messaging straight from your guest database.",
  },
  {
    icon: Star,
    title: "Compliant Review Booster",
    desc: "Private resolution inbox for 1–3★ feedback while neutrally keeping Google review access compliant and honest.",
  },
  {
    icon: Hotel,
    title: "Restaurant & Hotel Ops Suite",
    desc: "QR digital menus, direct orders, GST e-bills, in-room hotel concierge, pre-arrival check-in, and banquet leads.",
  },
];

const PLANS = [
  {
    name: "Starter",
    price: "₹799",
    period: "/month",
    desc: "Perfect for single cafés, bakeries & quick-service outlets.",
    highlight: false,
    items: [
      "1 Outlet · Unlimited dynamic QRs",
      "3-field DPDP-ready capture form",
      "Time-locked 10% next-visit vouchers",
      "Cashier 4-digit PIN redemption",
      "Printable SVG / PNG / PDF table tents",
    ],
  },
  {
    name: "Growth",
    price: "₹1,999",
    period: "/month",
    desc: "Our most loved plan for busy casual dining restaurants.",
    highlight: true,
    items: [
      "Up to 3 Outlets · Full RFM Segments",
      "Automated birthdays, anniversaries & win-back",
      "WhatsApp & TRAI DLT campaign builder",
      "Reputation & Google Review inbox",
      "Stamp cards, VIP tiers, Gift cards & QR Menu",
    ],
  },
  {
    name: "Hospitality Pro",
    price: "₹3,999",
    period: "/month",
    desc: "Built for boutique hotels, resorts & multi-outlet chains.",
    highlight: false,
    items: [
      "Up to 15 Outlets · Multi-outlet HQ",
      "Hotel In-Room QR Hub & Housekeeping board",
      "Contactless pre-arrival check-in & GRC pad",
      "C-Form flag, Banquet leads & Wi-Fi portal",
      "Groq AI Guest Concierge FAQ manager",
    ],
  },
];

export default function LandingPage() {
  const [previewName, setPreviewName] = useState("Ananya");
  const [previewSent, setPreviewSent] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#17181C]">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#E6DEC8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandLogo />
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#555046]">
            <a href="#features" className="hover:text-[#17181C] transition">Features</a>
            <a href="#how" className="hover:text-[#17181C] transition">How it Works</a>
            <a href="#pricing" className="hover:text-[#17181C] transition">Pricing</a>
            <Link href="/r/SC-TBL1" className="hover:text-[#B88B32] transition">Live QR Demo</Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="outline" size="sm">Sign in</Button>
            </Link>
            <Link href="/r/SC-TBL1">
              <Button variant="primary" size="sm">Try Guest Flow</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="cream-gradient-hero border-b border-[#E6DEC8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <Badge variant="gold" className="px-3 py-1 text-xs">
              <Sparkles className="w-3.5 h-3.5" />
              Built for Indian Restaurants, Cafés &amp; Boutique Hotels
            </Badge>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-[#17181C]">
              Turn every table scan into a{" "}
              <span className="text-[#B88B32] italic">loyal regular.</span>
            </h1>
            <p className="text-lg text-[#5D574D] max-w-2xl leading-relaxed">
              Place elegant QR cards on tables, bills, or hotel rooms. Guests enter
              just 3 fields in 10 seconds to unlock a{" "}
              <strong className="text-[#17181C] font-semibold">
                time-locked 10% next-visit voucher
              </strong>{" "}
              — automatically followed by birthdays, win-backs, and WhatsApp drops.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/login">
                <Button variant="primary" size="lg">
                  Explore Owner Dashboard <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/staff/verify">
                <Button variant="outline" size="lg">
                  Test Cashier PIN Verify
                </Button>
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-5 pt-3 text-xs text-[#635D53] font-medium">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#1D7A6E]" /> DPDP Consent Vault
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-[#1D7A6E]" /> TRAI DLT 10 AM–9 PM Guard
              </span>
              <span className="inline-flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[#B88B32]" /> Zero POS Replacement
              </span>
            </div>
          </div>

          {/* Interactive QR-to-Voucher Live Preview Widget */}
          <div className="lg:col-span-5">
            <div className="cream-card rounded-3xl p-6 sm:p-7 relative overflow-hidden">
              <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#B88B32]/10 blur-2xl" />
              <div className="flex items-center justify-between mb-5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88B32]">
                    Interactive Preview
                  </p>
                  <h3 className="font-display text-xl font-semibold">Spice Courtyard, Kochi</h3>
                </div>
                <Badge variant="teal">Table #1</Badge>
              </div>

              {!previewSent ? (
                <div className="space-y-3.5">
                  <p className="text-sm text-[#635D53]">
                    Unlock <strong className="text-[#17181C]">10% off your next visit</strong> + birthday treats.
                  </p>
                  <div>
                    <label className="text-xs font-medium text-[#5D574D] block mb-1">Full Name</label>
                    <input
                      value={previewName}
                      onChange={(e) => setPreviewName(e.target.value)}
                      className="w-full rounded-xl border border-[#DDD4BE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B88B32]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-[#5D574D] block mb-1">Mobile (+91)</label>
                      <input
                        readOnly
                        value="+91 98470 12345"
                        className="w-full rounded-xl border border-[#DDD4BE] bg-[#FAF7F2] px-3 py-2.5 text-sm tabular-nums text-[#5D574D]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#5D574D] block mb-1">Birthday (DD/MM)</label>
                      <input
                        readOnly
                        value="14 / Aug"
                        className="w-full rounded-xl border border-[#DDD4BE] bg-[#FAF7F2] px-3 py-2.5 text-sm text-[#5D574D]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#7A7265] leading-relaxed">
                    No birth year collected. Promotional WhatsApp consent is always a separate unchecked checkbox.
                  </p>
                  <Button onClick={() => setPreviewSent(true)} className="w-full" size="lg">
                    <Gift className="w-4 h-4" /> Unlock My 10% Voucher
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 text-center py-2">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F4F2] text-[#1D7A6E]">
                    <Check className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm text-[#635D53]">Pass generated for {previewName || "Guest"}</p>
                    <p className="mt-1 font-mono text-3xl font-bold tracking-wider text-[#17181C] tabular-nums">
                      DL-8492
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FBF4E4] border border-[#E8D5A8] p-3 text-xs text-[#7E5D1A]">
                    <Clock className="w-3.5 h-3.5 inline mr-1" />
                    <strong>Time-Lock Active:</strong> Unlocks in 4h 00m for your next visit!
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => setPreviewSent(false)}>
                      Reset Preview
                    </Button>
                    <Link href="/v/DL-8492" className="flex-1">
                      <Button variant="teal" size="sm" className="w-full">Open Live Pass</Button>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B88B32] mb-2">
            Simple 3-Step Loop
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">
            Zero friction for guests. Complete control for owners.
          </h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { num: "01", title: "Scan & Enter 3 Fields", text: "Print warm cream or obsidian-gold PDF table tents from QR Studio. Guests scan and finish in 10 seconds." },
            { num: "02", title: "Auto-Issued Time-Locked Pass", text: "Unique voucher code (DL-XXXX) unlocks after 4–12 hours, keeping today's bill margin 100% protected." },
            { num: "03", title: "Automate & Redeem via PIN", text: "Send birthday treats, win-back offers & festival drops. Cashiers verify in seconds with a 4-digit PIN." },
          ].map((step) => (
            <Card key={step.num} hover className="p-6">
              <span className="font-display text-4xl font-semibold text-[#E6D5A9] tabular-nums">{step.num}</span>
              <h3 className="mt-3 text-lg font-semibold text-[#17181C]">{step.title}</h3>
              <p className="mt-2 text-sm text-[#635D53] leading-relaxed">{step.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="bg-[#F3EEE4] border-y border-[#E6DEC8] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1D7A6E] mb-2">
                Complete Hospitality Platform
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold">
                Everything restaurants &amp; hotels need to grow repeat revenue.
              </h2>
            </div>
            <Link href="/m/spice-courtyard-kochi">
              <Button variant="outline" size="sm">Preview QR Digital Menu</Button>
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <Card key={f.title} hover className="p-6">
                  <div className="h-10 w-10 rounded-xl bg-[#FBF4E4] border border-[#E8D5A8] flex items-center justify-center text-[#B88B32] mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-[#17181C]">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-[#635D53] leading-relaxed">{f.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B88B32] mb-2">
            Simple INR Pricing
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">
            Pays for itself with just 2 returning tables.
          </h2>
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          {PLANS.map((plan) => (
            <Card
              key={plan.name}
              className={
                plan.highlight
                  ? "p-7 border-2 border-[#B88B32] relative shadow-lg"
                  : "p-7"
              }
            >
              {plan.highlight && (
                <Badge variant="gold" className="absolute -top-3 left-6">
                  Most Popular
                </Badge>
              )}
              <h3 className="font-display text-2xl font-semibold">{plan.name}</h3>
              <p className="mt-1 text-sm text-[#635D53]">{plan.desc}</p>
              <div className="mt-5 flex items-baseline gap-1">
                <span className="text-4xl font-bold tabular-nums text-[#17181C]">{plan.price}</span>
                <span className="text-sm text-[#635D53]">{plan.period} ex-GST</span>
              </div>
              <ul className="mt-6 space-y-2.5 text-sm text-[#4A453C]">
                {plan.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1D7A6E] shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link href="/login" className="block mt-7">
                <Button
                  variant={plan.highlight ? "primary" : "outline"}
                  className="w-full"
                >
                  Start with {plan.name}
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#17181C] text-[#EAE4D8] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <BrandLogo light size="sm" />
            <p className="mt-2 text-xs text-[#A39B8D]">
              © {new Date().getFullYear()} {BRAND.name} · Built for Indian Hospitality · DPDP &amp; TRAI DLT Compliant
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs text-[#C7BFAF]">
            <Link href="/r/SC-TBL1" className="hover:text-white">Guest QR Form</Link>
            <Link href="/m/spice-courtyard-kochi" className="hover:text-white">Digital Menu</Link>
            <Link href="/h/malabar-crest-bekal/101" className="hover:text-white">Hotel Room Hub</Link>
            <Link href="/stay/stay-bekal-8841" className="hover:text-white">Pre-Arrival Check-In</Link>
            <Link href="/wifi/spice-courtyard-kochi" className="hover:text-white">Wi-Fi Portal</Link>
            <Link href="/login" className="hover:text-white">Dashboard Login</Link>
          </div>
        </div>
      </footer>

      <ConciergeWidget />
    </div>
  );
}
