import type { RfmSegment } from "@prisma/client";

export interface RfmInput {
  totalVisits: number;
  lifetimeSpendPaise: number;
  lastVisitAt: Date | null;
  now?: Date;
}

export function classifyRfmSegment(input: RfmInput): RfmSegment {
  const now = input.now ?? new Date();
  const daysSinceLast = input.lastVisitAt
    ? Math.floor((now.getTime() - input.lastVisitAt.getTime()) / (86400 * 1000))
    : 999;

  if (daysSinceLast >= 60) {
    return "DORMANT";
  }
  if (daysSinceLast >= 30) {
    return "AT_RISK";
  }
  if (input.totalVisits >= 5 && input.lifetimeSpendPaise >= 400000) {
    return "CHAMPION";
  }
  if (input.totalVisits >= 3) {
    return "LOYAL";
  }
  return "NEW_ONE_TIMER";
}

export const RFM_LABELS: Record<RfmSegment, { label: string; hint: string; color: string }> = {
  CHAMPION: {
    label: "Champion",
    hint: "5+ visits & high spend - protect margins, send VIP perks",
    color: "emerald",
  },
  LOYAL: {
    label: "Loyal",
    hint: "3+ visits - great for new menu & chef special drops",
    color: "gold",
  },
  NEW_ONE_TIMER: {
    label: "New / 1-Timer",
    hint: "First visit - nudge second visit with time-locked voucher",
    color: "sky",
  },
  AT_RISK: {
    label: "At Risk (30–59d)",
    hint: "Slipping away - send friendly win-back reminder",
    color: "amber",
  },
  DORMANT: {
    label: "Dormant (60d+)",
    hint: "Inactive 60+ days - high-incentive comeback offer",
    color: "rose",
  },
};
