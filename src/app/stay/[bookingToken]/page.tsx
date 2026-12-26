"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, ShieldCheck, Loader2 } from "lucide-react";
import { Badge, Button, Card, Input, Select } from "@/components/ui";

interface StayData {
  bookingRef: string;
  guestName: string;
  roomCategory: string;
  nationality: string;
  status: string;
  cFormRequired: boolean;
  outlet: { name: string; city: string };
}

export default function PreArrivalCheckInPage() {
  const { bookingToken } = useParams<{ bookingToken: string }>();
  const [data, setData] = useState<StayData | null>(null);
  const [idDocType, setIdDocType] = useState("Aadhaar");
  const [idRefLast4, setIdRefLast4] = useState("");
  const [nationality, setNationality] = useState("Indian");
  const [signature, setSignature] = useState("");
  const [upsells, setUpsells] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/public/stay/${bookingToken}`)
      .then((r) => r.json())
      .then((d: { checkIn?: StayData }) => {
        if (d.checkIn) {
          setData(d.checkIn);
          setNationality(d.checkIn.nationality);
        }
      });
  }, [bookingToken]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/public/stay/${bookingToken}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idDocType,
          idRefLast4,
          nationality,
          grcSignatureData: `DIGITAL_GRC_SIGN:${signature}`,
          upsellSelections: upsells,
        }),
      });
      if (res.ok) setDone(true);
    } finally {
      setSaving(false);
    }
  }

  function toggleUpsell(label: string) {
    setUpsells((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen cream-gradient-hero flex items-center justify-center p-4 text-sm text-[#635D53]">
        Loading reservation...
      </div>
    );
  }

  return (
    <div className="min-h-screen cream-gradient-hero px-4 py-8 flex items-center justify-center">
      <Card className="max-w-lg w-full p-6 sm:p-8">
        <Badge variant="gold">Ref: {data.bookingRef}</Badge>
        <h1 className="font-display text-2xl font-semibold mt-2">
          Pre-Arrival Check-In
        </h1>
        <p className="text-sm text-[#635D53] mt-1">
          {data.outlet.name} · {data.roomCategory} for <strong>{data.guestName}</strong>
        </p>

        {done ? (
          <div className="mt-6 rounded-2xl bg-[#E8F4F2] border border-[#BFE0DA] p-5 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-[#1D7A6E] mx-auto" />
            <h2 className="font-semibold text-[#156056]">Express Check-In Completed!</h2>
            <p className="text-xs text-[#226E63]">
              Your digital GRC is signed and encrypted. Your room keys will be waiting at arrival.
              {nationality.toLowerCase() !== "indian" && " (C-Form flag noted for front desk.)"}
            </p>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="mt-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#5D574D] block mb-1">ID Document Type</label>
                <Select value={idDocType} onChange={(e) => setIdDocType(e.target.value)}>
                  <option value="Aadhaar">Aadhaar</option>
                  <option value="Passport">Passport</option>
                  <option value="Driving License">Driving License</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-[#5D574D] block mb-1">Last 4 digits (Encrypted)</label>
                <Input
                  required
                  placeholder="e.g. 4821"
                  value={idRefLast4}
                  onChange={(e) => setIdRefLast4(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#5D574D] block mb-1">Nationality</label>
              <Input
                required
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
              />
              {nationality.toLowerCase() !== "indian" && (
                <p className="text-[11px] text-[#8F6A1F] mt-1">
                  Foreign national C-Form verification flag will be prepared securely at front desk.
                </p>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-[#5D574D] block mb-1.5">Optional Arrival Upgrades</label>
              <div className="space-y-2">
                {["Early Check-In (10 AM) — ₹999", "Airport Transfer — ₹1,800", "Sunset Kayak for 2 — ₹1,200"].map((u) => (
                  <label key={u} className="flex items-center gap-2 text-xs rounded-xl border border-[#E6DEC8] bg-[#FAF7F2] px-3 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={upsells.includes(u)}
                      onChange={() => toggleUpsell(u)}
                      className="accent-[#1D7A6E]"
                    />
                    {u}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#5D574D] block mb-1">
                Digital GRC Signature (type full legal name)
              </label>
              <Input
                required
                placeholder={data.guestName}
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                className="font-display italic text-base"
              />
            </div>

            <Button type="submit" size="lg" variant="teal" className="w-full" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Complete Contactless Check-In
            </Button>
            <p className="text-[11px] text-[#7A7265] flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1D7A6E]" /> ID reference is encrypted at rest with AES-256-GCM
            </p>
          </form>
        )}
      </Card>
    </div>
  );
}
