interface KV { label: string; value: string }

export default function KVBlock({ items, columns = 2 }: { items: KV[]; columns?: 1 | 2 | 3 }) {
  if (!items?.length) return null;
  const grid = columns === 1 ? "grid-cols-1" : columns === 3 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid ${grid} gap-x-4 gap-y-2`}>
      {items.map((kv, i) => (
        <div key={i} className="min-w-0">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{kv.label}</div>
          <div className="text-xs font-medium text-foreground break-words">{kv.value}</div>
        </div>
      ))}
    </div>
  );
}
