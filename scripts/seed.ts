import { join } from "path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { noonUtc, dateOnlyToDate, karachiDate } from "../src/lib/dates";
import { normalizeUrl } from "../src/lib/urls";
import { classifyRows, loadSheet, type MappedLead } from "./import-leads";
import { loadEnv } from "./load-env";

loadEnv();

const dryRun = process.argv.includes("--dry-run");
const workbook = join(process.cwd(), "data", "client_outreach_todo.xlsx");

function contactFlags(lead: MappedLead): string {
  const flags = [
    lead.email ? "email" : "",
    lead.phone ? "phone" : "",
    lead.whatsapp ? "WhatsApp" : "",
    lead.linkedin ? "LinkedIn" : "",
    lead.website ? "website" : "",
    lead.otherSocials ? "social" : "",
  ].filter(Boolean);
  return flags.length ? flags.join(", ") : "no direct contact";
}

async function main() {
  const today = karachiDate();
  const rows = loadSheet(workbook);
  const classified = classifyRows(rows, today);
  const imports = classified.filter((row) => row.action === "import");
  const india = classified.filter((row) => row.action === "exclude" && row.india.length);
  const upwork = classified.filter((row) => row.action === "exclude" && row.upwork);
  const excludedIds = new Set(
    classified.filter((row) => row.action === "exclude").map((row) => row.rowNumber),
  );

  console.log("Client Desk seed\n");
  console.log(`Workbook: ${workbook}`);
  console.log(`Rows on the Leads sheet: ${rows.length}`);
  console.log(`Eligible to import: ${imports.length}`);
  console.log(`Excluded — India: ${india.length}`);
  console.log(`Excluded — Upwork: ${upwork.length}`);
  console.log(`Excluded in total: ${excludedIds.size}`);
  const overlap = classified.filter((row) => row.action === "exclude" && row.india.length && row.upwork).length;
  console.log(`Counted in both India and Upwork: ${overlap}`);

  console.log("\nExcluded because the lead is based in India");
  for (const row of india) {
    if (row.action !== "exclude") continue;
    console.log(`  Row ${row.rowNumber} · ${row.name} — ${row.india.join("; ")}`);
  }
  console.log("\nExcluded because the lead is on Upwork");
  for (const row of upwork) {
    if (row.action !== "exclude") continue;
    console.log(`  Row ${row.rowNumber} · ${row.name} — link on upwork.com`);
  }

  const withEmail = imports.filter((row) => row.action === "import" && row.lead.email).length;
  const withPhone = imports.filter((row) => row.action === "import" && row.lead.phone).length;
  const withWa = imports.filter((row) => row.action === "import" && row.lead.whatsapp).length;
  const noDirect = imports.filter(
    (row) => row.action === "import" && !row.lead.email && !row.lead.phone && !row.lead.whatsapp,
  ).length;
  const datedToday = imports.filter((row) => row.action === "import" && !row.lead.datedFromSheet).length;
  console.log("\nContact fields on eligible leads");
  console.log(`  With email: ${withEmail}`);
  console.log(`  With phone: ${withPhone}`);
  console.log(`  With WhatsApp: ${withWa}`);
  console.log(`  No direct contact yet: ${noDirect}`);
  console.log(`  No posted date, so date added is ${today}: ${datedToday}`);

  if (dryRun) {
    console.log("\nDry run — nothing was written.\n");
    for (const row of imports) {
      if (row.action !== "import") continue;
      const lead = row.lead;
      console.log(
        [
          lead.clientName,
          lead.platform,
          lead.category,
          lead.priority,
          lead.location || "—",
          lead.dateAdded,
          lead.nextFollowUp || "—",
          lead.budget || "—",
          contactFlags(lead),
          lead.email || "—",
          lead.phone || "—",
          lead.whatsapp || "—",
          lead.otherSocials || "—",
        ].join(" | "),
      );
    }
    return;
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || !password || password.length < 8) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters) before seeding.");
  }
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before seeding.");

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    const admin = existing
      ? existing
      : await prisma.user.create({
          data: {
            email,
            name: "H. M. Adil Hussain",
            passwordHash: await bcrypt.hash(password, 10),
            role: "ADMIN",
          },
        });
    console.log(existing ? `\nAdmin already exists: ${email} (password left unchanged)` : `\nAdmin created: ${email}`);

    let created = 0;
    let already = 0;
    for (const row of imports) {
      if (row.action !== "import") continue;
      const lead = row.lead;
      const postUrl = lead.postUrl ? normalizeUrl(lead.postUrl) : null;
      if (postUrl) {
        const found = await prisma.lead.findUnique({ where: { postUrl }, select: { id: true } });
        if (found) {
          already += 1;
          continue;
        }
      }
      await prisma.lead.create({
        data: {
          clientName: lead.clientName,
          company: lead.company,
          location: lead.location,
          platform: lead.platform,
          category: lead.category,
          priority: lead.priority,
          status: lead.status,
          budget: lead.budget,
          need: lead.need,
          email: lead.email,
          phone: lead.phone,
          whatsapp: lead.whatsapp,
          linkedin: lead.linkedin,
          website: lead.website,
          otherSocials: lead.otherSocials,
          message: lead.message,
          notes: lead.notes,
          postUrl,
          dateAdded: noonUtc(lead.dateAdded),
          nextFollowUp: lead.nextFollowUp ? dateOnlyToDate(lead.nextFollowUp) : null,
          lastActivityAt: new Date(),
          activities: {
            create: {
              userId: admin.id,
              kind: "import",
              body: "Imported from the outreach spreadsheet.",
            },
          },
        },
      });
      created += 1;
    }

    console.log("\nDatabase");
    console.log(`  Imported now: ${created}`);
    console.log(`  Already in the database: ${already}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
