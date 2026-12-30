export function partnershipSubject(businessName: string) {
  const name = businessName.trim() || "your agency";
  return `White-label software partnership for ${name} clients`;
}

export function partnershipMessage(businessName: string, area = "") {
  const name = businessName.trim() || "there";
  const place = area.trim() ? ` for your ${area.trim()} clients` : " for your clients";
  return `Hello ${name} team, this is Adil from Zephyr Solutions. I build white-label software for agencies: booking apps, clinic apps, restaurant order apps, salon apps, delivery apps, and business websites. We can work on a 30-40% referral, depending on the project type. Would that be useful${place}?`;
}

export function partnershipCopy(businessName: string, area = "") {
  return `Subject: ${partnershipSubject(businessName)}\n\n${partnershipMessage(businessName, area)}`;
}

export function looksLikeOldPartnership(message: string) {
  return /zephyrsols\.co\.uk|30-40% margin|15% referral|A short overview of our work/i.test(message);
}
