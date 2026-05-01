import { CheckCircle2, Circle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SkillGroup, CoupleSkills } from "@/lib/profileFieldResolver";

// Friendly service label mapping
const FRIENDLY: Record<string, string> = {
  "House Maid": "cleaning",
  "Cook": "cooking",
  "Babysitter": "baby care",
  "Patient Care": "patient care",
  "Elder Care": "elder care",
  "Japa Maid": "japa care",
  "Housekeeping": "housekeeping",
  house_maid: "cleaning",
  cook: "cooking",
  babysitter: "baby care",
  patient_care: "patient care",
};

const SERVICE_TITLE: Record<string, string> = {
  "House Maid": "House Maid Skills",
  "Cook": "Cook Skills",
  "Babysitter": "Babysitter Skills",
  "Patient Care": "Patient Care Skills",
  "Elder Care": "Elder Care Skills",
  "Japa Maid": "Japa Maid Skills",
  "Housekeeping": "Housekeeping Skills",
};

const friendlyService = (k: string) => FRIENDLY[k] || k.toLowerCase();
const serviceTitle = (k: string) => SERVICE_TITLE[k] || `${k} Skills`;

type GroupValue = string[] | SkillGroup;

function normalize(v: GroupValue): { selected: string[]; all: string[] } {
  if (Array.isArray(v)) return { selected: v, all: v };
  const selected = v.selected || [];
  const all = v.all && v.all.length ? v.all : selected;
  return { selected, all };
}

/* ---------------- INTERNAL VIEW ---------------- */

function PersonGroupsInternal({
  personName,
  groups,
}: {
  personName?: string;
  groups: Record<string, GroupValue>;
}) {
  const entries = Object.entries(groups).filter(([, v]) => normalize(v).all.length > 0);
  if (!entries.length) return null;

  return (
    <div>
      {personName && (
        <h3 className="text-base font-semibold text-foreground mb-3">{personName}</h3>
      )}
      <div className={cn("space-y-4", personName && "pl-3 border-l-2 border-border/50")}>
        {entries.map(([cat, raw], idx) => {
          const { selected, all } = normalize(raw);
          const sel = new Set(selected);
          const ordered = [
            ...all.filter((s) => sel.has(s)).sort((a, b) => a.localeCompare(b)),
            ...all.filter((s) => !sel.has(s)).sort((a, b) => a.localeCompare(b)),
          ];
          return (
            <div key={cat}>
              <h4 className="text-sm font-medium text-foreground/90 mb-2">
                Can help in {friendlyService(cat)}
              </h4>
              <ul className="grid grid-cols-2 sm:grid-cols-3 gap-y-1 gap-x-4">
                {ordered.map((s) => {
                  const isOn = sel.has(s);
                  return (
                    <li
                      key={s}
                      className={cn(
                        "flex items-center gap-1.5 text-xs",
                        isOn ? "text-foreground/90" : "text-muted-foreground/60"
                      )}
                    >
                      {isOn ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />
                      )}
                      <span className="truncate">{s}</span>
                    </li>
                  );
                })}
              </ul>
              {idx < entries.length - 1 && <div className="mt-3 border-t border-border/40" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- CLIENT VIEW ---------------- */

function ClientChipsByService({
  groupsByService,
  accent,
}: {
  groupsByService: Record<string, string[]>;
  accent?: string;
}) {
  const entries = Object.entries(groupsByService).filter(([, v]) => v.length > 0);
  if (!entries.length) return null;

  return (
    <div className="space-y-5">
      {entries.map(([cat, skills]) => (
        <div key={cat}>
          <h4
            className="text-base font-semibold mb-3"
            style={accent ? { color: accent } : undefined}
          >
            {serviceTitle(cat)}
          </h4>
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1.5 text-sm font-medium text-neutral-800"
              >
                <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" strokeWidth={2.25} />
                {s}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- PUBLIC ---------------- */

export default function SkillGroups({
  groups,
  coupleSkills,
  viewer = "internal",
  accent,
}: {
  groups?: Record<string, GroupValue>;
  coupleSkills?: CoupleSkills;
  viewer?: "internal" | "client";
  accent?: string;
}) {
  if (viewer === "client") {
    const merged: Record<string, Set<string>> = {};
    const addGroups = (gs?: Record<string, GroupValue>) => {
      if (!gs) return;
      for (const [cat, raw] of Object.entries(gs)) {
        const { selected } = normalize(raw);
        if (!selected.length) continue;
        (merged[cat] ||= new Set());
        selected.forEach((s) => merged[cat].add(s));
      }
    };

    if (coupleSkills) {
      addGroups(coupleSkills.primary?.groups);
      addGroups(coupleSkills.partner?.groups);
    } else if (groups) {
      addGroups(groups);
    }

    const out: Record<string, string[]> = {};
    for (const [cat, set] of Object.entries(merged)) {
      out[cat] = Array.from(set).sort((a, b) => a.localeCompare(b));
    }
    return <ClientChipsByService groupsByService={out} accent={accent} />;
  }

  // INTERNAL mode (default)
  if (coupleSkills) {
    const { primary, partner } = coupleSkills;
    const showPartner = partner && Object.keys(partner.groups || {}).length > 0;
    return (
      <div className="space-y-5">
        <PersonGroupsInternal personName={primary.name} groups={primary.groups} />
        {showPartner && (
          <>
            <hr className="border-t border-border my-2" />
            <PersonGroupsInternal personName={partner!.name} groups={partner!.groups} />
          </>
        )}
      </div>
    );
  }
  if (groups) return <PersonGroupsInternal groups={groups} />;
  return null;
}

