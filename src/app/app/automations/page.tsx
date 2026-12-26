"use client";

import React, { useEffect, useState } from "react";
import { Play, Workflow } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui";

interface AutoRule {
  id: string;
  triggerType: string;
  name: string;
  active: boolean;
  channelPreference: string;
  sendTimeIst: string;
  template?: { name: string } | null;
}

export default function AutomationsPage() {
  const [rules, setRules] = useState<AutoRule[]>([]);
  const [jobs, setJobs] = useState<Array<{ id: string; jobName: string; status: string; durationMs: number; startedAt: string }>>([]);
  const [runResult, setRunResult] = useState("");

  async function load() {
    const res = await fetch("/api/app/automations");
    if (res.ok) {
      const d = (await res.json()) as { rules: AutoRule[]; jobs: typeof jobs };
      setRules(d.rules);
      setJobs(d.jobs);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function toggle(r: AutoRule) {
    await fetch("/api/app/automations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: r.id, active: !r.active }),
    });
    void load();
  }

  async function triggerDaily() {
    setRunResult("Running idempotent IST scheduler...");
    const res = await fetch("/api/app/automations", { method: "POST" });
    const d = (await res.json()) as { summary?: Record<string, number>; error?: string };
    if (res.ok && d.summary) {
      setRunResult(`Done! Birthdays: ${d.summary.birthdaysSent}, Win-backs: ${d.summary.winbacksSent}, RFM updated: ${d.summary.rfmUpdated}, Skipped/Idempotent: ${d.summary.skipped}`);
      void load();
    } else {
      setRunResult(d.error || "Failed to trigger job.");
    }
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="IST Idempotent Scheduler"
        title="Lifecycle Automations"
        description="Automated welcome passes, 9:00 AM IST birthday treats (Feb 29 safe), anniversaries, and dormant win-backs with duplicate protection."
        actions={
          <Button variant="teal" onClick={() => void triggerDaily()}>
            <Play className="w-4 h-4" /> Run Daily Job Now
          </Button>
        }
      />

      {runResult && (
        <div className="mb-5 rounded-xl bg-[#E8F4F2] border border-[#BFE0DA] px-4 py-3 text-xs text-[#156056]">
          {runResult}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        {rules.map((r) => (
          <Card key={r.id} className="p-5 flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Workflow className="w-4 h-4 text-[#B88B32]" />
                <Badge variant="gold">{r.triggerType}</Badge>
              </div>
              <h3 className="font-semibold text-base mt-2">{r.name}</h3>
              <p className="text-xs text-[#635D53] mt-1">
                {r.channelPreference} · Scheduled {r.sendTimeIst} IST
                {r.template ? ` · ${r.template.name}` : ""}
              </p>
            </div>
            <button
              onClick={() => void toggle(r)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                r.active ? "bg-[#1D7A6E] text-white" : "bg-[#E6DEC8] text-[#635D53]"
              }`}
            >
              {r.active ? "Active" : "Paused"}
            </button>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="font-display text-lg font-semibold mb-3">Recent Scheduler Runs</h2>
        <div className="space-y-2">
          {jobs.map((j) => (
            <div key={j.id} className="flex items-center justify-between text-xs border-b border-[#EEE7D7] pb-2">
              <span className="font-mono">{j.jobName}</span>
              <span className="text-[#635D53]">{j.durationMs}ms</span>
              <Badge variant={j.status === "SUCCESS" ? "teal" : "coral"}>{j.status}</Badge>
            </div>
          ))}
          {jobs.length === 0 && <p className="text-xs text-[#7A7265]">No runs logged yet - click &ldquo;Run Daily Job Now&rdquo; to execute.</p>}
        </div>
      </Card>
    </DashboardShell>
  );
}
