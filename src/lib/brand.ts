export const BRAND = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "DineLoop",
  tagline:
    process.env.NEXT_PUBLIC_BRAND_TAGLINE ||
    "Smart Guest Retention for Restaurants & Hotels",
  domain: process.env.NEXT_PUBLIC_PRIMARY_DOMAIN || "dineloop.in",
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
};

export const DEFAULT_BRAND_CONFIG = {
  theme: "cream" as "cream" | "obsidian",
  primaryColor: "#B88B32",
  accentColor: "#1D7A6E",
  logoUrl: "",
  tagline: "",
};

export type TenantBrandConfig = typeof DEFAULT_BRAND_CONFIG;

export function resolveBrandConfig(raw: unknown): TenantBrandConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_BRAND_CONFIG };
  const obj = raw as Record<string, unknown>;
  return {
    theme: obj.theme === "obsidian" ? "obsidian" : "cream",
    primaryColor:
      typeof obj.primaryColor === "string" && obj.primaryColor.startsWith("#")
        ? obj.primaryColor
        : DEFAULT_BRAND_CONFIG.primaryColor,
    accentColor:
      typeof obj.accentColor === "string" && obj.accentColor.startsWith("#")
        ? obj.accentColor
        : DEFAULT_BRAND_CONFIG.accentColor,
    logoUrl: typeof obj.logoUrl === "string" ? obj.logoUrl : "",
    tagline: typeof obj.tagline === "string" ? obj.tagline : "",
  };
}
