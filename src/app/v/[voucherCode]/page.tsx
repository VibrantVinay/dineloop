"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Clock, CheckCircle2, XCircle, Share2, Wifi, UtensilsCrossed, Star } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui";
import { formatInr, formatIstDateTime } from "@/lib/utils";

interface VoucherView {
  code: string;
  status: "LOCKED" | "ACTIVE" | "REDEEMED" | "EXPIRED" | "VOID";
  activatesAt: string;
  expiresAt: string;
  guestFirstName: string;
  guestPhoneMasked: string;
  tenantName: string;
  outletName: string;
  outletSlug: string;
  outletAddress: string;
  rule: {
    name: string;
    rewardType: string;
    discountValue: number;
    minBillPaise: number;
    maxDiscountPaise: number;
    exclusionsText?: string | null;
  };
  redemption?: {
    billAmountPaise: number;
    discountAppliedPaise: number;
    netPayablePaise: number;
    posInvoiceNumber: string;
    createdAt: string;
  } | null;
  qrDataUrl: string;
}

export default function VoucherPassPage() {
  const { voucherCode } = useParams<{ voucherCode: string }>();
  const searchParams = useSearchParams();
  const isWifi = searchParams.get("wifi") === "connected";
  const [voucher, setVoucher] = useState<VoucherView | null>(null);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/public/voucher/${voucherCode}`)
      .then(async (r) => {
        const d = (await r.json()) as { voucher?: VoucherView; error?: string };
        if (!r.ok || !d.voucher) setError(d.error || "Voucher not found");
        else setVoucher(d.voucher);
      })
      .catch(() => setError("Could not load voucher pass."));
  }, [voucherCode]);

  useEffect(() => {
    if (!voucher || voucher.status !== "LOCKED") return;
    const tick = () => {
      const diff = new Date(voucher.activatesAt).getTime() - Date.now();
      if (diff <= 0) {
        setCountdown("Unlocking now - refresh page!");
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown(`${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [voucher]);

  async function sharePass() {
    if (!voucher) return;
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: `${voucher.tenantName} Reward Pass`, url });
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (error) {
    return (
      <div className="min-h-screen cream-gradient-hero flex items-center justify-center p-4">
        <Card className="max-w-sm w-full text-center p-8">
          <XCircle className="w-10 h-10 text-[#C85A4B] mx-auto mb-3" />
          <h1 className="font-display text-xl font-semibold">Pass not found</h1>
          <p className="text-sm text-[#635D53] mt-1">{error}</p>
        </Card>
      </div>
    );
  }

  if (!voucher) {
    return (
      <div className="min-h-screen cream-gradient-hero flex items-center justify-center p-4">
        <div className="max-w-md w-full space-y-4">
          <Skeleton className="h-[460px] w-full rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen cream-gradient-hero px-4 py-8 flex items-center justify-center">
      <div className="max-w-md w-full space-y-4">
        {isWifi && (
          <div className="rounded-2xl bg-[#E8F4F2] border border-[#BFE0DA] px-4 py-3 text-xs text-[#156056] flex items-center gap-2 font-medium">
            <Wifi className="w-4 h-4 shrink-0" />
            You&apos;re ready to connect to guest Wi-Fi! Save this voucher for your next visit.
          </div>
        )}

        <div className="cream-card rounded-3xl overflow-hidden">
          <div className="bg-[#17181C] text-white px-6 py-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#E0BC6B] font-semibold">
                {voucher.tenantName}
              </p>
              <h1 className="font-display text-xl font-semibold mt-0.5">
                {voucher.rule.name}
              </h1>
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

          <div className="p-6 text-center space-y-5">
            <p className="text-sm text-[#5D574D]">
              Hello <strong className="text-[#17181C]">{voucher.guestFirstName}</strong>! Show this pass to our cashier on your next visit.
            </p>

            {voucher.status === "LOCKED" && (
              <div className="rounded-2xl bg-[#FBF4E4] border border-[#E8D5A8] p-4">
                <p className="text-xs font-semibold text-[#8F6A1F] flex items-center justify-center gap-1.5">
                  <Clock className="w-4 h-4" /> Next-Visit Time-Lock Active
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#17181C] tabular-nums">
                  {countdown}
                </p>
                <p className="text-[11px] text-[#7A6332] mt-1">
                  Unlocks {formatIstDateTime(voucher.activatesAt)} IST
                </p>
              </div>
            )}

            {voucher.status === "REDEEMED" && voucher.redemption && (
              <div className="rounded-2xl bg-[#E8F4F2] border border-[#BFE0DA] p-4 text-left space-y-1 text-xs text-[#156056]">
                <p className="font-semibold flex items-center gap-1.5 text-sm">
                  <CheckCircle2 className="w-4 h-4" /> Redeemed - Thank you!
                </p>
                <p>Invoice: <strong className="tabular-nums">{voucher.redemption.posInvoiceNumber}</strong></p>
                <p>Saved: <strong className="tabular-nums">{formatInr(voucher.redemption.discountAppliedPaise)}</strong></p>
                <p>Net Paid: <strong className="tabular-nums">{formatInr(voucher.redemption.netPayablePaise)}</strong></p>
              </div>
            )}

            <div className="inline-block p-3 rounded-2xl bg-white border border-[#E6DEC8] shadow-xs">
              <img
                src={voucher.qrDataUrl}
                alt={`Voucher QR ${voucher.code}`}
                className="w-44 h-44 mx-auto"
              />
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#8A8275]">Voucher Code</p>
              <p className="font-mono text-3xl font-bold tracking-[0.12em] text-[#17181C] tabular-nums mt-1">
                {voucher.code}
              </p>
              <p className="text-xs text-[#635D53] mt-1.5">
                Min bill {formatInr(voucher.rule.minBillPaise)} · Max discount {formatInr(voucher.rule.maxDiscountPaise)} · Valid till{" "}
                {formatIstDateTime(voucher.expiresAt)}
              </p>
            </div>

            {voucher.rule.exclusionsText && (
              <p className="text-[11px] text-[#7A7265] bg-[#FAF7F2] rounded-xl p-3 border border-[#EEE7D7]">
                {voucher.rule.exclusionsText}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Button variant="outline" size="sm" onClick={() => void sharePass()}>
                <Share2 className="w-3.5 h-3.5" />
                {copied ? "Link Copied!" : "Save / Share"}
              </Button>
              <Link href={`/m/${voucher.outletSlug}`}>
                <Button variant="teal" size="sm" className="w-full">
                  <UtensilsCrossed className="w-3.5 h-3.5" /> View Menu
                </Button>
              </Link>
            </div>

            <Link
              href={`/f/${voucher.outletSlug}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B88B32] hover:underline pt-1"
            >
              <Star className="w-3.5 h-3.5" /> Share your visit feedback
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
