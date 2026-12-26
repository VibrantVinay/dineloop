"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Download, ExternalLink, FileText } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, Input, PageHeader, Select } from "@/components/ui";

interface QrItem {
  id: string;
  code: string;
  label: string;
  placementType: string;
  targetUrl: string;
  scanCount: number;
  signupCount: number;
  qrDataUrl: string;
  outlet: { name: string };
}

export default function QrStudioPage() {
  const [qrCodes, setQrCodes] = useState<QrItem[]>([]);
  const [outlets, setOutlets] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [placementType, setPlacementType] = useState("TABLE_TENT");
  const [outletId, setOutletId] = useState("");
  const [roomNumber, setRoomNumber] = useState("");

  async function load() {
    const res = await fetch("/api/app/qr");
    if (res.ok) {
      const d = (await res.json()) as { qrCodes: QrItem[]; outlets: Array<{ id: string; name: string }> };
      setQrCodes(d.qrCodes);
      setOutlets(d.outlets);
      if (d.outlets[0] && !outletId) setOutletId(d.outlets[0].id);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createQr(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outletId, label, placementType, roomNumber: roomNumber || undefined }),
    });
    if (res.ok) {
      setLabel("");
      setRoomNumber("");
      setOpen(false);
      void load();
    }
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Dynamic Acquisition Studio"
        title="QR Studio & Printable Kits"
        description="Create trackable QRs for tables, bill folders, counters, takeaway bags, waiters, or hotel rooms — download print-ready PDF table tents."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="w-4 h-4" /> Create Dynamic QR
          </Button>
        }
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {qrCodes.map((q) => {
          const conv = q.scanCount > 0 ? Math.round((q.signupCount / q.scanCount) * 100) : 0;
          return (
            <Card key={q.id} hover className="p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <Badge variant="gold">{q.placementType.replace("_", " ")}</Badge>
                <span className="font-mono text-xs text-[#7A7265]">{q.code}</span>
              </div>
              <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F2] p-3 mb-3 flex items-center justify-center">
                <img src={q.qrDataUrl} alt={q.label} className="w-36 h-36 rounded-lg bg-white p-1" />
              </div>
              <h3 className="font-semibold text-sm text-[#17181C]">{q.label}</h3>
              <p className="text-xs text-[#635D53] mt-0.5 tabular-nums">
                {q.scanCount} scans · {q.signupCount} sign-ups ({conv}%)
              </p>

              <div className="mt-4 pt-3 border-t border-[#EEE7D7] grid grid-cols-3 gap-1.5">
                <a href={`/api/app/qr/${q.id}/asset?format=svg`} className="inline-flex">
                  <Button variant="outline" size="sm" className="w-full px-1.5">
                    <Download className="w-3 h-3" /> SVG
                  </Button>
                </a>
                <a href={`/api/app/qr/${q.id}/asset?format=png`} className="inline-flex">
                  <Button variant="outline" size="sm" className="w-full px-1.5">
                    <Download className="w-3 h-3" /> PNG
                  </Button>
                </a>
                <a href={`/api/app/qr/${q.id}/asset?format=pdf`} className="inline-flex">
                  <Button variant="teal" size="sm" className="w-full px-1.5">
                    <FileText className="w-3 h-3" /> PDF
                  </Button>
                </a>
              </div>
              <Link href={q.targetUrl} className="mt-2 text-center text-[11px] font-medium text-[#B88B32] hover:underline inline-flex items-center justify-center gap-1">
                Open live destination <ExternalLink className="w-3 h-3" />
              </Link>
            </Card>
          );
        })}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-6">
            <h2 className="font-display text-xl font-semibold mb-4">Create Dynamic QR</h2>
            <form onSubmit={(e) => void createQr(e)} className="space-y-3.5">
              <div>
                <label className="text-xs font-medium text-[#5D574D] block mb-1">Outlet</label>
                <Select value={outletId} onChange={(e) => setOutletId(e.target.value)}>
                  {outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-[#5D574D] block mb-1">Label</label>
                <Input required placeholder="Table #8 — Terrace" value={label} onChange={(e) => setLabel(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-[#5D574D] block mb-1">Placement Type</label>
                <Select value={placementType} onChange={(e) => setPlacementType(e.target.value)}>
                  <option value="TABLE_TENT">Table Tent</option>
                  <option value="BILL_FOLDER">Bill Folder Card</option>
                  <option value="COUNTER_POS">Counter POS Standee</option>
                  <option value="TAKEAWAY_BAG">Takeaway Bag Flyer</option>
                  <option value="WAITER_TAG">Waiter Badge</option>
                  <option value="PARTNER_REFERRAL">Partner / Cab Referral</option>
                  <option value="IN_ROOM">Hotel In-Room QR</option>
                  <option value="WIFI_PORTAL">Wi-Fi Captive Portal</option>
                </Select>
              </div>
              {placementType === "IN_ROOM" && (
                <div>
                  <label className="text-xs font-medium text-[#5D574D] block mb-1">Room Number</label>
                  <Input placeholder="e.g. 204" value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} />
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" className="flex-1">Create QR</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
