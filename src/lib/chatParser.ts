import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { MUMBAI_AREAS } from "@/data/serviceSkills";

// Rule-based parser for extracting maid/client data from natural language

interface ParsedMaid {
  name?: string;
  phone?: string;
  age?: number;
  services?: ServiceType[];
  work_area?: string;
  salary_expectation?: number;
  experience_years?: number;
  work_type?: string;
  work_hours?: string;
}

interface ParsedClient {
  client_name?: string;
  phone?: string;
  location?: string;
  services_needed?: ServiceType[];
  budget_min?: number;
  budget_max?: number;
  hours_needed?: string;
  timing?: string;
  bhk?: string;
  num_persons?: number;
}

interface ParseResult {
  type: "maid" | "client" | "query" | "unknown";
  data: ParsedMaid | ParsedClient | null;
  query?: string;
  confidence: number;
}

const SERVICE_KEYWORDS: Record<ServiceType, string[]> = {
  house_maid: ["house maid", "housemaid", "household", "cleaning", "maid"],
  cook: ["cook", "maharaj", "cooking", "chef"],
  babysitter: ["babysitter", "nanny", "baby", "child care", "childcare"],
  elder_care: ["elder care", "elderly", "old age", "senior care"],
  patient_care: ["patient care", "patient", "nurse", "nursing"],
  japa_maid: ["japa", "japa maid", "maternity", "newborn"],
  housekeeping: ["housekeeping", "housekeeper", "house keeping"],
};

function extractPhone(text: string): string | undefined {
  const match = text.match(/\b(\d{10})\b/) || text.match(/(\+91\s?\d{10})/);
  return match ? match[1].replace(/\D/g, "").slice(-10) : undefined;
}

function extractAge(text: string): number | undefined {
  const match = text.match(/\b(\d{2})\s*(years?\s*old|yrs?|age)\b/i) ||
    text.match(/\bage\s*:?\s*(\d{2})\b/i);
  return match ? parseInt(match[1]) : undefined;
}

function extractSalary(text: string): { min?: number; max?: number } {
  // "16-17K" or "16000-17000" or "salary 15000"
  const rangeK = text.match(/(\d{1,3})\s*[-–to]+\s*(\d{1,3})\s*k/i);
  if (rangeK) return { min: parseInt(rangeK[1]) * 1000, max: parseInt(rangeK[2]) * 1000 };

  const range = text.match(/(\d{4,6})\s*[-–to]+\s*(\d{4,6})/);
  if (range) return { min: parseInt(range[1]), max: parseInt(range[2]) };

  const single = text.match(/(?:salary|budget|₹|rs)\s*:?\s*(\d{4,6})/i);
  if (single) return { min: parseInt(single[1]), max: parseInt(single[1]) };

  return {};
}

function extractServices(text: string): ServiceType[] {
  const lower = text.toLowerCase();
  const found: ServiceType[] = [];
  for (const [service, keywords] of Object.entries(SERVICE_KEYWORDS)) {
    if (keywords.some((k) => lower.includes(k))) {
      found.push(service as ServiceType);
    }
  }
  return found;
}

function extractLocation(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const area of MUMBAI_AREAS) {
    if (lower.includes(area.toLowerCase())) return area;
  }
  // Try to extract from "location: X"
  const match = text.match(/location\s*:?\s*([A-Za-z\s]+)/i);
  if (match) return match[1].trim();
  return undefined;
}

function extractName(text: string): string | undefined {
  const match = text.match(/(?:name|named?)\s*:?\s*([A-Za-z\s]{2,30})/i);
  return match ? match[1].trim() : undefined;
}

function extractBHK(text: string): string | undefined {
  const match = text.match(/(\d)\s*bhk/i);
  return match ? `${match[1]}BHK` : undefined;
}

function extractHours(text: string): string | undefined {
  const match = text.match(/(\d{1,2})\s*(?:hrs?|hours?)\b/i);
  if (match) {
    const h = parseInt(match[1]);
    if ([8, 10, 12, 24].includes(h)) return String(h);
  }
  return undefined;
}

function extractTiming(text: string): string | undefined {
  const match = text.match(/(\d{1,2}\s*(?:am|pm)\s*(?:to|-)\s*\d{1,2}\s*(?:am|pm))/i);
  return match ? match[1] : undefined;
}

function extractExperience(text: string): number | undefined {
  const match = text.match(/(\d{1,2})\s*(?:years?|yrs?)\s*(?:exp|experience)/i);
  return match ? parseInt(match[1]) : undefined;
}

export function parseMessage(text: string): ParseResult {
  const lower = text.toLowerCase();

  // Detect intent
  const isClient = lower.includes("requirement") || lower.includes("client") || lower.includes("need") || lower.includes("looking for");
  const isMaid = lower.includes("register") || lower.includes("maid profile") || lower.includes("new maid") || lower.includes("add maid");
  const isQuery = lower.includes("how many") || lower.includes("show me") || lower.includes("list") || lower.includes("find") || lower.includes("search") || lower.includes("match");

  if (isQuery) {
    return { type: "query", data: null, query: text, confidence: 0.7 };
  }

  if (isClient || (!isMaid && extractBHK(text))) {
    const salary = extractSalary(text);
    const data: ParsedClient = {
      client_name: extractName(text),
      phone: extractPhone(text),
      location: extractLocation(text),
      services_needed: extractServices(text),
      budget_min: salary.min,
      budget_max: salary.max,
      hours_needed: extractHours(text),
      timing: extractTiming(text),
      bhk: extractBHK(text),
    };
    const filled = Object.values(data).filter(v => v !== undefined && (Array.isArray(v) ? v.length > 0 : true)).length;
    return { type: "client", data, confidence: Math.min(1, filled / 5) };
  }

  if (isMaid || extractName(text) || extractPhone(text)) {
    const salary = extractSalary(text);
    const data: ParsedMaid = {
      name: extractName(text),
      phone: extractPhone(text),
      age: extractAge(text),
      services: extractServices(text),
      work_area: extractLocation(text),
      salary_expectation: salary.min,
      experience_years: extractExperience(text),
    };
    const filled = Object.values(data).filter(v => v !== undefined && (Array.isArray(v) ? v.length > 0 : true)).length;
    return { type: "maid", data, confidence: Math.min(1, filled / 4) };
  }

  return { type: "unknown", data: null, confidence: 0 };
}

export function generateMatchResponse(
  services: ServiceType[],
  location: string | undefined,
  budgetMax: number | undefined,
  maids: any[]
): string {
  let filtered = maids;

  if (services.length > 0) {
    filtered = filtered.filter((m) =>
      services.some((s) => m.services?.includes(s))
    );
  }

  if (location) {
    const locLower = location.toLowerCase();
    const exactMatch = filtered.filter((m) => m.work_area?.toLowerCase() === locLower);
    if (exactMatch.length > 0) filtered = exactMatch;
  }

  if (budgetMax) {
    filtered = filtered.filter((m) => !m.salary_expectation || m.salary_expectation <= budgetMax * 1.2);
  }

  const total = maids.length;
  const matching = filtered.length;
  const pct = total > 0 ? Math.round((matching / total) * 100) : 0;

  let response = `## 📊 Requirement Analysis\n\n`;
  response += `**Matching Profiles:** ${matching} out of ${total} maids (${pct}% coverage)\n\n`;

  if (matching === 0) {
    response += `⚠️ No exact matches found. Consider:\n- Expanding the location search area\n- Adjusting the budget range\n- Looking at maids with partial skill matches\n`;
  } else {
    response += `**Fulfillment Probability:** `;
    if (pct >= 80) response += `🟢 **High (${pct}%)** — Strong chances of fulfilling this requirement\n\n`;
    else if (pct >= 40) response += `🟡 **Medium (${pct}%)** — Moderate chances, may need some flexibility\n\n`;
    else response += `🔴 **Low (${pct}%)** — Limited options, recommend expanding criteria\n\n`;

    response += `### Top Matches:\n\n`;
    filtered.slice(0, 5).forEach((m, i) => {
      const svcLabels = (m.services || []).map((s: string) => SERVICE_LABELS[s as ServiceType] || s).join(", ");
      response += `${i + 1}. **${m.name}** — ${m.work_area} · ₹${m.salary_expectation?.toLocaleString() || "N/A"} · ${svcLabels}\n`;
    });
  }

  return response;
}
