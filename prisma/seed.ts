import { PrismaClient, RfmSegment, PlacementType } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const prisma = new PrismaClient();

function encryptForSeed(plainText: string): string {
  const secret = process.env.ENCRYPTION_KEY;
  const key =
    secret && /^[0-9a-fA-F]{64}$/.test(secret)
      ? Buffer.from(secret, "hex")
      : crypto
          .createHash("sha256")
          .update(process.env.SESSION_SECRET || "dev-only-dineloop-session-secret-change-in-production")
          .digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}:${cipher.getAuthTag().toString("hex")}:${encrypted.toString("hex")}`;
}

function maskPhone(phone: string): string {
  if (phone.startsWith("+91") && phone.length === 13) {
    const l = phone.slice(3);
    return `+91 ${l.slice(0, 5)} ••${l.slice(7)}`;
  }
  return phone;
}

function getIstToday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date());
  const m: Record<string, number> = {};
  for (const p of parts) {
    if (p.type === "day" || p.type === "month" || p.type === "year") m[p.type] = Number(p.value);
  }
  return { day: m.day, month: m.month, year: m.year };
}

const FIRST_NAMES = [
  "Aarav", "Ananya", "Arjun", "Meera", "Karthik", "Divya", "Rohan", "Nisha",
  "Vikram", "Priya", "Siddharth", "Lakshmi", "Nikhil", "Kavya", "Aditya", "Sneha",
  "Rahul", "Pooja", "Vishnu", "Aparna", "Deepak", "Shruti", "Suresh", "Malavika",
  "Harish", "Gowri", "Naveen", "Keerthi", "Akhil", "Nandini", "Pranav", "Reshma",
  "Abhinav", "Amrita", "Kiran", "Swathi", "Manoj", "Bhavna", "Ashwin", "Radhika",
  "Varun", "Chitra", "Gautam", "Isha", "Sanjay", "Tanvi", "Rakesh", "Revathi",
  "Joseph", "Maria", "Faisal", "Aisha", "Mathew", "Hannah", "Salman", "Zoya",
  "Dev", "Tara", "Yash", "Aditi", "Kunal", "Sana",
];

const LAST_NAMES = [
  "Nair", "Menon", "Pillai", "Sharma", "Iyer", "Krishnan", "Verma", "Rao",
  "Patel", "Kumar", "George", "Thomas", "Hassan", "Shetty", "Nambiar", "Kurian",
];

async function main() {
  console.log("Seeding DineLoop database...");

  // 1. Subscription Plans
  const starter = await prisma.subscriptionPlan.upsert({
    where: { code: "STARTER" },
    update: {},
    create: {
      code: "STARTER",
      name: "Starter",
      description: "Core QR guest capture, 10% next-visit time-locked vouchers & PIN verification.",
      priceInrPaise: 79900,
      maxOutlets: 1,
      maxMonthlyMessages: 500,
      includedCreditsPaise: 15000,
      sortOrder: 1,
      featureFlags: {
        qrStudio: true,
        vouchers: true,
        pinVerify: true,
        campaigns: false,
        reviews: true,
        menuOrders: false,
        hotelSuite: false,
        aiConcierge: true,
      },
    },
  });

  const growth = await prisma.subscriptionPlan.upsert({
    where: { code: "GROWTH" },
    update: {},
    create: {
      code: "GROWTH",
      name: "Growth",
      description: "Automated birthdays, win-back campaigns, RFM segments, reviews, stamp cards & QR menu.",
      priceInrPaise: 199900,
      maxOutlets: 3,
      maxMonthlyMessages: 3000,
      includedCreditsPaise: 50000,
      sortOrder: 2,
      featureFlags: {
        qrStudio: true,
        vouchers: true,
        pinVerify: true,
        campaigns: true,
        automations: true,
        reviews: true,
        loyalty: true,
        menuOrders: true,
        reservations: true,
        hotelSuite: false,
        aiConcierge: true,
      },
    },
  });

  const pro = await prisma.subscriptionPlan.upsert({
    where: { code: "HOSPITALITY_PRO" },
    update: {},
    create: {
      code: "HOSPITALITY_PRO",
      name: "Hospitality Pro",
      description: "Full multi-outlet HQ + Hotel In-Room QR Hub, pre-arrival check-in, housekeeping & banquet leads.",
      priceInrPaise: 399900,
      maxOutlets: 15,
      maxMonthlyMessages: 10000,
      includedCreditsPaise: 150000,
      sortOrder: 3,
      featureFlags: {
        qrStudio: true,
        vouchers: true,
        pinVerify: true,
        campaigns: true,
        automations: true,
        reviews: true,
        loyalty: true,
        menuOrders: true,
        reservations: true,
        hotelSuite: true,
        multiOutlet: true,
        aiConcierge: true,
      },
    },
  });

  // 2. Platform Rate Config (ex-GST INR paise)
  const rates = [
    { channel: "WHATSAPP" as const, category: "MARKETING" as const, ratePaiseExGst: 88, description: "Meta WhatsApp Marketing (India)" },
    { channel: "WHATSAPP" as const, category: "UTILITY" as const, ratePaiseExGst: 15, description: "Meta WhatsApp Utility Pass (India)" },
    { channel: "SMS" as const, category: "MARKETING" as const, ratePaiseExGst: 22, description: "TRAI DLT Promo SMS (-P)" },
    { channel: "SMS" as const, category: "UTILITY" as const, ratePaiseExGst: 18, description: "TRAI DLT Transactional/Service SMS (-T/-S)" },
  ];
  for (const r of rates) {
    await prisma.platformRateConfig.upsert({
      where: { channel_category: { channel: r.channel, category: r.category } },
      update: {},
      create: { ...r, gstPercent: 18, inrBillingReady: true },
    });
  }

  // 3. System Message Templates (including India festivals)
  const templateSeeds = [
    {
      name: "Welcome Next-Visit Voucher",
      channel: "WHATSAPP" as const,
      category: "UTILITY" as const,
      dltHeaderType: "TRANSACTIONAL" as const,
      metaTemplateName: "dineloop_welcome_voucher",
      bodyText: "Hi {{name}}! Thank you for visiting {{venue}}. Your 10% off next-visit voucher code is {{code}}. It unlocks in 4 hours and is valid for 30 days. Show this code at billing!",
    },
    {
      name: "Birthday Celebration Offer",
      channel: "WHATSAPP" as const,
      category: "MARKETING" as const,
      dltHeaderType: "PROMO" as const,
      metaTemplateName: "dineloop_birthday_treat",
      bodyText: "Happy Birthday {{name}}! Celebrate your special week at {{venue}} with 15% off your table + a complimentary dessert. Code: {{code}}. Valid 14 days. Reply STOP to opt out.",
    },
    {
      name: "Anniversary Dinner Treat",
      channel: "WHATSAPP" as const,
      category: "MARKETING" as const,
      dltHeaderType: "PROMO" as const,
      bodyText: "Warmest Anniversary wishes {{name}}! Enjoy a complimentary signature dessert when you dine with us at {{venue}} this week. Code: {{code}}. Reply STOP to opt out.",
    },
    {
      name: "30-Day Win-Back",
      channel: "WHATSAPP" as const,
      category: "MARKETING" as const,
      dltHeaderType: "PROMO" as const,
      bodyText: "We miss seeing you at {{venue}}, {{name}}! Here is ₹150 off your next dinner (min bill ₹799). Use code {{code}} before {{expiry}}. Reply STOP to opt out.",
    },
    {
      name: "Onam Sadhya Special",
      channel: "WHATSAPP" as const,
      category: "MARKETING" as const,
      festivalTag: "Onam",
      bodyText: "Happy Onam {{name}}! Pre-book our 26-item Royal Onam Sadhya at {{venue}} and enjoy priority seating + complimentary Payasam takeaway. Reply STOP to opt out.",
    },
    {
      name: "Vishu Feast Drop",
      channel: "WHATSAPP" as const,
      category: "MARKETING" as const,
      festivalTag: "Vishu",
      bodyText: "Vishu Ashamsakal {{name}}! Bring the family to {{venue}} for our curated Vishu Sadhya menu. Reserve early! Reply STOP to opt out.",
    },
    {
      name: "Diwali Festive Table",
      channel: "WHATSAPP" as const,
      category: "MARKETING" as const,
      festivalTag: "Diwali",
      bodyText: "Happy Diwali {{name}}! Light up the evening at {{venue}} with our festive chef's tasting platter & 10% off group tables. Reply STOP to opt out.",
    },
    {
      name: "Christmas & New Year Gala",
      channel: "WHATSAPP" as const,
      category: "MARKETING" as const,
      festivalTag: "Christmas",
      bodyText: "Season's Greetings {{name}}! Reserve your Christmas Eve or NYE table at {{venue}} for live music & special holiday cocktails. Reply STOP to opt out.",
    },
    {
      name: "Slow-Day Lunch Flash Deal",
      channel: "SMS" as const,
      category: "MARKETING" as const,
      dltHeaderType: "PROMO" as const,
      dltTemplateId: "1107169000012345678",
      bodyText: "Hi {{name}}, weekday treat at {{venue}}! Show code {{code}} today 12-4 PM for 15% off lunch. Reply STOP to opt out.",
    },
  ];

  const existingTemplates = await prisma.messageTemplate.findMany({ where: { tenantId: null } });
  const templatesMap = new Map<string, string>();
  for (const t of existingTemplates) templatesMap.set(t.name, t.id);

  for (const ts of templateSeeds) {
    if (!templatesMap.has(ts.name)) {
      const created = await prisma.messageTemplate.create({
        data: { ...ts, tenantId: null, metaApprovalStatus: "APPROVED" },
      });
      templatesMap.set(ts.name, created.id);
    }
  }

  // 4. Super-Admin
  const adminHash = await bcrypt.hash("Admin@2026!", 10);
  const ownerHash = await bcrypt.hash("Owner@2026!", 10);
  const cashierHash = await bcrypt.hash("Staff@2026!", 10);
  const pin1234Hash = await bcrypt.hash("1234", 10);
  const pin4321Hash = await bcrypt.hash("4321", 10);

  await prisma.user.upsert({
    where: { email: "admin@dineloop.in" },
    update: {},
    create: {
      email: "admin@dineloop.in",
      name: "DineLoop Platform Admin",
      passwordHash: adminHash,
      role: "SUPER_ADMIN",
    },
  });

  // 5. TENANT 1 - Spice Courtyard (Casual Dining, Kochi - Growth Plan)
  const spiceTenant = await prisma.tenant.upsert({
    where: { slug: "spice-courtyard" },
    update: {},
    create: {
      name: "Spice Courtyard",
      slug: "spice-courtyard",
      businessType: "RESTAURANT",
      planId: growth.id,
      subscriptionStatus: "ACTIVE",
      featureFlags: growth.featureFlags as object,
      brandConfig: {
        theme: "cream",
        primaryColor: "#B88B32",
        accentColor: "#1D7A6E",
        tagline: "Coastal Kerala Kitchen · Panampilly Nagar, Kochi",
      },
      fssaiNumber: "11324007001892",
      gstin: "32AABCS1429B1Z5",
      monthlyPromoCap: 4,
      dpaAcceptedAt: new Date("2026-09-01T10:00:00Z"),
      dltVerified: true,
      metaVerified: true,
    },
  });

  await prisma.creditWallet.upsert({
    where: { tenantId: spiceTenant.id },
    update: {},
    create: { tenantId: spiceTenant.id, balancePaise: 248000 }, // ₹2,480
  });

  const spiceOutlet = await prisma.outlet.upsert({
    where: { slug: "spice-courtyard-kochi" },
    update: {},
    create: {
      tenantId: spiceTenant.id,
      name: "Spice Courtyard - Panampilly Nagar",
      slug: "spice-courtyard-kochi",
      address: "14 Avenue Road, Panampilly Nagar, Kochi, Kerala 682036",
      city: "Kochi",
      phone: "+914842310455",
      googleReviewUrl: "https://g.page/r/spice-courtyard-kochi/review",
      upiId: "spicecourtyard@okicici",
      wifiSsid: "SpiceCourtyard_Guest",
      wifiPasswordEnc: encryptForSeed("MalabarSpice26"),
      breakfastTimings: "8:00 AM – 10:45 AM",
      localNotes: "Valet parking available. Outdoor courtyard open till 11:30 PM.",
    },
  });

  await prisma.user.upsert({
    where: { email: "owner@spicecourtyard.in" },
    update: {},
    create: {
      email: "owner@spicecourtyard.in",
      name: "Anand Menon",
      passwordHash: ownerHash,
      role: "TENANT_OWNER",
      tenantId: spiceTenant.id,
      assignedOutletIds: [spiceOutlet.id],
    },
  });

  await prisma.user.upsert({
    where: { email: "cashier@spicecourtyard.in" },
    update: {},
    create: {
      email: "cashier@spicecourtyard.in",
      name: "Akhil Raj",
      passwordHash: cashierHash,
      role: "CASHIER",
      tenantId: spiceTenant.id,
      assignedOutletIds: [spiceOutlet.id],
    },
  });

  const cashierStaff = await prisma.staffProfile.upsert({
    where: { outletId_staffCode: { outletId: spiceOutlet.id, staffCode: "CSH01" } },
    update: {},
    create: {
      outletId: spiceOutlet.id,
      name: "Akhil Raj",
      staffCode: "CSH01",
      roleLabel: "Cashier",
      pinHash: pin1234Hash,
      upiId: "akhilraj@okaxis",
      canOverrideMinBill: false,
    },
  });

  const waiterStaff = await prisma.staffProfile.upsert({
    where: { outletId_staffCode: { outletId: spiceOutlet.id, staffCode: "WTR02" } },
    update: {},
    create: {
      outletId: spiceOutlet.id,
      name: "Meera Nair",
      staffCode: "WTR02",
      roleLabel: "Senior Steward",
      pinHash: pin4321Hash,
      upiId: "meeranair@okhdfcbank",
      canOverrideMinBill: true,
    },
  });

  // Voucher Rule (default 10% next-visit time-locked 4 hours)
  let spiceWelcomeRule = await prisma.voucherRule.findFirst({
    where: { tenantId: spiceTenant.id, isDefaultWelcome: true },
  });
  if (!spiceWelcomeRule) {
    spiceWelcomeRule = await prisma.voucherRule.create({
      data: {
        tenantId: spiceTenant.id,
        outletId: spiceOutlet.id,
        name: "10% Off Next Visit",
        description: "Single-use welcome reward locked for 4 hours so it applies strictly to the next visit.",
        rewardType: "PERCENT_OFF",
        discountValue: 10,
        minBillPaise: 50000, // ₹500
        maxDiscountPaise: 50000, // ₹500 cap
        nextVisitDelayHours: 4,
        validityDays: 30,
        exclusionsText: "Valid on dine-in & takeaway. Not valid with alcoholic beverages or festive buffets.",
        perPhoneCooldownDays: 30,
        isDefaultWelcome: true,
      },
    });
  }

  // 8 Dynamic QRs for Spice Courtyard
  const qrDefs: Array<{
    code: string;
    placementType: PlacementType;
    label: string;
    scans: number;
    signups: number;
    waiterStaffId?: string;
  }> = [
    { code: "SC-TBL1", placementType: "TABLE_TENT", label: "Table #1 - Courtyard", scans: 184, signups: 62 },
    { code: "SC-TBL2", placementType: "TABLE_TENT", label: "Table #2 - Courtyard", scans: 162, signups: 54 },
    { code: "SC-TBL3", placementType: "TABLE_TENT", label: "Table #3 - Window", scans: 141, signups: 49 },
    { code: "SC-TBL4", placementType: "TABLE_TENT", label: "Table #4 - Family Booth", scans: 198, signups: 71 },
    { code: "SC-BILL", placementType: "BILL_FOLDER", label: "Bill Folder Card", scans: 268, signups: 98 },
    { code: "SC-POS1", placementType: "COUNTER_POS", label: "Counter POS Standee", scans: 154, signups: 44 },
    { code: "SC-BAG1", placementType: "TAKEAWAY_BAG", label: "Takeaway Bag Flyer", scans: 112, signups: 26 },
    { code: "SC-WTRM", placementType: "WAITER_TAG", label: "Steward Badge - Meera", scans: 89, signups: 38, waiterStaffId: waiterStaff.id },
  ];

  const qrIds: string[] = [];
  for (const q of qrDefs) {
    const rec = await prisma.qrCode.upsert({
      where: { code: q.code },
      update: {},
      create: {
        tenantId: spiceTenant.id,
        outletId: spiceOutlet.id,
        code: q.code,
        placementType: q.placementType,
        label: q.label,
        targetUrl: `/r/${q.code}`,
        scanCount: q.scans,
        signupCount: q.signups,
        waiterStaffId: q.waiterStaffId ?? null,
      },
    });
    qrIds.push(rec.id);
  }

  // 62 Realistic Guests (3 birthdays due TODAY + 5 due this week!)
  const todayIst = getIstToday();
  const existingGuestCount = await prisma.guest.count({ where: { tenantId: spiceTenant.id } });
  const seededGuests: Array<{ id: string; fullName: string; phoneE164: string; optedInPromo: boolean }> = [];

  if (existingGuestCount === 0) {
    const now = Date.now();
    for (let i = 0; i < 62; i++) {
      const fn = FIRST_NAMES[i % FIRST_NAMES.length];
      const ln = LAST_NAMES[(i * 3) % LAST_NAMES.length];
      const fullName = `${fn} ${ln}`;
      const phone = `+9198470${String(10100 + i).slice(-5)}`;

      let bDay = ((i * 7) % 28) + 1;
      let bMonth = ((i * 5) % 12) + 1;
      if (i < 3) {
        bDay = todayIst.day;
        bMonth = todayIst.month;
      } else if (i < 8) {
        const future = new Date(now + (i - 2) * 86400 * 1000);
        bDay = future.getDate();
        bMonth = future.getMonth() + 1;
      }

      let rfmSegment: RfmSegment = "NEW_ONE_TIMER";
      let totalVisits = 1;
      let lifetimeSpendPaise = 85000 + (i % 5) * 25000;
      let lastVisitDaysAgo = (i % 12) + 1;

      if (i < 12) {
        rfmSegment = "CHAMPION";
        totalVisits = 6 + (i % 6);
        lifetimeSpendPaise = 620000 + i * 75000;
        lastVisitDaysAgo = (i % 9) + 1;
      } else if (i < 28) {
        rfmSegment = "LOYAL";
        totalVisits = 3 + (i % 3);
        lifetimeSpendPaise = 280000 + i * 32000;
        lastVisitDaysAgo = (i % 18) + 2;
      } else if (i < 42) {
        rfmSegment = "NEW_ONE_TIMER";
        totalVisits = 1;
        lifetimeSpendPaise = 72000 + i * 11000;
        lastVisitDaysAgo = (i % 14) + 1;
      } else if (i < 53) {
        rfmSegment = "AT_RISK";
        totalVisits = 2 + (i % 2);
        lifetimeSpendPaise = 190000 + i * 18000;
        lastVisitDaysAgo = 32 + (i % 24);
      } else {
        rfmSegment = "DORMANT";
        totalVisits = 1 + (i % 2);
        lifetimeSpendPaise = 120000 + i * 15000;
        lastVisitDaysAgo = 65 + (i % 45);
      }

      const optedIn = i % 7 !== 0; // ~85% opted in
      const g = await prisma.guest.create({
        data: {
          tenantId: spiceTenant.id,
          fullName,
          phoneE164: phone,
          phoneMasked: maskPhone(phone),
          birthdayDay: bDay,
          birthdayMonth: bMonth,
          anniversaryDay: i % 5 === 0 ? ((i + 4) % 28) + 1 : null,
          anniversaryMonth: i % 5 === 0 ? todayIst.month : null,
          totalVisits,
          lifetimeSpendPaise,
          lastVisitAt: new Date(now - lastVisitDaysAgo * 86400 * 1000),
          rfmSegment,
          optedInPromo: optedIn,
          sourceQrCode: qrDefs[i % qrDefs.length].code,
          tags: i < 12 ? ["VIP", "Regular"] : i < 3 ? ["Birthday Today"] : [],
        },
      });
      seededGuests.push({ id: g.id, fullName: g.fullName, phoneE164: g.phoneE164, optedInPromo: optedIn });

      await prisma.consentLog.create({
        data: {
          tenantId: spiceTenant.id,
          guestId: g.id,
          channel: "WHATSAPP",
          consentType: "PROMO_MARKETING",
          granted: optedIn,
          consentTextVersion: "v1.0-dpdp-2026",
          exactTextSnapshot:
            "Yes, send me exclusive birthday treats, festive menus, and special offers from Spice Courtyard via WhatsApp/SMS (up to 4 messages/month). Reply STOP anytime to opt out.",
          sourceQrCodeId: qrIds[i % qrIds.length],
          ipHash: crypto.createHash("sha256").update(`seed-ip-${i}`).digest("hex").slice(0, 24),
        },
      });

      if (i < 16) {
        await prisma.loyaltyAccount.create({
          data: {
            tenantId: spiceTenant.id,
            guestId: g.id,
            tier: i < 5 ? "PLATINUM" : i < 11 ? "GOLD" : "SILVER",
            pointsBalance: 240 + i * 55,
            lifetimePts: 420 + i * 80,
          },
        });
      }
    }

    // Seed sample vouchers ready to test /staff/verify immediately!
    const demoVouchers = [
      { code: "DL-8492", status: "ACTIVE" as const, offsetStartH: -6, offsetEndD: 24, guestIdx: 0 },
      { code: "DL-5120", status: "ACTIVE" as const, offsetStartH: -12, offsetEndD: 18, guestIdx: 1 },
      { code: "DL-7731", status: "LOCKED" as const, offsetStartH: 3, offsetEndD: 30, guestIdx: 2 },
      { code: "DL-3390", status: "REDEEMED" as const, offsetStartH: -240, offsetEndD: 15, guestIdx: 3 },
      { code: "DL-6642", status: "REDEEMED" as const, offsetStartH: -180, offsetEndD: 20, guestIdx: 4 },
      { code: "DL-1988", status: "EXPIRED" as const, offsetStartH: -900, offsetEndD: -5, guestIdx: 5 },
    ];

    for (const dv of demoVouchers) {
      const g = seededGuests[dv.guestIdx];
      const v = await prisma.voucher.create({
        data: {
          tenantId: spiceTenant.id,
          outletId: spiceOutlet.id,
          guestId: g.id,
          voucherRuleId: spiceWelcomeRule.id,
          code: dv.code,
          status: dv.status,
          issuedViaQrId: qrIds[dv.guestIdx % qrIds.length],
          activatesAt: new Date(now + dv.offsetStartH * 3600 * 1000),
          expiresAt: new Date(now + dv.offsetEndD * 86400 * 1000),
          redeemedAt: dv.status === "REDEEMED" ? new Date(now - dv.guestIdx * 3 * 86400 * 1000) : null,
        },
      });

      if (dv.status === "REDEEMED") {
        const bill = dv.guestIdx === 3 ? 185000 : 242000;
        const disc = Math.min(Math.round(bill * 0.1), 50000);
        await prisma.redemption.create({
          data: {
            voucherId: v.id,
            outletId: spiceOutlet.id,
            staffProfileId: cashierStaff.id,
            billAmountPaise: bill,
            discountAppliedPaise: disc,
            netPayablePaise: bill - disc,
            posInvoiceNumber: `INV-26-${900 + dv.guestIdx}`,
            verificationMethod: "PIN",
            createdAt: new Date(now - dv.guestIdx * 3 * 86400 * 1000),
          },
        });
      }
    }

    // Seed Stamp Card Program & Gift Card & Referral
    const stampProg = await prisma.stampCardProgram.create({
      data: {
        tenantId: spiceTenant.id,
        name: "Artisanal Filter Coffee Club",
        stampsRequired: 6,
        rewardLabel: "1 Free Signature Cold Brew",
      },
    });
    await prisma.guestStampProgress.createMany({
      data: seededGuests.slice(0, 5).map((g, idx) => ({
        programId: stampProg.id,
        guestId: g.id,
        stampsCount: (idx + 2) % 6,
        rewardsWon: idx === 0 ? 1 : 0,
      })),
    });

    await prisma.giftCard.create({
      data: {
        tenantId: spiceTenant.id,
        code: "GC-SC-2026",
        purchaserName: "Rohan Sharma",
        purchaserPhone: "+919847010106",
        recipientName: "Divya Nair",
        initialBalancePaise: 250000,
        currentBalancePaise: 175000,
        expiryAt: new Date(now + 180 * 86400 * 1000),
      },
    });

    await prisma.referral.create({
      data: {
        tenantId: spiceTenant.id,
        referrerGuestId: seededGuests[0].id,
        referredGuestId: seededGuests[10].id,
        referralCode: "REF-AARAV1",
        rewardIssuedStatus: "ISSUED",
      },
    });

    // Seed Automation Rules
    const autoDefs = [
      { triggerType: "WELCOME_VOUCHER" as const, name: "Instant Welcome Next-Visit Voucher", tpl: "Welcome Next-Visit Voucher", ruleId: spiceWelcomeRule.id },
      { triggerType: "BIRTHDAY" as const, name: "Daily 9 AM IST Birthday Treat", tpl: "Birthday Celebration Offer", ruleId: spiceWelcomeRule.id },
      { triggerType: "ANNIVERSARY" as const, name: "Anniversary Dessert Invite", tpl: "Anniversary Dinner Treat", ruleId: null },
      { triggerType: "WIN_BACK_30D" as const, name: "30-Day Dormant Guest Win-Back", tpl: "30-Day Win-Back", ruleId: null },
    ];
    for (const a of autoDefs) {
      await prisma.automationRule.upsert({
        where: { tenantId_triggerType: { tenantId: spiceTenant.id, triggerType: a.triggerType } },
        update: {},
        create: {
          tenantId: spiceTenant.id,
          triggerType: a.triggerType,
          name: a.name,
          active: true,
          channelPreference: "WHATSAPP",
          templateId: templatesMap.get(a.tpl) ?? null,
          voucherRuleId: a.ruleId,
          sendTimeIst: "09:00",
        },
      });
    }

    // Seed Campaigns
    await prisma.campaign.createMany({
      data: [
        {
          tenantId: spiceTenant.id,
          outletId: spiceOutlet.id,
          name: "Monsoon Malabar Tasting Menu",
          audienceFilter: { segment: "CHAMPION" },
          channel: "WHATSAPP",
          templateId: templatesMap.get("Onam Sadhya Special") ?? null,
          status: "COMPLETED",
          statsJson: { sent: 42, delivered: 40, read: 31, redeemed: 9, revenuePaise: 1840000 },
        },
        {
          tenantId: spiceTenant.id,
          outletId: spiceOutlet.id,
          name: "Weekday Lunch Flash (12–4 PM)",
          audienceFilter: { segment: "AT_RISK" },
          channel: "SMS",
          templateId: templatesMap.get("Slow-Day Lunch Flash Deal") ?? null,
          status: "COMPLETED",
          statsJson: { sent: 28, delivered: 26, read: 20, redeemed: 5, revenuePaise: 720000 },
        },
        {
          tenantId: spiceTenant.id,
          outletId: spiceOutlet.id,
          name: "New Year Gala Table Preview",
          audienceFilter: { segment: "LOYAL" },
          channel: "WHATSAPP",
          templateId: templatesMap.get("Christmas & New Year Gala") ?? null,
          status: "DRAFT",
          statsJson: { estimatedAudience: 16 },
        },
      ],
    });

    // Seed Sandbox Message Logs
    for (let i = 0; i < 8; i++) {
      const g = seededGuests[i];
      await prisma.messageLog.create({
        data: {
          tenantId: spiceTenant.id,
          guestId: g.id,
          idempotencyKey: `seed_msg_${i}`,
          channel: i % 3 === 0 ? "SMS" : "WHATSAPP",
          routeCategory: i % 2 === 0 ? "UTILITY" : "MARKETING",
          dltHeaderType: i % 2 === 0 ? "TRANSACTIONAL" : "PROMO",
          recipientMasked: maskPhone(g.phoneE164),
          providerMessageId: `sbx_seed_${1000 + i}`,
          estimatedCostPaise: i % 3 === 0 ? 22 : 88,
          status: i === 7 ? "SKIPPED_CAP" : i % 2 === 0 ? "DELIVERED" : "READ",
          renderedBody:
            i % 2 === 0
              ? `Hi ${g.fullName.split(" ")[0]}! Thank you for visiting Spice Courtyard. Your 10% off next-visit voucher code is DL-${8400 + i}. Unlocks in 4 hours!`
              : `Happy Birthday week ${g.fullName.split(" ")[0]}! Celebrate at Spice Courtyard with 15% off your table + dessert. Reply STOP to opt out.`,
          sentAt: new Date(now - i * 6 * 3600 * 1000),
        },
      });
    }

    // Seed Credit Ledger
    await prisma.creditLedger.create({
      data: {
        tenantId: spiceTenant.id,
        direction: "CREDIT",
        amountPaise: 250000,
        balanceAfter: 250000,
        reason: "Initial Growth Plan messaging wallet top-up",
      },
    });

    // Seed Feedbacks (including 1 urgent open 2★ complaint)
    await prisma.feedbackResponse.createMany({
      data: [
        {
          tenantId: spiceTenant.id,
          outletId: spiceOutlet.id,
          guestId: seededGuests[0].id,
          rating: 5,
          comment: "The Alleppy Fish Curry and appams were heavenly! Lovely courtyard ambience.",
          clickedGoogleReviewLink: true,
          status: "RESOLVED",
          managerNote: "Thanked guest personally.",
          resolvedAt: new Date(now - 2 * 86400 * 1000),
        },
        {
          tenantId: spiceTenant.id,
          outletId: spiceOutlet.id,
          guestId: seededGuests[1].id,
          rating: 5,
          comment: "Fast service and Meera recommended a great mocktail pairing!",
          clickedGoogleReviewLink: true,
          status: "RESOLVED",
          resolvedAt: new Date(now - 4 * 86400 * 1000),
        },
        {
          tenantId: spiceTenant.id,
          outletId: spiceOutlet.id,
          guestId: seededGuests[2].id,
          rating: 4,
          comment: "Delicious biryani, slightly busy parking on Sunday evening.",
          clickedGoogleReviewLink: false,
          status: "IN_PROGRESS",
        },
        {
          tenantId: spiceTenant.id,
          outletId: spiceOutlet.id,
          guestId: seededGuests[6].id,
          rating: 2,
          comment: "Waited 35 minutes for our starter order and table AC was a bit warm.",
          clickedGoogleReviewLink: false,
          status: "OPEN",
        },
      ],
    });

    // Menu Categories & Items (with Veg/Vegan/Jain tags)
    const catStarters = await prisma.menuCategory.create({
      data: { outletId: spiceOutlet.id, name: "Coastal Starters", sortOrder: 1 },
    });
    const catMains = await prisma.menuCategory.create({
      data: { outletId: spiceOutlet.id, name: "Signature Mains", sortOrder: 2 },
    });
    const catDesserts = await prisma.menuCategory.create({
      data: { outletId: spiceOutlet.id, name: "Beverages & Desserts", sortOrder: 3 },
    });

    const menuItems = await prisma.menuItem.createManyAndReturn({
      data: [
        { outletId: spiceOutlet.id, categoryId: catStarters.id, name: "Malabar Ghee Roast Paneer", description: "Roasted Byadagi chilli masala with crisp curry leaves.", pricePaise: 34000, isVeg: true, isJain: true, spiceLevel: "Medium", allergens: ["Dairy"], featured: true },
        { outletId: spiceOutlet.id, categoryId: catStarters.id, name: "Crispy Lotus Stem Honey Chilli", description: "Thinly sliced lotus stem tossed in palm jaggery glaze.", pricePaise: 29500, isVeg: true, isVegan: true, isJain: false, spiceLevel: "Mild", allergens: ["Sesame"] },
        { outletId: spiceOutlet.id, categoryId: catStarters.id, name: "Karimeen Pollichathu Bites", description: "Pearl spot marinated in banana leaf roasted spices.", pricePaise: 52000, isVeg: false, spiceLevel: "Spicy", allergens: ["Fish"], featured: true },
        { outletId: spiceOutlet.id, categoryId: catMains.id, name: "Alleppey Raw Mango Curry (Veg)", description: "Creamy coconut milk curry with baby potatoes & drumsticks.", pricePaise: 38000, isVeg: true, isVegan: true, isJain: true, spiceLevel: "Mild", allergens: [] },
        { outletId: spiceOutlet.id, categoryId: catMains.id, name: "Royal Malabar Chicken Dum Biryani", description: "Kaima rice layered with caramelized onions & saffron.", pricePaise: 46000, isVeg: false, spiceLevel: "Medium", allergens: ["Dairy", "Nuts"], featured: true },
        { outletId: spiceOutlet.id, categoryId: catMains.id, name: "Lacy Palappam Basket (3 pcs)", description: "Fermented rice hoppers crisp at the edges, soft center.", pricePaise: 15000, isVeg: true, isVegan: true, isJain: true, spiceLevel: "None", allergens: [] },
        { outletId: spiceOutlet.id, categoryId: catDesserts.id, name: "Warm Ada Pradhaman", description: "Traditional Kerala rice flake & coconut jaggery payasam.", pricePaise: 21000, isVeg: true, isVegan: true, isJain: true, spiceLevel: "None", allergens: ["Cashew"] },
        { outletId: spiceOutlet.id, categoryId: catDesserts.id, name: "Waynad Filter Cold Brew", description: "18-hour steep with palm jaggery tonic & orange peel.", pricePaise: 19000, isVeg: true, isVegan: true, isJain: true, spiceLevel: "None", allergens: [] },
      ],
    });

    // Sample Direct Order, Reservation, Waitlist
    const o1 = await prisma.directOrder.create({
      data: {
        outletId: spiceOutlet.id,
        guestId: seededGuests[0].id,
        orderNumber: "ORD-2601",
        orderType: "DINE_IN",
        tableOrRoomLabel: "Table #2",
        customerName: seededGuests[0].fullName,
        customerPhone: seededGuests[0].phoneE164,
        status: "PREPARING",
        subtotalPaise: 80000,
        taxPaise: 4000,
        totalPaise: 84000,
        paymentRef: "pay_mock_seed01",
        paymentStatus: "PAID",
        invoiceNumber: "SC-GST-2601",
      },
    });
    await prisma.directOrderItem.create({
      data: {
        orderId: o1.id,
        menuItemId: menuItems[0].id,
        nameSnapshot: menuItems[0].name,
        pricePaise: menuItems[0].pricePaise,
        quantity: 1,
        lineTotalPaise: menuItems[0].pricePaise,
      },
    });

    await prisma.tableReservation.create({
      data: {
        outletId: spiceOutlet.id,
        guestName: "Karthik Menon",
        phone: "+919847010104",
        partySize: 6,
        reservedFor: new Date(now + 4 * 3600 * 1000),
        depositPaise: 50000,
        depositStatus: "PAID",
        status: "CONFIRMED",
        notes: "Birthday table near courtyard lantern.",
      },
    });

    await prisma.waitlistEntry.create({
      data: {
        outletId: spiceOutlet.id,
        guestName: "Sneha Iyer",
        phone: "+919847010115",
        partySize: 4,
        status: "WAITING",
        estimatedWaitMins: 15,
      },
    });

    await prisma.aiFaqKnowledge.createMany({
      data: [
        { outletId: spiceOutlet.id, question: "Do you have Jain and vegan dishes?", answer: "Yes! Use the Jain and Vegan filter pills on our digital QR menu (/m/spice-courtyard-kochi)." },
        { outletId: spiceOutlet.id, question: "What are your opening hours?", answer: "We are open daily from 12:00 PM to 11:30 PM IST, with breakfast service 8:00 AM–10:45 AM on weekends." },
        { outletId: spiceOutlet.id, question: "Is valet parking available?", answer: "Yes, complimentary valet parking is available right outside our Panampilly Nagar courtyard entrance." },
      ],
    });
  }

  // 6. TENANT 2 - Malabar Crest Resort (Boutique Hotel, Kasaragod - Hospitality Pro Plan)
  const hotelTenant = await prisma.tenant.upsert({
    where: { slug: "malabar-crest" },
    update: {},
    create: {
      name: "Malabar Crest Resort",
      slug: "malabar-crest",
      businessType: "RESORT",
      planId: pro.id,
      subscriptionStatus: "ACTIVE",
      featureFlags: pro.featureFlags as object,
      brandConfig: {
        theme: "cream",
        primaryColor: "#1D7A6E",
        accentColor: "#B88B32",
        tagline: "Hilltop Boutique Stay · Bekal, Kasaragod",
      },
      fssaiNumber: "11324014000441",
      gstin: "32AABCM9982E1Z2",
      monthlyPromoCap: 4,
      dpaAcceptedAt: new Date("2026-10-01T10:00:00Z"),
      dltVerified: true,
      metaVerified: true,
    },
  });

  await prisma.creditWallet.upsert({
    where: { tenantId: hotelTenant.id },
    update: {},
    create: { tenantId: hotelTenant.id, balancePaise: 420000 }, // ₹4,200
  });

  const hotelOutlet = await prisma.outlet.upsert({
    where: { slug: "malabar-crest-bekal" },
    update: {},
    create: {
      tenantId: hotelTenant.id,
      name: "Malabar Crest Resort - Bekal",
      slug: "malabar-crest-bekal",
      address: "Bekal Fort Cliff Road, Kasaragod, Kerala 671316",
      city: "Kasaragod",
      phone: "+914672272800",
      googleReviewUrl: "https://g.page/r/malabar-crest-bekal/review",
      upiId: "malabarcrest@okicici",
      wifiSsid: "MalabarCrest_Suites",
      wifiPasswordEnc: encryptForSeed("BekalWaves2026"),
      breakfastTimings: "7:30 AM – 10:30 AM (Cliffside Deck)",
      localNotes: "Bekal Fort is 8 mins away. Sunset kayaking departs daily at 5:00 PM from the private jetty.",
    },
  });

  await prisma.user.upsert({
    where: { email: "owner@malabarcrest.in" },
    update: {},
    create: {
      email: "owner@malabarcrest.in",
      name: "Nandita Kamath",
      passwordHash: ownerHash,
      role: "TENANT_OWNER",
      tenantId: hotelTenant.id,
      assignedOutletIds: [hotelOutlet.id],
    },
  });

  await prisma.staffProfile.upsert({
    where: { outletId_staffCode: { outletId: hotelOutlet.id, staffCode: "HK01" } },
    update: {},
    create: {
      outletId: hotelOutlet.id,
      name: "Suresh Babu",
      staffCode: "HK01",
      roleLabel: "Housekeeping Lead",
      pinHash: pin1234Hash,
    },
  });

  const existingRooms = await prisma.hotelRoom.count({ where: { outletId: hotelOutlet.id } });
  if (existingRooms === 0) {
    const roomSpecs = [
      { roomNumber: "101", category: "Sea-View Suite", floor: "1" },
      { roomNumber: "102", category: "Sea-View Suite", floor: "1" },
      { roomNumber: "201", category: "Pool Villa", floor: "2" },
      { roomNumber: "202", category: "Pool Villa", floor: "2" },
      { roomNumber: "301", category: "Backwater Cottage", floor: "3" },
      { roomNumber: "302", category: "Cliffside Presidential", floor: "3" },
    ];
    for (const r of roomSpecs) {
      const code = `MC-RM${r.roomNumber}`;
      await prisma.hotelRoom.create({
        data: { outletId: hotelOutlet.id, roomNumber: r.roomNumber, category: r.category, floor: r.floor, qrCodeSlug: code },
      });
      await prisma.qrCode.upsert({
        where: { code },
        update: {},
        create: {
          tenantId: hotelTenant.id,
          outletId: hotelOutlet.id,
          code,
          placementType: "IN_ROOM",
          label: `Room ${r.roomNumber} - ${r.category}`,
          roomNumber: r.roomNumber,
          targetUrl: `/h/${hotelOutlet.slug}/${r.roomNumber}`,
          scanCount: 24 + Number(r.roomNumber) % 15,
          signupCount: 8,
        },
      });
    }

    // Driver referral QR
    await prisma.qrCode.upsert({
      where: { code: "MC-DRV01" },
      update: {},
      create: {
        tenantId: hotelTenant.id,
        outletId: hotelOutlet.id,
        code: "MC-DRV01",
        placementType: "PARTNER_REFERRAL",
        label: "Cab Partner - Bekal Transfers",
        partnerName: "Bekal Coastal Cabs",
        targetUrl: "/r/MC-DRV01",
        scanCount: 47,
        signupCount: 19,
      },
    });

    // 2 Pre-Arrival Check-ins
    await prisma.preArrivalCheckIn.createMany({
      data: [
        {
          outletId: hotelOutlet.id,
          bookingToken: "stay-bekal-8841",
          bookingRef: "MCR-8841",
          guestName: "Vikramaditya Rao",
          phone: "+919845011223",
          checkInDate: new Date(Date.now() + 86400 * 1000),
          roomCategory: "Pool Villa",
          nationality: "Indian",
          cFormRequired: false,
          status: "PENDING",
          upsellSelections: ["Sunset Kayak for 2"],
        },
        {
          outletId: hotelOutlet.id,
          bookingToken: "stay-bekal-9024",
          bookingRef: "MCR-9024",
          guestName: "Elena Lindqvist",
          phone: "+46701234567",
          checkInDate: new Date(Date.now() + 2 * 86400 * 1000),
          roomCategory: "Cliffside Presidential",
          nationality: "Swedish",
          cFormRequired: true,
          status: "SUBMITTED",
          grcSignedAt: new Date(),
          upsellSelections: ["Airport Transfer", "Ayurvedic Couples Spa"],
        },
      ],
    });

    // 3 Housekeeping/Spa + 1 Banquet Inquiry
    await prisma.serviceRequest.createMany({
      data: [
        { outletId: hotelOutlet.id, type: "HOUSEKEEPING", roomLabel: "101", guestName: "Rhea Kapoor", message: "Extra bath towels and two firm pillows please.", status: "NEW" },
        { outletId: hotelOutlet.id, type: "SPA", roomLabel: "201", guestName: "Arjun & Maya", message: "Interested in 5 PM Abhyanga couples massage today.", status: "ASSIGNED", assignedTo: "Ayurveda Desk" },
        { outletId: hotelOutlet.id, type: "LAUNDRY", roomLabel: "301", guestName: "Joseph Mathew", message: "Express steam press for 2 linen shirts.", status: "DONE", assignedTo: "Suresh Babu" },
        { outletId: hotelOutlet.id, type: "BANQUET_LEAD", guestName: "Priya Krishnan", guestPhone: "+919845077889", message: "Destination engagement lawn inquiry for 180 guests in March 2027.", status: "NEW" },
      ],
    });
  }

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
