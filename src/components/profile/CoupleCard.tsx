import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User } from "lucide-react";

interface MiniProfile {
  name: string;
  age?: number | string | null;
  role?: string | null;
}

export default function CoupleCard({ a, b }: { a: MiniProfile; b: MiniProfile }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {[a, b].map((p, i) => (
        <Card key={i} className="p-3 flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-primary/15 flex items-center justify-center text-primary">
            <User className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{p.name || (i === 0 ? "Worker A" : "Worker B")}</div>
            <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
              {p.age && <span>{p.age} yrs</span>}
              {p.role && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{p.role}</Badge>}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
