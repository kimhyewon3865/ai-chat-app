import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type CatalogItem = {
  id: string;
  title: string;
  detail?: string;
};

type CatalogListProps = {
  label: string;
  items: CatalogItem[];
  selectedId: string;
  empty: string;
  onSelect: (id: string) => void;
};

export function CatalogList({ label, items, selectedId, empty, onSelect }: CatalogListProps) {
  if (items.length === 0) {
    return <p className="p-4 text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <ul aria-label={label} className="flex max-h-52 flex-col gap-1 overflow-y-auto p-2 lg:max-h-none">
      {items.map((item) => {
        const selected = item.id === selectedId;
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-current={selected ? "true" : undefined}
              onClick={() => onSelect(item.id)}
              className={cn(
                "flex w-full min-w-0 flex-col gap-0.5 rounded-lg px-2 py-2 text-left",
                selected ? "bg-accent text-accent-foreground" : "hover:bg-muted",
              )}
            >
              <span className="truncate font-mono text-xs">{item.title}</span>
              {item.detail ? (
                <span className="truncate text-xs text-muted-foreground">{item.detail}</span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function TesterLayout({ list, children }: { list: ReactNode; children: ReactNode }) {
  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-1">
      <div className="min-h-0 min-w-0 border-b lg:border-r lg:border-b-0">{list}</div>
      <div className="min-h-0 min-w-0 overflow-y-auto">{children}</div>
    </div>
  );
}

export function EmptyCatalog({ message }: { message: string }) {
  return <p className="p-4 text-sm text-muted-foreground">{message}</p>;
}
