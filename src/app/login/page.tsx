"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo, Button, Card, Input, Badge } from "@/components/ui";
import { Loader2, ArrowLeft } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Spice Courtyard Owner", email: "owner@spicecourtyard.in", role: "Restaurant Dashboard" },
  { label: "Cashier (PIN: 1234)", email: "cashier@spicecourtyard.in", role: "Verify Vouchers" },
  { label: "Malabar Crest Resort", email: "owner@malabarcrest.in", role: "Hotel Suite" },
  { label: "Super Admin", email: "admin@dineloop.in", role: "Platform Console" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string; redirect?: string };
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      router.push(data.redirect || "/app");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen cream-gradient-hero flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/">
            <BrandLogo />
          </Link>
          <Link href="/" className="text-xs text-[#635D53] hover:text-[#17181C] inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Home
          </Link>
        </div>

        <Card className="p-6 sm:p-8">
          <h1 className="font-display text-2xl font-semibold text-[#17181C]">
            Welcome back
          </h1>
          <p className="mt-1 text-sm text-[#635D53]">
            Sign in to manage guests, vouchers, WhatsApp campaigns, and operations.
          </p>

          <form onSubmit={(e) => void submit(e)} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#5D574D] mb-1.5">Email Address</label>
              <Input
                type="email"
                required
                placeholder="owner@spicecourtyard.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5D574D] mb-1.5">Password</label>
              <Input
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && (
              <p className="text-xs font-medium text-[#A84336] bg-[#FCEDEB] border border-[#F0C6BF] rounded-xl px-3 py-2">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign In
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E6DEC8]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A8275] mb-3">
              Seeded Demo Accounts
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  type="button"
                  onClick={() => setEmail(a.email)}
                  className="text-left rounded-xl border border-[#E6DEC8] bg-[#FAF7F2] hover:bg-[#FBF4E4] hover:border-[#D9C082] p-2.5 transition cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#17181C]">{a.label}</p>
                  <Badge variant="neutral" className="mt-1 text-[10px]">{a.role}</Badge>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-[#7A7265]">
              See <code className="font-mono">README.md</code> for seeded demo passwords.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
