"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";
import { Sparkles } from "lucide-react";

export function BrandLogo({ size = "md", light = false }: { size?: "sm" | "md" | "lg"; light?: boolean }) {
  const box = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const txt = size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={cn(
          box,
          "rounded-xl flex items-center justify-center shadow-sm border border-[#D8BE83]/50",
          "bg-gradient-to-br from-[#C9A24B] to-[#9F7626] text-white"
        )}
      >
        <Sparkles className={size === "sm" ? "w-4 h-4" : "w-5 h-5"} />
      </div>
      <span
        className={cn(
          "font-display font-semibold tracking-tight",
          txt,
          light ? "text-white" : "text-[#17181C]"
        )}
      >
        {BRAND.name}
      </span>
    </div>
  );
}

export function Card({
  className,
  hover,
  children,
}: {
  className?: string;
  hover?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "cream-card rounded-2xl p-5",
        hover && "cream-card-hover",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: "neutral" | "gold" | "teal" | "coral" | "dark";
  className?: string;
}) {
  const styles: Record<string, string> = {
    neutral: "bg-[#F3EEE4] text-[#5B554C] border-[#E6DEC8]",
    gold: "bg-[#FBF4E4] text-[#8F6A1F] border-[#E8D5A8]",
    teal: "bg-[#E8F4F2] text-[#156056] border-[#BFE0DA]",
    coral: "bg-[#FCEDEB] text-[#A84336] border-[#F0C6BF]",
    dark: "bg-[#17181C] text-[#FAF7F2] border-[#17181C]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "outline" | "teal" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const variants: Record<string, string> = {
    primary: "bg-[#B88B32] hover:bg-[#9F7626] text-white shadow-sm",
    secondary: "bg-[#17181C] hover:bg-[#2A2C33] text-[#FAF7F2]",
    teal: "bg-[#1D7A6E] hover:bg-[#166258] text-white shadow-sm",
    outline: "bg-white hover:bg-[#FAF7F2] text-[#17181C] border border-[#DDD4BE]",
    ghost: "hover:bg-[#F3EEE4] text-[#4E4940]",
    danger: "bg-[#C85A4B] hover:bg-[#B0493B] text-white",
  };
  const sizes: Record<string, string> = {
    sm: "px-3 py-1.5 text-xs rounded-lg",
    md: "px-4 py-2.5 text-sm rounded-xl",
    lg: "px-6 py-3.5 text-base rounded-xl",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B88B32]/50",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-xl border border-[#DDD4BE] bg-white px-3.5 py-2.5 text-sm text-[#17181C] placeholder:text-[#9A9385] transition focus:border-[#B88B32] focus:outline-none focus:ring-2 focus:ring-[#B88B32]/20",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full rounded-xl border border-[#DDD4BE] bg-white px-3.5 py-2.5 text-sm text-[#17181C] transition focus:border-[#B88B32] focus:outline-none focus:ring-2 focus:ring-[#B88B32]/20",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-[#EDE6D8]",
        className
      )}
    />
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div>
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88B32] mb-1">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#17181C] tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-[#635D53] max-w-2xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
