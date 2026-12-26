"use client";

import React, { useEffect, useState } from "react";
import { Star, CheckCircle2 } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { formatIstDateTime } from "@/lib/utils";

interface FeedbackRow {
  id: string;
  rating: number;
  comment?: string | null;
  status: string;
  clickedGoogleReviewLink: boolean;
  managerNote?: string | null;
  createdAt: string;
  outlet: { name: string };
  guest?: { fullName: string; phoneMasked: string } | null;
}

export default function ReviewsInboxPage() {
  const [feedbacks, setFeedbacks] = useState<FeedbackRow[]>([]);
  const [avgRating, setAvgRating] = useState("0.0");

  async function load() {
    const res = await fetch("/api/app/reviews");
    if (res.ok) {
      const d = (await res.json()) as { feedbacks: FeedbackRow[]; avgRating: string };
      setFeedbacks(d.feedbacks);
      setAvgRating(d.avgRating);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function resolve(id: string) {
    const managerNote = prompt("Add resolution note:") || "Resolved by manager";
    await fetch("/api/app/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "RESOLVED", managerNote }),
    });
    void load();
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Compliant Reputation Flow"
        title="Reviews & Resolution Inbox"
        description="Respond swiftly to 1–3★ dining alerts while tracking Google review link taps honestly."
        actions={<Badge variant="gold" className="text-sm px-3 py-1">Avg Rating: {avgRating} ★</Badge>}
      />

      <div className="space-y-4">
        {feedbacks.map((f) => (
          <Card key={f.id} className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${n <= f.rating ? "fill-[#C9A24B] text-[#B88B32]" : "text-[#DDD4BE]"}`}
                    />
                  ))}
                </div>
                <span className="text-sm font-semibold">{f.guest?.fullName || "Anonymous Guest"}</span>
                {f.clickedGoogleReviewLink && <Badge variant="teal">Tapped Google Review</Badge>}
              </div>
              <Badge variant={f.status === "RESOLVED" ? "teal" : f.status === "OPEN" ? "coral" : "gold"}>
                {f.status}
              </Badge>
            </div>
            <p className="text-sm text-[#4A453C]">{f.comment || "No comment left."}</p>
            {f.managerNote && (
              <p className="text-xs bg-[#FAF7F2] rounded-xl p-2.5 border border-[#E6DEC8] text-[#5D574D]">
                <strong>Manager note:</strong> {f.managerNote}
              </p>
            )}
            <div className="flex items-center justify-between text-xs text-[#8A8275]">
              <span>{f.outlet.name} · {formatIstDateTime(f.createdAt)}</span>
              {f.status !== "RESOLVED" && (
                <Button size="sm" variant="teal" onClick={() => void resolve(f.id)}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </DashboardShell>
  );
}
