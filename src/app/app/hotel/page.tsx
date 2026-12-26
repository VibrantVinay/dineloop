"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, ExternalLink, Hotel } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui";

interface HotelPayload {
  outlets: Array<{ id: string; name: string; slug: string }>;
  rooms: Array<{ id: string; roomNumber: string; category: string; floor: string; outlet: { slug: string } }>;
  checkIns: Array<{ id: string; bookingToken: string; bookingRef: string; guestName: string; roomCategory: string; cFormRequired: boolean; status: string }>;
  requests: Array<{ id: string; type: string; roomLabel?: string | null; guestName?: string | null; message: string; status: string }>;
}

export default function HotelSuitePage() {
  const [data, setData] = useState<HotelPayload | null>(null);
  const [open, setOpen] = useState(false);
  const [roomNumber, setRoomNumber] = useState("");
  const [category, setCategory] = useState("Deluxe Suite");

  async function load() {
    const res = await fetch("/api/app/hotel");
    if (res.ok) setData((await res.json()) as HotelPayload);
  }

  useEffect(() => {
    void load();
  }, []);

  async function addRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.outlets[0]) return;
    const res = await fetch("/api/app/hotel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outletId: data.outlets[0].id, roomNumber, category }),
    });
    if (res.ok) {
      setOpen(false);
      setRoomNumber("");
      void load();
    }
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Hospitality Pro Suite"
        title="Hotel Rooms, Check-Ins & Banquets"
        description="Generate in-room QR hubs, track contactless pre-arrival check-ins (with foreign-guest C-Form flags), and manage banquet inquiries."
        actions={
          <>
            <Link href="/staff/housekeeping">
              <Button variant="outline" size="sm">Housekeeping Board</Button>
            </Link>
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="w-4 h-4" /> Add Room
            </Button>
          </>
        }
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {data?.rooms.map((r) => (
          <Card key={r.id} hover className="p-5">
            <div className="flex items-center justify-between mb-2">
              <Badge variant="gold">Room {r.roomNumber}</Badge>
              <Hotel className="w-4 h-4 text-[#B88B32]" />
            </div>
            <h3 className="font-semibold text-sm">{r.category}</h3>
            <p className="text-xs text-[#635D53] mt-0.5">Floor {r.floor}</p>
            <Link href={`/h/${r.outlet.slug}/${r.roomNumber}`} target="_blank" className="block mt-3">
              <Button variant="outline" size="sm" className="w-full">
                Open In-Room Hub <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </Card>
        ))}
        {data?.rooms.length === 0 && (
          <Card className="p-6 text-xs text-[#635D53] col-span-full">
            Sign in as <strong>Malabar Crest Resort</strong> (<code>owner@malabarcrest.in</code>) to explore pre-seeded hotel rooms, or click &ldquo;Add Room&rdquo;.
          </Card>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold mb-3">Pre-Arrival Check-In Queue</h2>
          <div className="space-y-3">
            {data?.checkIns.map((c) => (
              <div key={c.id} className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F2] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{c.guestName} · <span className="font-mono text-xs">{c.bookingRef}</span></p>
                  <p className="text-xs text-[#635D53]">{c.roomCategory}</p>
                  <div className="flex gap-1.5 mt-1">
                    <Badge variant={c.status === "SUBMITTED" ? "teal" : "gold"}>{c.status}</Badge>
                    {c.cFormRequired && <Badge variant="coral">C-Form Required</Badge>}
                  </div>
                </div>
                <Link href={`/stay/${c.bookingToken}`} target="_blank">
                  <Button size="sm" variant="outline">Open Form</Button>
                </Link>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold mb-3">Service Requests &amp; Banquet Leads</h2>
          <div className="space-y-3">
            {data?.requests.map((req) => (
              <div key={req.id} className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F2] p-3.5">
                <div className="flex justify-between items-center mb-1">
                  <Badge variant={req.type === "BANQUET_LEAD" ? "gold" : "teal"}>{req.type.replace("_", " ")}</Badge>
                  <span className="text-xs text-[#635D53]">{req.roomLabel ? `Room ${req.roomLabel}` : req.status}</span>
                </div>
                <p className="text-xs text-[#4A453C]">{req.message}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <Card className="max-w-sm w-full p-6">
            <h2 className="font-display text-xl font-semibold mb-4">Add Hotel Room</h2>
            <form onSubmit={(e) => void addRoom(e)} className="space-y-3">
              <Input required placeholder="Room Number (e.g. 401)" value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} />
              <Input required placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" className="flex-1">Create</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
