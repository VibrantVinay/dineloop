import { NextResponse } from "next/server";
import { z } from "zod";
import { askAiConcierge } from "@/lib/adapters/ai";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const conciergeSchema = z.object({
  question: z.string().trim().min(2).max(500),
  outletSlug: z.string().optional(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`concierge:${getClientIp(req)}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many questions right now. Please wait a moment." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = conciergeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter a valid question." }, { status: 400 });
    }

    let outletContext: string | undefined;
    let faqs: Array<{ question: string; answer: string }> = [];

    if (parsed.data.outletSlug) {
      const outlet = await prisma.outlet.findUnique({
        where: { slug: parsed.data.outletSlug },
        select: {
          name: true,
          address: true,
          breakfastTimings: true,
          localNotes: true,
          aiFaqKnowledge: {
            where: { active: true },
            select: { question: true, answer: true },
            take: 12,
          },
        },
      });
      if (outlet) {
        outletContext = `Venue: ${outlet.name}, Address: ${outlet.address}, Breakfast: ${outlet.breakfastTimings || "N/A"}, Notes: ${outlet.localNotes || "N/A"}`;
        faqs = outlet.aiFaqKnowledge;
      }
    }

    const result = await askAiConcierge({
      question: parsed.data.question,
      outletContext,
      faqs,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Concierge is temporarily unavailable." }, { status: 500 });
  }
}
