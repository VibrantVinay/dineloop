"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Wifi, Coffee, Sparkles, CheckCircle2, Send, MapPin } from "lucide-react";
import { Badge, Button, Card, Input, Select } from "@/components/ui";
import { ConciergeWidget } from "@/components/ConciergeWidget";

export function HotelRoomHubClient({
  outletSlug,
  venueName,
  roomNumber,
  wifiSsid,
  wifiPassword,
  breakfastTimings,
  localNotes,
}: {
  outletSlug: string;
  venueName: string;
  roomNumber: string;
  wifiSsid?: string | null;
  wifiPassword?: string | null;
  breakfastTimings?: string | null;
  localNotes?: string | null;
}) {
  const [type, setType] = useState("HOUSEKEEPING");
  const [message, setMessage] = useState("");
  const [guestName, setGuestName] = useState("");
  const [sent, setSent] = useState(false);

  async function submitReq(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/public/hotel/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outletSlug, roomNumber, type, guestName, message }),
    });
    if (res.ok) {
      setSent(true);
      setMessage("");
    }
  }

  return (
    <div className="min-h-screen cream-gradient-hero px-4 py-8">
      <div className="max-w-lg mx-auto space-y-4">
        <Card className="bg-[#17181C] text-white p-6 border-none">
          <Badge variant="gold">Room {roomNumber}</Badge>
          <h1 className="font-display text-2xl font-semibold mt-2">{venueName}</h1>
          <p className="text-xs text-[#C7BFAF] mt-1">In-Room Digital Concierge</p>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <Wifi className="w-5 h-5 text-[#1D7A6E] mb-2" />
            <p className="text-xs font-semibold text-[#17181C]">Guest Wi-Fi</p>
            <p className="text-xs text-[#635D53] mt-0.5 break-all">{wifiSsid || "Ask Front Desk"}</p>
            {wifiPassword && (
              <p className="text-[11px] font-mono bg-[#FAF7F2] rounded px-2 py-1 mt-1.5 text-[#17181C]">
                {wifiPassword}
              </p>
            )}
          </Card>
          <Card className="p-4">
            <Coffee className="w-5 h-5 text-[#B88B32] mb-2" />
            <p className="text-xs font-semibold text-[#17181C]">Breakfast</p>
            <p className="text-xs text-[#635D53] mt-0.5">{breakfastTimings || "7:30 AM – 10:30 AM"}</p>
          </Card>
        </div>

        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold mb-3 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B88B32]" /> Request a Service
          </h2>
          {sent && (
            <div className="mb-3 rounded-xl bg-[#E8F4F2] border border-[#BFE0DA] px-3 py-2.5 text-xs text-[#156056] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> Sent to Housekeeping &amp; Concierge desk!
            </div>
          )}
          <form onSubmit={(e) => void submitReq(e)} className="space-y-3">
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="HOUSEKEEPING">Housekeeping / Towels / Cleaning</option>
              <option value="LAUNDRY">Laundry &amp; Pressing</option>
              <option value="MAINTENANCE">AC / Maintenance</option>
              <option value="SPA">Spa &amp; Ayurveda Booking</option>
              <option value="LATE_CHECKOUT">Late Checkout Request</option>
              <option value="CONCIERGE">Concierge / Cab Booking</option>
            </Select>
            <Input
              placeholder="Your name (optional)"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
            <textarea
              required
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we make your stay memorable?"
              className="w-full rounded-xl border border-[#DDD4BE] bg-[#FAF7F2] p-3 text-sm focus:outline-none focus:border-[#B88B32]"
            />
            <Button type="submit" variant="teal" className="w-full">
              <Send className="w-4 h-4" /> Send Request
            </Button>
          </form>
        </Card>

        {localNotes && (
          <Card className="p-4 flex items-start gap-2.5 text-xs text-[#5D574D]">
            <MapPin className="w-4 h-4 text-[#B88B32] shrink-0 mt-0.5" />
            <p>{localNotes}</p>
          </Card>
        )}

        <Link href={`/m/${outletSlug}`} className="block">
          <Button variant="outline" className="w-full">Browse Dining &amp; Room Service Menu</Button>
        </Link>
      </div>
      <ConciergeWidget outletSlug={outletSlug} />
    </div>
  );
}
