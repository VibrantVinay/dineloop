import { NextResponse } from "next/server";
import { getEnv } from "@/env";
import { runDailyAutomationJob } from "@/lib/jobs/daily";

function isAuthorized(req: Request): boolean {
  const secret = getEnv().CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;
  const url = new URL(req.url);
  if (url.searchParams.get("secret") === secret) return true;
  return false;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
  }
  const summary = await runDailyAutomationJob();
  return NextResponse.json({ ok: true, summary });
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
  }
  const summary = await runDailyAutomationJob();
  return NextResponse.json({ ok: true, summary });
}
