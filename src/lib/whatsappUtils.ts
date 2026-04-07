import { MaidProfile, SERVICE_LABELS, ServiceType } from "@/types/maid";

// Generate a text summary of a maid profile for WhatsApp sharing
export function getMaidShareText(maid: MaidProfile, companyPhone?: string): string {
  const services = maid.services.map(s => SERVICE_LABELS[s]).join(", ");
  const areas = maid.work_area;
  const salary = maid.salary_expectation ? `₹${maid.salary_expectation.toLocaleString()}` : "Negotiable";
  const exp = maid.experience_years ? `${maid.experience_years} years` : "Fresher";
  const maidId = (maid as any).maid_id || maid.id?.slice(0, 8) || "";

  let text = `*${maid.name}*\n`;
  if (maidId) text += `🆔 ID: ${maidId}\n`;
  text += `📋 Services: ${services}\n`;
  text += `📍 Area: ${areas}\n`;
  text += `💰 Salary: ${salary}\n`;
  text += `🕐 Work: ${maid.work_type.replace("_", " ")} · ${maid.work_hours}hrs\n`;
  text += `📅 Experience: ${exp}\n`;
  if (maid.languages?.length) text += `🗣 Languages: ${maid.languages.join(", ")}\n`;
  text += `\n`;
  if (companyPhone) text += `📞 Contact: ${companyPhone}\n`;
  text += `\n— Shared via kaamvali.com`;
  return text;
}

// Generate wa.me link with pre-filled message
export function getWhatsAppLink(phone: string, text: string): string {
  const cleanPhone = phone.replace(/\D/g, "");
  const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`;
}

// Share via wa.me with no specific number (user picks contact)
export function getWhatsAppShareLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// Generate match result share text
export function getMatchShareText(clientName: string, matches: { name: string; score: number; area: string; salary?: number }[]): string {
  let text = `*Match Results for ${clientName}*\n\n`;
  matches.slice(0, 5).forEach((m, i) => {
    text += `${i + 1}. ${m.name} — ${m.score}% match\n`;
    text += `   📍 ${m.area} · ₹${m.salary?.toLocaleString() || "N/A"}\n`;
  });
  text += `\n— kaamvali.com`;
  return text;
}

// Send via WhatsApp Business API (requires API key)
export async function sendWhatsAppAPI(apiKey: string, to: string, message: string): Promise<boolean> {
  try {
    // This is a placeholder for actual WhatsApp Business API integration
    // Users would configure their own Twilio/Meta API endpoint
    console.log("WhatsApp API send:", { to, message: message.substring(0, 50) + "..." });
    return true;
  } catch {
    return false;
  }
}
