"use client";

import React, { useEffect, useState } from "react";
import { Plus, KeyRound, Trophy } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui";

interface StaffRow {
  id: string;
  name: string;
  staffCode: string;
  roleLabel: string;
  upiId?: string | null;
  canOverrideMinBill: boolean;
  totalQrSignups: number;
  _count: { redemptions: number };
}

export default function StaffPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [outlets, setOutlets] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [staffCode, setStaffCode] = useState("");
  const [pin, setPin] = useState("");

  async function load() {
    const res = await fetch("/api/app/staff");
    if (res.ok) {
      const d = (await res.json()) as { staff: StaffRow[]; outlets: typeof outlets };
      setStaff(d.staff);
      setOutlets(d.outlets);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function addStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!outlets[0]) return;
    const res = await fetch("/api/app/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outletId: outlets[0].id, name, staffCode, pin }),
    });
    if (res.ok) {
      setOpen(false);
      setName("");
      setStaffCode("");
      setPin("");
      void load();
    }
  }

  async function resetPin(id: string) {
    const newPin = prompt("Enter new 4-digit PIN:");
    if (!newPin || !/^\d{4}$/.test(newPin)) return;
    await fetch("/api/app/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, newPin }),
    });
    alert("PIN updated securely.");
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Team & Anti-Fraud PINs"
        title="Staff Accounts & Leaderboard"
        description="Reset 4-digit redemption PINs, track waiter QR sign-up performance, and configure direct UPI tipping IDs."
        actions={<Button onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Add Staff</Button>}
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {staff.map((s) => (
          <Card key={s.id} className="p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-base">{s.name}</h3>
                <p className="text-xs text-[#635D53]">{s.roleLabel} · <span className="font-mono">{s.staffCode}</span></p>
              </div>
              {s.totalQrSignups > 0 && (
                <Badge variant="gold"><Trophy className="w-3 h-3" /> {s.totalQrSignups} QR</Badge>
              )}
            </div>
            <div className="text-xs text-[#555046] space-y-1">
              <p>Redemptions verified: <strong>{s._count.redemptions}</strong></p>
              {s.upiId && <p>Direct UPI Tip ID: <span className="font-mono">{s.upiId}</span></p>}
            </div>
            <Button size="sm" variant="outline" className="w-full" onClick={() => void resetPin(s.id)}>
              <KeyRound className="w-3.5 h-3.5" /> Reset 4-Digit PIN
            </Button>
          </Card>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <Card className="max-w-sm w-full p-6">
            <h2 className="font-display text-xl font-semibold mb-4">Add Staff Member</h2>
            <form onSubmit={(e) => void addStaff(e)} className="space-y-3">
              <Input required placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
              <Input required placeholder="Staff Code (e.g. CSH02)" value={staffCode} onChange={(e) => setStaffCode(e.target.value)} />
              <Input required maxLength={4} placeholder="4-digit PIN" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" className="flex-1">Save</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
