const SENSITIVE_KEYS = /phone|password|pin|secret|token|apikey|authorization|email/i;

function redactValue(key: string, value: unknown): unknown {
  if (typeof value === "string") {
    if (SENSITIVE_KEYS.test(key)) {
      if (value.length <= 4) return "****";
      return `${value.slice(0, 2)}****${value.slice(-2)}`;
    }
    // Redact inline Indian phone numbers
    return value.replace(/(\+91)?[6-9]\d{9}/g, (m) => `${m.slice(0, 3)}••••${m.slice(-3)}`);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(key, item));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = redactValue(k, v);
    }
    return out;
  }
  return value;
}

function emit(level: "info" | "warn" | "error", msg: string, meta?: Record<string, unknown>) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    msg,
    ...(meta ? (redactValue("meta", meta) as Record<string, unknown>) : {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (msg: string, meta?: Record<string, unknown>) => emit("info", msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => emit("warn", msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => emit("error", msg, meta),
};
