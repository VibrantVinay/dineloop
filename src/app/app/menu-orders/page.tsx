"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, ReceiptIndianRupee } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { formatInr, formatIstDateTime } from "@/lib/utils";

interface MenuPayload {
  tenant?: { name: string; gstin?: string | null; fssaiNumber?: string | null };
  outlets: Array<{ id: string; name: string; slug: string }>;
  categories: Array<{
    id: string;
    name: string;
    items: Array<{ id: string; name: string; pricePaise: number; isVeg: boolean; isJain: boolean; inStock: boolean }>;
  }>;
  orders: Array<{ id: string; orderNumber: string; invoiceNumber?: string | null; customerName: string; totalPaise: number; taxPaise: number; status: string; createdAt: string }>;
  reservations: Array<{ id: string; guestName: string; partySize: number; reservedFor: string; depositPaise: number; status: string }>;
}

export default function MenuOrdersPage() {
  const [data, setData] = useState<MenuPayload | null>(null);

  async function load() {
    const res = await fetch("/api/app/menu");
    if (res.ok) setData((await res.json()) as MenuPayload);
  }

  useEffect(() => {
    void load();
  }, []);

  async function toggleStock(itemId: string, inStock: boolean) {
    await fetch("/api/app/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, inStock: !inStock }),
    });
    void load();
  }

  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Restaurant Operations"
        title="Digital Menu, Orders & Reservations"
        description="Manage stock, review GST + FSSAI digital e-bills, and track prepaid table deposits."
        actions={
          data?.outlets[0] && (
            <Link href={`/m/${data.outlets[0].slug}`} target="_blank">
              <Button variant="teal" size="sm">
                Open Guest QR Menu <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </Link>
          )
        }
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          {data?.categories.map((cat) => (
            <Card key={cat.id} className="p-5">
              <h2 className="font-display text-lg font-semibold mb-3">{cat.name}</h2>
              <div className="divide-y divide-[#EEE7D7]">
                {cat.items.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${item.isVeg ? "bg-[#1D7A6E]" : "bg-[#C85A4B]"}`} />
                        {item.name}
                        {item.isJain && <Badge variant="teal" className="text-[10px]">Jain</Badge>}
                      </p>
                      <p className="text-xs text-[#635D53] tabular-nums">{formatInr(item.pricePaise)}</p>
                    </div>
                    <Button size="sm" variant={item.inStock ? "outline" : "danger"} onClick={() => void toggleStock(item.id, item.inStock)}>
                      {item.inStock ? "In Stock" : "Out of Stock"}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        <div className="lg:col-span-5 space-y-5">
          <Card className="p-5">
            <h2 className="font-display text-lg font-semibold mb-1 flex items-center gap-2">
              <ReceiptIndianRupee className="w-4 h-4 text-[#B88B32]" /> Recent Direct Orders &amp; E-Bills
            </h2>
            {data?.tenant && (
              <p className="text-[11px] text-[#7A7265] mb-3">
                GSTIN: {data.tenant.gstin || "—"} · FSSAI: {data.tenant.fssaiNumber || "—"}
              </p>
            )}
            <div className="space-y-2.5">
              {data?.orders.map((o) => (
                <div key={o.id} className="rounded-xl bg-[#FAF7F2] border border-[#E6DEC8] p-3 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{o.orderNumber} · {o.invoiceNumber || "Draft"}</span>
                    <Badge variant="teal">{o.status}</Badge>
                  </div>
                  <p className="text-[#635D53] mt-1">
                    {o.customerName} · Total {formatInr(o.totalPaise)} (GST {formatInr(o.taxPaise)})
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-semibold mb-3">Upcoming Table Reservations</h2>
            <div className="space-y-2.5">
              {data?.reservations.map((r) => (
                <div key={r.id} className="rounded-xl bg-[#FAF7F2] border border-[#E6DEC8] p-3 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{r.guestName} ({r.partySize} guests)</span>
                    <Badge variant="gold">{r.status}</Badge>
                  </div>
                  <p className="text-[#635D53] mt-1">
                    {formatIstDateTime(r.reservedFor)} · Deposit {formatInr(r.depositPaise)}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
