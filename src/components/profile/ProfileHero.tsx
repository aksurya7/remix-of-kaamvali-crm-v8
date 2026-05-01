import { Badge } from "@/components/ui/badge";
import { MapPin, Clock, IndianRupee, Star, Calendar } from "lucide-react";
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
  const location = asString(resolveField(entity, "location"));
  const experience = entity.experience_years ? `${entity.experience_years} yrs experience` : null;
  const salary = entityType === "maid" ? asString(resolveField(entity, "salary")) : asString(resolveField(entity, "budget"));
  const availability = asString(resolveField(entity, "availability"));
  const workerType = entityType === "maid" ? asString(resolveField(entity, "worker_type")) : null;
  const initials = name ? name.charAt(0).toUpperCase() : "?";

  return (
    <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-5 rounded-lg">
      <div className="flex gap-4">
        <div className="h-20 w-20 shrink-0 rounded-xl bg-primary/20 flex items-center justify-center text-3xl font-bold text-primary overflow-hidden">
          {entity.photo_url ? (
            <img src={entity.photo_url} alt={name} className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-foreground truncate">{name || "Unknown"}</h1>
            {workerType && <Badge variant="outline" className="text-[10px] capitalize">{workerType}</Badge>}
          </div>
          {servicesList.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {servicesList.map((s) => (
                <Badge key={s} className="text-[11px]">{s}</Badge>
              ))}
            </div>
          )}
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1 text-xs">
            {location && <Row icon={<MapPin className="h-3.5 w-3.5" />} label="Location" value={location} />}
            {experience && <Row icon={<Star className="h-3.5 w-3.5" />} label="Experience" value={experience} />}
            {viewer === "internal" && salary && (
              <Row icon={<IndianRupee className="h-3.5 w-3.5" />} label={entityType === "maid" ? "Salary" : "Budget"} value={salary} />
            )}
            {viewer === "internal" && availability && (
              <Row icon={<Calendar className="h-3.5 w-3.5" />} label="Availability" value={availability} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 text-muted-foreground min-w-0">
      {icon}
      <span>{label}:</span>
      <span className="font-medium text-foreground truncate">{value}</span>
    </div>
  );
}
