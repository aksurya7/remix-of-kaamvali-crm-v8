import { MapPin, Clock } from "lucide-react";
import { resolveField, shapeOf } from "@/lib/profileFieldResolver";

interface Props {
  entity: any;
  entityType: "maid" | "client";
  brandColor?: string;
}

const asString = (v: any): string => {
  if (v == null) return "";
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
};

export default function ClientHero({ entity, entityType, brandColor }: Props) {
  const name = asString(resolveField(entity, "name"));
  const services = resolveField(entity, "services");
  const servicesList = shapeOf(services) === "list" ? (services as string[]) : [];
  const location = asString(resolveField(entity, "location"));
  const availability = asString(resolveField(entity, "availability"));
  const displayId = entity.maid_id || entity.client_id || (entity.id ? String(entity.id).slice(0, 8) : "");
  const initials = name ? name.charAt(0).toUpperCase() : "?";

  const pillStyle = brandColor
    ? { backgroundColor: brandColor, color: "#fff" }
    : undefined;

  return (
    <div className="px-4 py-4 sm:px-5 sm:py-5">
      <div className="flex gap-4">
        {/* Avatar */}
        <div className="h-24 w-24 shrink-0 rounded-xl bg-neutral-200 overflow-hidden flex items-center justify-center text-3xl font-bold text-neutral-500">
          {entity.photo_url ? (
            <img src={entity.photo_url} alt={name} className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </div>

        {/* Right side */}
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold text-neutral-900 leading-tight truncate">
            {name || "Unknown"}
          </h1>
          {displayId && (
            <p className="mt-1 text-xs font-mono tracking-wide text-neutral-500">
              {displayId}
            </p>
          )}

          {servicesList.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {servicesList.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-white"
                  style={pillStyle ?? { backgroundColor: "#1e2a4a" }}
                >
                  {s}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {(location || availability) && (
        <>
          <div className="my-4 border-t border-neutral-200" />
          <div className="flex items-center justify-between gap-3 text-sm text-neutral-600">
            {location && (
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <MapPin className="h-4 w-4 shrink-0 text-neutral-400" />
                <span className="truncate">{location}</span>
              </span>
            )}
            {availability && (
              <span className="inline-flex items-center gap-1.5 shrink-0">
                <Clock className="h-4 w-4 text-neutral-400" />
                <span>{availability}</span>
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
