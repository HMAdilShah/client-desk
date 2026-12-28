export function partnershipMessage(businessName: string, area = "") {
  const name = businessName.trim() || "there";
  const place = area.trim() ? ` for your ${area.trim()} clients` : " for your clients";
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "partner";
  return `Hello ${name} team, this is Adil from Zephyr Solutions. We build Flutter apps and websites white-label for social, branding and SEO agencies. You can price that work to your client with a 30-40% margin, or we can work on a 15% referral if you introduce a client who needs an app or site. A short overview of our work: https://zephyrsols.co.uk/?ref=${slug} Would either option be useful${place}?`;
}
