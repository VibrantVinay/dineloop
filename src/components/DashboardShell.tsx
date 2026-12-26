"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  QrCode,
  Users,
  TicketPercent,
  Megaphone,
  Workflow,
  MessageSquareText,
  Star,
  UtensilsCrossed,
  Hotel,
  UserCheck,
  BarChart3,
  Settings,
  ShieldCheck,
  ScanLine,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/app", label: "Overview", icon: LayoutDashboard },
  { href: "/app/qr-studio", label: "QR Studio", icon: QrCode },
  { href: "/app/guests", label: "Guests & RFM", icon: Users },
  { href: "/app/vouchers", label: "Vouchers & Loyalty", icon: TicketPercent },
  { href: "/app/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/app/automations", label: "Automations", icon: Workflow },
  { href: "/app/messaging/sandbox", label: "WhatsApp / SMS", icon: MessageSquareText },
  { href: "/app/reviews", label: "Reviews Inbox", icon: Star },
  { href: "/app/menu-orders", label: "Menu & Orders", icon: UtensilsCrossed },
  { href: "/app/hotel", label: "Hotel Suite", icon: Hotel },
  { href: "/app/staff", label: "Staff & PINs", icon: UserCheck },
  { href: "/app/analytics", label: "Analytics & ROI", icon: BarChart3 },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function DashboardShell({
  children,
  adminMode = false,
}: {
  children: React.ReactNode;
  adminMode?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F3EEE4] border-r border-[#E6DEC8]">
      <div className="px-5 h-16 flex items-center justify-between border-b border-[#E6DEC8]">
        <Link href="/">
          <BrandLogo size="sm" />
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {adminMode ? (
          <Link
            href="/admin"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium bg-white text-[#17181C] shadow-xs border border-[#E6DEC8]"
          >
            <ShieldCheck className="w-4 h-4 text-[#B88B32]" />
            Super-Admin Console
          </Link>
        ) : (
          NAV_ITEMS.map((item) => {
            const active =
              item.href === "/app"
                ? pathname === "/app"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition",
                  active
                    ? "bg-white text-[#17181C] border border-[#E6DEC8] shadow-xs"
                    : "text-[#5D574D] hover:bg-white/60 hover:text-[#17181C]"
                )}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    active ? "text-[#B88B32]" : "text-[#8A8275]"
                  )}
                />
                {item.label}
              </Link>
            );
          })
        )}

        <div className="pt-4 mt-4 border-t border-[#E6DEC8] space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A8275]">
            Staff Modes
          </p>
          <Link
            href="/staff/verify"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#1D7A6E] hover:bg-[#E8F4F2] transition"
          >
            <ScanLine className="w-4 h-4" />
            Cashier PIN Verify
          </Link>
          <Link
            href="/staff/orders"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#5D574D] hover:bg-white/60 transition"
          >
            <UtensilsCrossed className="w-4 h-4" />
            Kitchen Orders &amp; Waitlist
          </Link>
          <Link
            href="/staff/housekeeping"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#5D574D] hover:bg-white/60 transition"
          >
            <Hotel className="w-4 h-4" />
            Housekeeping Board
          </Link>
        </div>
      </nav>

      <div className="p-3 border-t border-[#E6DEC8]">
        <button
          onClick={() => void handleLogout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#635D53] hover:bg-[#FCEDEB] hover:text-[#A84336] transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full shadow-2xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#FAF7F2]/95 backdrop-blur border-b border-[#E6DEC8] px-4 flex items-center justify-between">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 rounded-xl hover:bg-[#F3EEE4] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandLogo size="sm" />
          <Link
            href="/staff/verify"
            className="text-xs font-semibold text-[#1D7A6E] bg-[#E8F4F2] px-2.5 py-1.5 rounded-lg"
          >
            Verify
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
