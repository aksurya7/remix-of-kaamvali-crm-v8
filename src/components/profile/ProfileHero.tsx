import { Badge } from "@/components/ui/badge";
import { MapPin, Star, IndianRupee, Calendar } from "lucide-react";
import { resolveField, shapeOf } from "@/lib/profileFieldResolver";

interface ProfileHeroProps {
  entity: any;
  viewer?: "internal" | "client";
  entityType: "maid" | "client";
}

const asString = (v: any): string => {
  if (v == null) return "";
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
};

export default function ProfileHero({ entity, viewer = "internal", entityType }: ProfileHeroProps) {
  const name = asString(resolveField(entity, "name"));
  const services = resolveField(entity, "services");
  const servicesList = shapeOf(services) === "list" ? (services as string[]) : [];
  const experience = entity.experience_years ? `${entity.experience_years} yrs experience` : null;
  const location = asString(resolveField(entity, "location"));
  const salary = entityType === "maid" ? asString(resolveField(entity, "salary")) : asString(resolveField(entity, "budget"));
  const availability = asString(resolveField(entity, "availability"));
  const initials = name ? name.charAt(0).toUpperCase() : "?";

  return (
    <div className="bg-gradient-to-r from-primary/10 to-primary/5 px-5 py-5">
      <div className="flex gap-4">
        <div className="h-20 w-20 shrink-0 rounded-xl bg-primary/20 flex items-center justify-center text-3xl font-bold text-primary overflow-hidden">
          {entity.photo_url ? (
            <img src={entity.photo_url} alt={name} className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </div>
        <div className="flex-1 min-w-0">
          {/* 1. Name */}
          <h1 className="text-xl font-bold text-foreground truncate leading-tight">{name || "Unknown"}</h1>

          {/* 2. Services */}
          {servicesList.length > 0 && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {servicesList.join(" · ")}
            </p>
          )}

          {/* 3 & 4. Experience and Location, then salary/availability for internal */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {experience && (
              <span className="inline-flex items-center gap-1">
                <Star className="h-3.5 w-3.5" /> <span className="text-foreground">{experience}</span>
              </span>
            )}
            {location && (
              <span className="inline-flex items-center gap-1 min-w-0">
                <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="text-foreground truncate">{location}</span>
              </span>
            )}
            {viewer === "internal" && salary && (
              <span className="inline-flex items-center gap-1">
                <IndianRupee className="h-3.5 w-3.5" /> <span className="text-foreground">{salary}</span>
              </span>
            )}
            {viewer === "internal" && availability && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> <span className="text-foreground">{availability}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
