import { User } from "lucide-react";

interface MiniProfile {
  name: string;
  age?: number | string | null;
  role?: string | null;
}

export default function CoupleCard({ a, b }: { a: MiniProfile; b: MiniProfile }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {[a, b].map((p, i) => (
        <div key={i} className="flex items-center gap-3 rounded-md bg-muted/30 p-2.5">
          <div className="h-9 w-9 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0">
            <User className="h-4 w-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-medium truncate">{p.name || (i === 0 ? "Worker A" : "Worker B")}</div>
            <div className="text-[11px] text-muted-foreground truncate">
              {[p.age ? `${p.age} yrs` : null, p.role].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
