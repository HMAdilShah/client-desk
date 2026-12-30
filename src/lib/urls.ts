export function normalizeUrl(input: string): string {
  const raw = input.trim();
  if (!raw) return "";
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const u = new URL(withProto);
    u.hash = "";
    u.hostname = u.hostname.toLowerCase();
    u.protocol = u.protocol.toLowerCase();
    if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "");
    for (const key of [...u.searchParams.keys()]) {
      if (key.toLowerCase().startsWith("utm_")) u.searchParams.delete(key);
    }
    return u.toString();
  } catch {
    return raw;
  }
}

export function isHttpUrl(input: string): boolean {
  try {
    const u = new URL(input.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function whatsAppDigits(value: string): string | null {
  const first = value.split(",")[0]?.trim() || "";
  const digits = first.replace(/\D/g, "");
  if (digits.length < 8) return null;
  if (first.startsWith("+") || digits.length >= 10) return digits;
  return null;
}

export function whatsAppLink(value: string, text?: string): string | null {
  const digits = whatsAppDigits(value);
  if (!digits) return null;
  const base = `https://wa.me/${digits}`;
  const message = (text || "").trim();
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function normalizeDemoUrl(input: string): string {
  const raw = input.trim();
  if (!raw) return "";
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const u = new URL(withProto);
    u.hash = "";
    u.hostname = u.hostname.toLowerCase();
    u.protocol = u.protocol.toLowerCase();
    if (u.pathname.length > 1) {
      u.pathname = u.pathname.replace(/\/+$/, "");
      if (!u.pathname.includes(".")) u.pathname += "/";
    }
    return u.toString();
  } catch {
    return raw;
  }
}

export function mailLink(value: string, subject = "", body = ""): string | null {
  const first = value.split(",")[0]?.trim() || "";
  if (!first.includes("@")) return null;
  const params = new URLSearchParams();
  if (subject.trim()) params.set("subject", subject.trim());
  if (body.trim()) params.set("body", body.trim());
  const query = params.toString();
  return query ? `mailto:${first}?${query}` : `mailto:${first}`;
}

export function telLink(value: string): string | null {
  const first = value.split(",")[0]?.trim() || "";
  const digits = first.replace(/[^\d+]/g, "");
  if (digits.replace(/\D/g, "").length < 7) return null;
  return `tel:${digits}`;
}
