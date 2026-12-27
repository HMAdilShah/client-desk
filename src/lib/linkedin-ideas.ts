export const LINKEDIN_PROFILE_URL = "https://www.linkedin.com/in/flutter-engineer-expert-muhammad-adil/";

export type LinkedInIdea = {
  title: string;
  prompt: string;
};

const IDEAS: LinkedInIdea[] = [
  {
    title: "Restaurant POS that survives a rush",
    prompt:
      "Share one lesson from building Scribes and SMACC restaurant POS / kitchen apps: what a Flutter order screen needs when tickets pile up, printers lag, and the kitchen cannot wait on a spinner.",
  },
  {
    title: "Telemedicine on a phone, not a clinic PC",
    prompt:
      "Write a short post from EFUmHealth: how a Flutter telemedicine flow should handle a weak connection, a waiting patient, and a doctor who needs the chart in one tap.",
  },
  {
    title: "Real-estate CRM for a Dubai desk",
    prompt:
      "Use Foxhills Dubai as the example. Explain why a real-estate CRM on mobile has to make follow-ups, listings, and agent notes faster than WhatsApp screenshots.",
  },
  {
    title: "B2B marketplace trust",
    prompt:
      "Talk about Puhanch: what a B2B marketplace app must show before a buyer trusts a new supplier — stock, price, and a clear next step.",
  },
  {
    title: "Field sales without the paperwork lag",
    prompt:
      "From GSSM field sales work, post about offline-first Flutter: a salesperson should log a visit even when the signal drops, then sync without losing the day.",
  },
  {
    title: "Vehicle tracking people actually open",
    prompt:
      "Use GigaTrack. A tracker app is useful only if the live map, trip history, and alert are obvious in three seconds. Share how you design that first screen.",
  },
  {
    title: "Free SEO tools as a studio front door",
    prompt:
      "Mention the ZephyrSols free SEO tools. A small useful tool can start a client conversation better than a generic 'we build apps' post.",
  },
  {
    title: "AI in Flutter delivery this week",
    prompt:
      "Share what is current in Flutter and mobile AI right now: on-device models, coding agents, or smarter in-app search. Say how ZephyrSols uses that to ship POS, clinic, or field apps faster with fewer review cycles.",
  },
  {
    title: "How AI shortens a client build",
    prompt:
      "Post a short field note: one place AI now saves hours on a Flutter project — specs, UI variants, test cases, or store copy — and one place a human still has to own the product decision.",
  },
  {
    title: "Kitchen display vs waiter tablet",
    prompt:
      "Compare two screens from restaurant work: the kitchen needs huge status and timers; the waiter needs speed. One Flutter codebase, two jobs.",
  },
  {
    title: "What I would rebuild in a client demo",
    prompt:
      "You have been shipping free starter demo sites for local businesses. Post the checklist you use: WhatsApp booking, hours, directions, and a page that loads on a cheap phone.",
  },
  {
    title: "Cross-platform is a product decision",
    prompt:
      "Write why you still choose Flutter for client work: one team, iOS and Android, and enough control for POS hardware, maps, and clinic workflows.",
  },
  {
    title: "A trend worth learning this week",
    prompt:
      "Name the Flutter, mobile, or AI development trend people in this stack are sharing this week, and tie it to a real portfolio piece — Scribes, EFUmHealth, Foxhills, Puhanch, GSSM, GigaTrack, or ZephyrSols.",
  },
];

export function linkedInIdeasForDate(isoDate: string): LinkedInIdea[] {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const start = ((dayNumber % IDEAS.length) + IDEAS.length) % IDEAS.length;
  return [0, 1, 2].map((offset) => IDEAS[(start + offset) % IDEAS.length]);
}
