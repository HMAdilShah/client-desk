export const LINKEDIN_PROFILE_URL = "https://www.linkedin.com/in/flutter-engineer-expert-muhammad-adil/";

export type LinkedInIdea = {
  title: string;
  prompt: string;
};

const IDEAS: LinkedInIdea[] = [
  {
    title: "A restaurant POS that survives a rush",
    prompt:
      "Write a bookmark-worthy post about a generic restaurant POS and kitchen app. Cover the problem developers hit when tickets pile up, printers lag, and the kitchen cannot wait on a spinner. Give a short checklist. Do not name any client or product.",
  },
  {
    title: "A clinic app on a weak phone connection",
    prompt:
      "Write a useful post about a generic telemedicine or clinic app: waiting patients, dropped calls, and a doctor who needs the chart in one tap. Include how to handle the failure. Do not name any client or product.",
  },
  {
    title: "A sales CRM that beats WhatsApp screenshots",
    prompt:
      "Explain why a generic field-sales or real-estate CRM has to make follow-ups, listings, and notes faster than chat screenshots. Give a practical build checklist. Do not name any client or product.",
  },
  {
    title: "Trust on a B2B marketplace",
    prompt:
      "Write what a generic B2B marketplace app must show before a buyer trusts a new supplier: stock, price, and a clear next step. Add the bugs that usually break that trust. Do not name any client or product.",
  },
  {
    title: "Offline-first field work",
    prompt:
      "Post about offline-first mobile apps: a salesperson or technician should log work when the signal drops, then sync without losing the day. Include the sync bugs developers usually miss. Do not name any client or product.",
  },
  {
    title: "A tracker screen people actually open",
    prompt:
      "A generic vehicle or asset tracker is useful only if the live map, trip history, and alert are obvious in three seconds. Share the design and data problems. Do not name any client or product.",
  },
  {
    title: "Hiring a developer for a new startup build",
    prompt:
      "Write a post a founder would save before hiring a software developer for a new startup: what to ask, what a first version should include, and which shortcuts create expensive rewrites. Do not name any client or product.",
  },
  {
    title: "Enhancing software that already works",
    prompt:
      "Write a practical post about improving existing software without breaking live users: audit, isolate the change, keep a rollback, and measure the old flow first. Do not name any client or product.",
  },
  {
    title: "Fixing a live app that users already complain about",
    prompt:
      "Write a checklist for resolving problems in existing software: reproduce, find the real failure, fix the smallest safe change, and tell the user what changed. Do not name any client or product.",
  },
  {
    title: "Cross-platform is a product decision",
    prompt:
      "Write why a startup often chooses one Flutter codebase for iOS and Android, and when native work is still the better call. Keep it useful enough to bookmark. Do not name any client or product.",
  },
  {
    title: "Store listing problems that look like app bugs",
    prompt:
      "Write about generic App Store and Play Store problems: crash on first open, slow login, and reviews that point at a missing flow. Give a developer triage list. Do not name any client or product.",
  },
  {
    title: "What a first software version should not include",
    prompt:
      "A founder searching for a developer often asks for every feature at once. Write a short post on scoping a first version, what to delay, and how that protects budget. Do not name any client or product.",
  },
];

export function linkedInIdeasForDate(isoDate: string): LinkedInIdea[] {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const start = ((dayNumber % IDEAS.length) + IDEAS.length) % IDEAS.length;
  return [0, 1, 2].map((offset) => IDEAS[(start + offset) % IDEAS.length]);
}
