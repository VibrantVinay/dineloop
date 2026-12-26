"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { Star, CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { Button, Card } from "@/components/ui";

export default function FeedbackPage() {
  const { token } = useParams<{ token: string }>();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState<{ googleReviewUrl?: string | null } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return;
    setLoading(true);
    try {
      const res = await fetch("/api/public/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outletSlug: token, rating, comment }),
      });
      const data = (await res.json()) as { googleReviewUrl?: string | null };
      if (res.ok) setSubmitted(data);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen cream-gradient-hero flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-7 text-center">
        {!submitted ? (
          <form onSubmit={(e) => void submit(e)} className="space-y-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88B32]">
                Guest Experience Check
              </p>
              <h1 className="font-display text-2xl font-semibold mt-1">
                How was your visit today?
              </h1>
              <p className="text-xs text-[#635D53] mt-1">
                Your honest rating helps our team serve you better.
              </p>
            </div>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-2 rounded-xl hover:bg-[#FBF4E4] transition cursor-pointer"
                  aria-label={`Rate ${n} stars`}
                >
                  <Star
                    className={`w-9 h-9 ${
                      n <= rating ? "fill-[#C9A24B] text-[#B88B32]" : "text-[#D9D0BF]"
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell us what you loved or how we can improve (optional)..."
              className="w-full rounded-xl border border-[#DDD4BE] bg-[#FAF7F2] p-3 text-sm focus:outline-none focus:border-[#B88B32]"
            />
            <Button type="submit" size="lg" className="w-full" disabled={!rating || loading}>
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Feedback
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#1D7A6E] mx-auto" />
            <h2 className="font-display text-2xl font-semibold">
              {rating >= 4 ? "Thank you for the love!" : "We heard you - sorry!"}
            </h2>
            <p className="text-sm text-[#635D53]">
              {rating >= 4
                ? "It would mean the world to our team if you shared a quick Google review."
                : "Our manager has been alerted privately to make this right for you right away."}
            </p>
            {submitted.googleReviewUrl && (
              <a
                href={submitted.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full"
              >
                <Button variant={rating >= 4 ? "teal" : "outline"} className="w-full">
                  Share on Google Reviews <ExternalLink className="w-4 h-4" />
                </Button>
              </a>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
