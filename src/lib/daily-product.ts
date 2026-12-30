import { karachiDate } from "./dates";

export type DailyProductIdea = {
  name: string;
  category: string;
  competitorNote: string;
  offer: string;
  why: string;
};

const PRODUCTS: DailyProductIdea[] = [
  {
    name: "Clinic booking desk",
    category: "Clinic and appointment app",
    competitorNote: "Clinic booking platforms often charge a monthly fee plus a fee on each booking.",
    offer: "Free for a small clinic, or a very small monthly fee.",
    why: "A clinic needs today's appointments, reminders, and a simple patient list. That first version can stay small.",
  },
  {
    name: "Salon booking desk",
    category: "Salon and spa booking app",
    competitorNote: "Salon booking tools often take a monthly subscription or a cut of each booking.",
    offer: "Free starter, or a very small monthly fee.",
    why: "A salon needs services, staff time, and WhatsApp reminders. That is enough for a first public product.",
  },
  {
    name: "Restaurant order desk",
    category: "Restaurant order and kitchen app",
    competitorNote: "Restaurant order platforms often charge monthly software fees plus card fees.",
    offer: "Free for a single restaurant, or a very small monthly fee.",
    why: "A restaurant needs the menu, the order, the kitchen ticket, and a retry when print fails.",
  },
  {
    name: "Field job desk",
    category: "Field service and job app",
    competitorNote: "Field-service tools for small teams often sit on expensive monthly plans.",
    offer: "Free for a small crew, or a very small monthly fee.",
    why: "A technician needs today's jobs, the address, the note, and a photo that still saves on a weak signal.",
  },
  {
    name: "Invoice follow-up desk",
    category: "Invoice and payment reminder app",
    competitorNote: "Invoice tools often lock reminders and reports behind a paid plan.",
    offer: "Free for a small business, or a very small monthly fee.",
    why: "A small firm needs unpaid invoices, a reminder, and a clear paid or unpaid state.",
  },
  {
    name: "Delivery run desk",
    category: "Local delivery app",
    competitorNote: "Delivery platforms often take a commission on every order.",
    offer: "Free for a small shop, or a very small monthly fee.",
    why: "A shop needs the order, the rider, and a simple status the customer can trust.",
  },
  {
    name: "Gym member desk",
    category: "Gym and membership app",
    competitorNote: "Gym software often charges a monthly fee per location.",
    offer: "Free for a small gym, or a very small monthly fee.",
    why: "A gym needs members, expiry dates, and a check-in that works at the front desk.",
  },
];

export function dailyProductForDate(dateKey = karachiDate()): DailyProductIdea {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return PRODUCTS[((dayNumber % PRODUCTS.length) + PRODUCTS.length) % PRODUCTS.length];
}
