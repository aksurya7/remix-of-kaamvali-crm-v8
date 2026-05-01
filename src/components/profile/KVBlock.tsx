interface KV { label: string; value: string }

export default function KVBlock({ items, columns = 3 }: { items: KV[]; columns?: 1 | 2 | 3 }) {
  if (!items?.length) return null;
  const grid = columns === 1 ? "grid-cols-1" : columns === 2 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3";
  return (
    <dl className={`grid ${grid} gap-x-6 gap-y-2.5`}>
      {items.map((kv, i) => (
        <div key={i} className="min-w-0">
          <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{kv.label}</dt>
          <dd className="text-sm text-foreground break-words">{kv.value}</dd>
        </div>
      ))}
    </dl>
  );
}
