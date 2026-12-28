export type OutreachWindow = {
  label: string;
  start: string;
  end: string;
};

function areaText(area: string, category = "") {
  return `${area} ${category}`.toLowerCase();
}

export function outreachWindow(area: string, category = ""): OutreachWindow {
  const text = areaText(area, category);
  if (/(birmingham|manchester|london|uk|united kingdom|england)/.test(text)) {
    return { label: "Best time 2:30–4:30 PM PKT (UK morning)", start: "14:30", end: "16:30" };
  }
  if (/(dubai|uae|abu dhabi|sharjah|deira|qatar|doha)/.test(text)) {
    return { label: "Best time 10:30 AM–12:30 PM PKT (Gulf morning)", start: "10:30", end: "12:30" };
  }
  if (/(riyadh|saudi|jeddah|ksa)/.test(text)) {
    return { label: "Best time 10:30 AM–12:30 PM PKT (Saudi morning)", start: "10:30", end: "12:30" };
  }
  if (/(pakistan|karachi|lahore|islamabad)/.test(text)) {
    return { label: "Best time 10:00 AM–12:00 PM PKT", start: "10:00", end: "12:00" };
  }
  return { label: "Best time 11:00 AM–1:00 PM PKT", start: "11:00", end: "13:00" };
}

export function karachiClock(now = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

export function inOutreachWindow(start: string, end: string, now = new Date()): boolean {
  if (!start || !end) return false;
  const clock = karachiClock(now);
  return clock >= start && clock <= end;
}

export function isDueTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
