import { CheckCircle2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SkillGroup, CoupleSkills } from "@/lib/profileFieldResolver";

// Friendly service label mapping (resolver returns "House Maid" etc.)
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

const friendlyService = (k: string) => FRIENDLY[k] || k.toLowerCase();

type GroupValue = string[] | SkillGroup;

function normalize(v: GroupValue): { selected: string[]; all: string[] } {
  if (Array.isArray(v)) return { selected: v, all: v };
  const selected = v.selected || [];
  const all = v.all && v.all.length ? v.all : selected;
  return { selected, all };
}

function PersonGroups({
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

export default function SkillGroups({
  groups,
  coupleSkills,
}: {
  groups?: Record<string, GroupValue>;
  coupleSkills?: CoupleSkills;
}) {
  if (coupleSkills) {
    const { primary, partner } = coupleSkills;
    const showPartner = partner && Object.keys(partner.groups || {}).length > 0;
    return (
      <div className="space-y-5">
        <PersonGroups personName={primary.name} groups={primary.groups} />
        {showPartner && (
          <>
            <hr className="border-t border-border my-2" />
            <PersonGroups personName={partner!.name} groups={partner!.groups} />
          </>
        )}
      </div>
    );
  }
  if (groups) return <PersonGroups groups={groups} />;
  return null;
}

