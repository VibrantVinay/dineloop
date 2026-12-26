"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Search,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Badge, BrandLogo, Button, Card, Input } from "@/components/ui";
import { formatInr, formatIstDateTime } from "@/lib/utils";

interface LookupVoucher {
  code: string;
  status: string;
  guestName: string;
  guestPhoneMasked: string;
  outletName: string;
  activatesAt: string;
  expiresAt: string;
  rule: {
    name: string;
    rewardType: string;
    discountValue: number;
    minBillPaise: number;
    maxDiscountPaise: number;
    exclusionsText?: string | null;
  };
}

export default function StaffVerifyPage() {
  const [code, setCode] = useState("DL-8492");
  const [voucher, setVoucher] = useState<LookupVoucher | null>(null);
  const [billAmount, setBillAmount] = useState("1500");
  const [posInvoice, setPosInvoice] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    voucherCode: string;
    discountAppliedPaise: number;
    netPayablePaise: number;
    posInvoiceNumber: string;
    staffName: string;
  } | null>(null);

  async function lookup(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/staff/voucher/${encodeURIComponent(code.trim())}`);
      const d = (await res.json()) as { voucher?: LookupVoucher; error?: string };
      if (!res.ok || !d.voucher) {
        setVoucher(null);
        setError(d.error || "Voucher not found. Sign in as Cashier/Owner first.");
        return;
      }
      setVoucher(d.voucher);
    } finally {
      setLoading(false);
    }
  }

  async function redeem(e: React.FormEvent) {
    e.preventDefault();
    if (!voucher) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/staff/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: voucher.code,
          billAmountRupees: Number(billAmount),
          posInvoiceNumber: posInvoice,
          pin,
        }),
      });
      const d = (await res.json()) as { redemption?: typeof result; error?: string };
      if (!res.ok || !d.redemption) {
        setError(d.error || "Redemption failed.");
        return;
      }
      setResult(d.redemption);
      setVoucher(null);
      setPin("");
      setPosInvoice("");
    } finally {
      setLoading(false);
    }
  }

  const billPaise = Math.max(0, Math.round(Number(billAmount || 0) * 100));
  const estDiscount = voucher
    ? Math.min(
        voucher.rule.rewardType === "PERCENT_OFF"
          ? Math.round((billPaise * voucher.rule.discountValue) / 100)
          : voucher.rule.discountValue * 100,
        voucher.rule.maxDiscountPaise || billPaise,
        billPaise
      )
    : 0;

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <BrandLogo size="sm" />
          <Link href="/app" className="text-xs font-medium text-[#635D53] hover:text-[#17181C] inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </Link>
        </div>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1D7A6E]">
                Anti-Fraud Counter Tool
              </p>
              <h1 className="font-display text-2xl font-semibold">Verify &amp; Redeem</h1>
            </div>
            <ShieldCheck className="w-6 h-6 text-[#1D7A6E]" />
          </div>

          <form onSubmit={(e) => void lookup(e)} className="flex gap-2">
            <Input
              placeholder="Enter voucher code (e.g. DL-8492)"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="font-mono tracking-wider uppercase"
            />
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Check
            </Button>
          </form>
          <p className="mt-2 text-[11px] text-[#7A7265]">
            Demo: sign in as Cashier (<code className="font-mono">cashier@spicecourtyard.in</code>), try <code className="font-mono">DL-8492</code> (active) or <code className="font-mono">DL-7731</code> (time-locked). Staff PIN: <code className="font-mono">1234</code>.
          </p>
        </Card>

        {error && (
          <div className="rounded-2xl bg-[#FCEDEB] border border-[#F0C6BF] p-4 flex items-start gap-2.5 text-sm text-[#A84336]">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <Card className="bg-[#E8F4F2] border-[#BFE0DA] p-6 text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 text-[#1D7A6E] mx-auto" />
            <h2 className="font-display text-2xl font-semibold text-[#156056]">
              Voucher Redeemed!
            </h2>
            <p className="text-sm text-[#226E63]">
              Code <strong className="font-mono">{result.voucherCode}</strong> · Invoice{" "}
              <strong>{result.posInvoiceNumber}</strong>
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl bg-white p-3">
                <p className="text-[11px] text-[#635D53]">Discount Applied</p>
                <p className="text-lg font-bold text-[#1D7A6E] tabular-nums">
                  {formatInr(result.discountAppliedPaise)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="text-[11px] text-[#635D53]">Net Payable</p>
                <p className="text-lg font-bold text-[#17181C] tabular-nums">
                  {formatInr(result.netPayablePaise)}
                </p>
              </div>
            </div>
            <p className="text-xs text-[#226E63] pt-1">Verified by {result.staffName}</p>
          </Card>
        )}

        {voucher && (
          <Card className="p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xl font-bold tracking-wider">{voucher.code}</p>
                <p className="text-sm text-[#5D574D]">
                  {voucher.guestName} · <span className="tabular-nums">{voucher.guestPhoneMasked}</span>
                </p>
              </div>
              <Badge
                variant={
                  voucher.status === "ACTIVE"
                    ? "teal"
                    : voucher.status === "LOCKED"
                      ? "gold"
                      : "coral"
                }
              >
                {voucher.status}
              </Badge>
            </div>

            <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DEC8] p-3.5 text-xs space-y-1 text-[#555046]">
              <p><strong>Offer:</strong> {voucher.rule.name}</p>
              <p><strong>Min Bill:</strong> {formatInr(voucher.rule.minBillPaise)} · <strong>Max Discount:</strong> {formatInr(voucher.rule.maxDiscountPaise)}</p>
              <p><strong>Unlocks:</strong> {formatIstDateTime(voucher.activatesAt)} IST</p>
              {voucher.rule.exclusionsText && <p className="text-[#7A7265]">{voucher.rule.exclusionsText}</p>}
            </div>

            <form onSubmit={(e) => void redeem(e)} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#5D574D] block mb-1">Bill Amount (₹)</label>
                  <Input
                    required
                    type="number"
                    min="1"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#5D574D] block mb-1">POS Invoice #</label>
                  <Input
                    required
                    placeholder="INV-26-912"
                    value={posInvoice}
                    onChange={(e) => setPosInvoice(e.target.value)}
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#FBF4E4] border border-[#E8D5A8] px-4 py-3 flex items-center justify-between text-sm">
                <span className="text-[#7A6332]">Estimated Discount</span>
                <span className="font-bold text-[#17181C] tabular-nums">
                  {formatInr(estDiscount)} → Net {formatInr(Math.max(0, billPaise - estDiscount))}
                </span>
              </div>

              <div>
                <label className="text-xs font-medium text-[#5D574D] block mb-1">4-Digit Staff PIN</label>
                <Input
                  required
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="font-mono text-center text-lg tracking-[0.5em]"
                />
              </div>

              <Button type="submit" variant="teal" size="lg" className="w-full" disabled={loading}>
                <KeyRound className="w-4 h-4" />
                Confirm Atomic Redemption
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
