import { User, Users, Briefcase, Heart, MapPin, Calendar, Phone, IndianRupee, Clock, Home, Languages, Star, FileText } from "lucide-react";

interface KV { label: string; value: string }

const ICONS: Record<string, any> = {
  age: User,
  gender: Users,
  work: Briefcase,
  "work type": Briefcase,
  religion: Heart,
  community: Heart,
  location: MapPin,
  address: MapPin,
  availability: Calendar,
  phone: Phone,
  contact: Phone,
  salary: IndianRupee,
  budget: IndianRupee,
  experience: Star,
  language: Languages,
  languages: Languages,
  timing: Clock,
  hours: Clock,
};

function pickIcon(label: string) {
  const key = label.toLowerCase().trim();
  return ICONS[key] || FileText;
}

export default function ClientKVBlock({ items }: { items: KV[] }) {
  if (!items?.length) return null;
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-5">
      {items.map((kv, i) => {
        const Icon = pickIcon(kv.label);
        return (
          <div key={i} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-neutral-500">
              <Icon className="h-3.5 w-3.5 text-neutral-400" />
              {kv.label}
            </dt>
            <dd className="mt-1 text-base font-semibold text-neutral-900 break-words">
              {kv.value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
