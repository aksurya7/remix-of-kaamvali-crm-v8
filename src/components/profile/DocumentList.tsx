import { FileText, Image as ImageIcon, ExternalLink } from "lucide-react";

interface DocItem { label: string; url?: string; type?: string }

export default function DocumentList({ items, canDownload = true }: { items: DocItem[]; canDownload?: boolean }) {
  if (!items?.length) return null;
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
      {items.map((d, i) => {
        const isImg = d.type === "photo" || /aadhaar|photo/i.test(d.type || "");
        const Icon = isImg ? ImageIcon : FileText;
        const content = (
          <div className="flex items-center gap-2 rounded-md border border-border p-2 hover:bg-muted/50 transition-colors">
            <Icon className="h-4 w-4 text-primary shrink-0" />
            <span className="text-xs flex-1 truncate">{d.label}</span>
            {d.url && canDownload && <ExternalLink className="h-3 w-3 text-muted-foreground" />}
          </div>
        );
        return d.url && canDownload ? (
          <a key={i} href={d.url} target="_blank" rel="noreferrer">{content}</a>
        ) : (
          <div key={i}>{content}</div>
        );
      })}
    </div>
  );
}
