"use client";

import React, { useState } from "react";
import { MessageCircle, X, Send, Sparkles, Loader2 } from "lucide-react";
import { BRAND } from "@/lib/brand";

interface Msg {
  role: "assistant" | "user";
  text: string;
}

export function ConciergeWidget({ outletSlug }: { outletSlug?: string }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      text: `Hi! I'm the ${BRAND.name} AI Concierge. Ask me anything about pricing, QR next-visit vouchers, DPDP compliance, WhatsApp automation, or our venue features.`,
    },
  ]);

  async function send() {
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setLoading(true);
    try {
      const res = await fetch("/api/public/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, outletSlug }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.answer || data.error || "Sorry, I couldn't answer that right now.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Connection interrupted. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-[340px] sm:w-[370px] rounded-2xl bg-white border border-[#E6DEC8] shadow-2xl overflow-hidden flex flex-col max-h-[500px]">
          <div className="flex items-center justify-between px-4 py-3 bg-[#17181C] text-white">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-[#B88B32] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">{BRAND.name} Concierge</p>
                <p className="text-[11px] text-[#C9C2B5]">Instant hospitality Q&amp;A</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg hover:bg-white/10 text-white/80 cursor-pointer"
              aria-label="Close concierge"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF7F2] min-h-[240px]">
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === "user"
                    ? "ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#B88B32] text-white px-3.5 py-2.5 text-sm leading-relaxed"
                    : "mr-auto max-w-[88%] rounded-2xl rounded-tl-sm bg-white border border-[#E6DEC8] text-[#17181C] px-3.5 py-2.5 text-sm leading-relaxed shadow-xs"
                }
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="inline-flex items-center gap-2 text-xs text-[#635D53] px-3 py-2 bg-white rounded-xl border border-[#E6DEC8]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B88B32]" />
                Thinking...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-center gap-2 p-3 border-t border-[#E6DEC8] bg-white"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              className="flex-1 rounded-xl border border-[#DDD4BE] bg-[#FAF7F2] px-3 py-2 text-sm text-[#17181C] placeholder:text-[#9A9385] focus:outline-none focus:border-[#B88B32]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="h-9 w-9 rounded-xl bg-[#1D7A6E] hover:bg-[#166258] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[#17181C] hover:bg-[#2A2C33] text-white px-4 py-3 shadow-xl border border-[#B88B32]/40 transition cursor-pointer"
        >
          <MessageCircle className="w-4 h-4 text-[#E0BC6B]" />
          <span className="text-sm font-medium">Ask Concierge</span>
        </button>
      )}
    </div>
  );
}
