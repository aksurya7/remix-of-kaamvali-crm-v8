import { CheckCircle2 } from "lucide-react";

// Friendly service label mapping (resolver returns "House Maid" etc.)
const FRIENDLY: Record<string, string> = {
  "House Maid": "cleaning",
  "Cook": "cooking",
  "Babysitter": "baby care",
  "Patient Care": "patient care",
  // also support raw keys, just in case
  house_maid: "cleaning",
  cook: "cooking",
  babysitter: "baby care",
  patient_care: "patient care",
};

const friendly = (k: string) => {
  if (k.startsWith("Partner — ")) {
    const rest = k.replace("Partner — ", "");
    return `Partner can help in ${FRIENDLY[rest] || rest.toLowerCase()}`;
  }
  return `Can help in ${FRIENDLY[k] || k.toLowerCase()}`;
};

export default function SkillGroups({ groups }: { groups: Record<string, string[]> }) {
  const entries = Object.entries(groups).filter(([, v]) => Array.isArray(v) && v.length);
  if (!entries.length) return null;

  return (
    <div className="space-y-4">
      {entries.map(([cat, items], idx) => (
        <div key={cat}>
          <h4 className="text-sm font-medium text-foreground/90 mb-2">{friendly(cat)}</h4>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-y-1 gap-x-4">
            {items.map((s) => (
              <li key={s} className="flex items-center gap-1.5 text-xs text-foreground/80">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                <span className="truncate">{s}</span>
              </li>
            ))}
          </ul>
          {idx < entries.length - 1 && <div className="mt-3 border-t border-border/50" />}
        </div>
      ))}
    </div>
  );
}
