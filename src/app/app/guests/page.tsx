"use client";

import React, { useEffect, useState } from "react";
import { Download, Search, MessageCircle, ShieldAlert, Upload } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui";
import { formatInr, formatMonthDay } from "@/lib/utils";

interface GuestRow {
  id: string;
  fullName: string;
  phoneMasked: string;
  birthdayDay?: number | null;
  birthdayMonth?: number | null;
  totalVisits: number;
  lifetimeSpendPaise: number;
  rfmSegment: string;
  optedInPromo: boolean;
  sourceQrCode?: string | null;
  whatsAppUrl: string;
}

const SEGMENTS = ["ALL", "CHAMPION", "LOYAL", "NEW_ONE_TIMER", "AT_RISK", "DORMANT"];

export default function GuestsPage() {
  const [guests, setGuests] = useState<GuestRow[]>([]);
  const [segment, setSegment] = useState("ALL");
  const [q, setQ] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState("name,phone\nArjun Nair,9847055667");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [msg, setMsg] = useState("");

  async function load(seg = segment, query = q) {
    const res = await fetch(`/api/app/guests?segment=${seg}&q=${encodeURIComponent(query)}`);
    if (res.ok) {
      const d = (await res.json()) as { guests: GuestRow[] };
      setGuests(d.guests);
    }
  }

  useEffect(() => {
    void load();
  }, [segment]);

  async function importCsv() {
    const res = await fetch("/api/app/guests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "import_csv", csvText, consentConfirmed }),
    });
    const d = (await res.json()) as { imported?: number; skipped?: number; error?: string };
    if (res.ok) {
      setMsg(`Imported ${d.imported} guests (${d.skipped} duplicates/invalid skipped).`);
      setImportOpen(false);
      void load();
    } else {
      setMsg(d.error || "Import failed");
    }
  }

  async function dpdpAction(guestId: string, action: "dpdp_export" | "dpdp_erase") {
    if (action === "dpdp_erase" && !confirm("Erase & anonymize this guest record per DPDP right-to-erasure?")) {
      return;
    }
    const res = await fetch("/api/app/guests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, guestId }),
    });
    if (res.ok) {
      if (action === "dpdp_export") {
        const d = await res.json();
        const blob = new Blob([JSON.stringify(d.exportData, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `guest-dpdp-${guestId.slice(-6)}.json`;
        a.click();
      } else {
        setMsg("Guest anonymized successfully while preserving financial aggregates.");
        void load();
      }
    }
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="DPDP Guest Vault & RFM"
        title="Guest Directory"
        description="Search guests, filter by RFM loyalty segment, send direct WhatsApp messages straight from your DB, or handle DPDP exports & erasure."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="w-4 h-4" /> Import CSV
            </Button>
            <a href="/api/app/guests?export=csv">
              <Button variant="teal" size="sm">
                <Download className="w-4 h-4" /> Export CSV
              </Button>
            </a>
          </>
        }
      />

      {msg && (
        <div className="mb-4 rounded-xl bg-[#E8F4F2] border border-[#BFE0DA] px-4 py-2.5 text-xs text-[#156056]">
          {msg}
        </div>
      )}

      <Card className="p-4 mb-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A8275] absolute left-3 top-3" />
            <Input
              placeholder="Search by name, masked phone, or QR code..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void load(segment, q)}
              className="pl-9"
            />
          </div>
          <Button variant="outline" onClick={() => void load(segment, q)}>Search</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {SEGMENTS.map((s) => (
            <button
              key={s}
              onClick={() => setSegment(s)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                segment === s
                  ? "bg-[#17181C] text-white border-[#17181C]"
                  : "bg-[#FAF7F2] text-[#5D574D] border-[#E6DEC8] hover:border-[#C9B382]"
              }`}
            >
              {s.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F3EEE4] text-[11px] uppercase tracking-wider text-[#635D53]">
              <tr>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Birthday</th>
                <th className="px-4 py-3">Visits / Spend</th>
                <th className="px-4 py-3">Segment</th>
                <th className="px-4 py-3">Promo Consent</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEE7D7]">
              {guests.map((g) => (
                <tr key={g.id} className="hover:bg-[#FAF7F2]/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#17181C]">{g.fullName}</p>
                    <p className="text-xs text-[#635D53] tabular-nums">{g.phoneMasked}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#555046]">{formatMonthDay(g.birthdayDay, g.birthdayMonth)}</td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    <strong>{g.totalVisits}</strong> visits · {formatInr(g.lifetimeSpendPaise)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        g.rfmSegment === "CHAMPION"
                          ? "teal"
                          : g.rfmSegment === "LOYAL"
                            ? "gold"
                            : g.rfmSegment === "DORMANT"
                              ? "coral"
                              : "neutral"
                      }
                    >
                      {g.rfmSegment.replace(/_/g, " ")}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={g.optedInPromo ? "teal" : "neutral"}>
                      {g.optedInPromo ? "Opted In" : "Utility Only"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <a href={g.whatsAppUrl} target="_blank" rel="noopener noreferrer" title="Send normal WhatsApp message via wa.me">
                        <Button size="sm" variant="teal" className="px-2">
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </Button>
                      </a>
                      <Button size="sm" variant="outline" className="px-2" onClick={() => void dpdpAction(g.id, "dpdp_export")}>
                        JSON
                      </Button>
                      <Button size="sm" variant="ghost" className="px-2 text-[#A84336]" onClick={() => void dpdpAction(g.id, "dpdp_erase")} title="DPDP Right to Erasure">
                        <ShieldAlert className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {importOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold">Import Guests (CSV)</h2>
            <p className="text-xs text-[#635D53]">
              Duplicates are skipped automatically. Imported records default to Utility-only until promotional consent is captured.
            </p>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-xl border border-[#DDD4BE] bg-[#FAF7F2] p-3 font-mono text-xs"
            />
            <label className="flex items-start gap-2 text-xs text-[#555046] cursor-pointer">
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                className="mt-0.5 accent-[#1D7A6E]"
              />
              I confirm these records were collected lawfully with guest notice.
            </label>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setImportOpen(false)}>Cancel</Button>
              <Button className="flex-1" onClick={() => void importCsv()}>Import</Button>
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
