"use client";

import React, { useState } from "react";
import { ShoppingBag, Plus, Minus, CheckCircle2, Loader2, Leaf } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui";
import { ConciergeWidget } from "@/components/ConciergeWidget";
import { formatInr } from "@/lib/utils";

interface MenuItemDto {
  id: string;
  name: string;
  description: string;
  pricePaise: number;
  isVeg: boolean;
  isVegan: boolean;
  isJain: boolean;
  spiceLevel: string;
  allergens: string[];
  featured: boolean;
}

interface MenuCatDto {
  id: string;
  name: string;
  items: MenuItemDto[];
}

export function DigitalMenuClient({
  outletSlug,
  outletName,
  tenantName,
  fssaiNumber,
  categories,
}: {
  outletSlug: string;
  outletName: string;
  tenantName: string;
  fssaiNumber?: string | null;
  categories: MenuCatDto[];
}) {
  const [filter, setFilter] = useState<"ALL" | "VEG" | "VEGAN" | "JAIN">("ALL");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [tableLabel, setTableLabel] = useState("Table #1");
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<{
    orderNumber: string;
    totalPaise: number;
    invoiceNumber: string;
  } | null>(null);

  const allItems = categories.flatMap((c) => c.items);
  const itemById = new Map(allItems.map((i) => [i.id, i]));
  const cartEntries = Object.entries(cart).filter(([, q]) => q > 0);
  const subtotal = cartEntries.reduce((s, [id, q]) => s + (itemById.get(id)?.pricePaise ?? 0) * q, 0);
  const tax = Math.round(subtotal * 0.05);
  const total = subtotal + tax;

  function adjust(id: string, delta: number) {
    setCart((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] ?? 0) + delta) }));
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outletSlug,
          orderType: "DINE_IN",
          tableOrRoomLabel: tableLabel,
          customerName,
          customerPhone,
          items: cartEntries.map(([menuItemId, quantity]) => ({ menuItemId, quantity })),
        }),
      });
      const data = (await res.json()) as {
        order?: { orderNumber: string; totalPaise: number; invoiceNumber: string };
      };
      if (res.ok && data.order) {
        setPlacedOrder(data.order);
        setCart({});
        setCheckoutOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28">
      <header className="bg-white border-b border-[#E6DEC8] sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88B32]">
            {tenantName} · Digital Menu
          </p>
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-2xl font-semibold text-[#17181C]">{outletName}</h1>
            {fssaiNumber && (
              <span className="text-[10px] text-[#7A7265] hidden sm:inline">FSSAI {fssaiNumber}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {(["ALL", "VEG", "VEGAN", "JAIN"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                  filter === f
                    ? "bg-[#17181C] text-white border-[#17181C]"
                    : "bg-[#FAF7F2] text-[#5D574D] border-[#DDD4BE]"
                }`}
              >
                {f === "ALL" ? "All Dishes" : f}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-8">
        {placedOrder && (
          <Card className="bg-[#E8F4F2] border-[#BFE0DA] p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#1D7A6E] shrink-0" />
              <div>
                <h2 className="font-semibold text-[#156056]">
                  Order {placedOrder.orderNumber} Confirmed!
                </h2>
                <p className="text-xs text-[#226E63] mt-1">
                  Mock UPI checkout completed ({formatInr(placedOrder.totalPaise)} incl. 5% GST) · Invoice {placedOrder.invoiceNumber}. Your kitchen is preparing it now.
                </p>
              </div>
            </div>
          </Card>
        )}

        {categories.map((cat) => {
          const items = cat.items.filter((i) => {
            if (filter === "VEG") return i.isVeg;
            if (filter === "VEGAN") return i.isVegan;
            if (filter === "JAIN") return i.isJain;
            return true;
          });
          if (items.length === 0) return null;
          return (
            <section key={cat.id}>
              <h2 className="font-display text-xl font-semibold text-[#17181C] mb-3">
                {cat.name}
              </h2>
              <div className="space-y-3">
                {items.map((item) => {
                  const qty = cart[item.id] ?? 0;
                  return (
                    <Card key={item.id} className="p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${item.isVeg ? "bg-[#1D7A6E]" : "bg-[#C85A4B]"}`}
                          />
                          <h3 className="font-semibold text-sm text-[#17181C]">{item.name}</h3>
                          {item.isJain && <Badge variant="teal" className="text-[10px]">Jain</Badge>}
                          {item.isVegan && (
                            <Badge variant="gold" className="text-[10px]">
                              <Leaf className="w-2.5 h-2.5" /> Vegan
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-[#635D53] mt-1 line-clamp-2">{item.description}</p>
                        <p className="text-sm font-semibold text-[#17181C] tabular-nums mt-1.5">
                          {formatInr(item.pricePaise)}
                        </p>
                      </div>
                      <div className="shrink-0">
                        {qty === 0 ? (
                          <Button size="sm" variant="outline" onClick={() => adjust(item.id, 1)}>
                            Add
                          </Button>
                        ) : (
                          <div className="inline-flex items-center gap-2 rounded-xl border border-[#B88B32] bg-[#FBF4E4] px-2 py-1">
                            <button onClick={() => adjust(item.id, -1)} className="cursor-pointer">
                              <Minus className="w-3.5 h-3.5 text-[#8F6A1F]" />
                            </button>
                            <span className="text-xs font-bold tabular-nums w-4 text-center">{qty}</span>
                            <button onClick={() => adjust(item.id, 1)} className="cursor-pointer">
                              <Plus className="w-3.5 h-3.5 text-[#8F6A1F]" />
                            </button>
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>

      {cartEntries.length > 0 && (
        <div className="fixed bottom-4 left-4 right-4 max-w-3xl mx-auto z-40">
          <button
            onClick={() => setCheckoutOpen(true)}
            className="w-full rounded-2xl bg-[#17181C] text-white px-5 py-3.5 flex items-center justify-between shadow-2xl border border-[#B88B32]/40 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-sm font-medium">
              <ShoppingBag className="w-4 h-4 text-[#E0BC6B]" />
              {cartEntries.reduce((s, [, q]) => s + q, 0)} items · Checkout
            </span>
            <span className="font-semibold tabular-nums">{formatInr(total)}</span>
          </button>
        </div>
      )}

      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <Card className="max-w-md w-full p-6">
            <h2 className="font-display text-xl font-semibold mb-4">Complete Direct Order</h2>
            <form onSubmit={(e) => void placeOrder(e)} className="space-y-3">
              <Input
                required
                placeholder="Your Name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <Input
                required
                placeholder="Mobile Number"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
              <Input
                required
                placeholder="Table / Room Number"
                value={tableLabel}
                onChange={(e) => setTableLabel(e.target.value)}
              />
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DEC8] p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatInr(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span className="tabular-nums">{formatInr(tax)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-1 border-t border-[#E6DEC8]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatInr(total)}</span>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setCheckoutOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="teal" className="flex-1" disabled={submitting}>
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Pay (Demo UPI)
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <ConciergeWidget outletSlug={outletSlug} />
    </div>
  );
}
