import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SessionItem = {
  id: string;
  title: string;
};

type SessionListProps = {
  sessions: SessionItem[];
  activeId: string;
  disabled: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
};

export function SessionList({
  sessions,
  activeId,
  disabled,
  onSelect,
  onCreate,
  onDelete,
}: SessionListProps) {
  return (
    <aside className="flex h-full w-40 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground sm:w-60">
      <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-3 py-3">
        <h2 className="text-sm font-semibold">대화</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCreate}
          disabled={disabled}
        >
          <Plus />
          새 대화
        </Button>
      </div>
      <nav aria-label="대화 이력" className="min-h-0 flex-1 overflow-y-auto p-2">
        <ul className="flex flex-col gap-1">
          {sessions.map((session) => {
            const selected = session.id === activeId;
            return (
              <li key={session.id}>
                <div
                  className={cn(
                    "flex items-center gap-1 rounded-lg pr-1",
                    selected && "bg-sidebar-accent text-sidebar-accent-foreground",
                  )}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate px-2 py-2 text-left text-sm"
                    aria-current={selected ? "true" : undefined}
                    onClick={() => onSelect(session.id)}
                  >
                    {session.title}
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`${session.title} 삭제`}
                    disabled={disabled}
                    onClick={() => onDelete(session.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </nav>
      <p className="border-t border-sidebar-border px-3 py-2 text-xs text-muted-foreground">
        대화는 연결된 Supabase 프로젝트에 저장됩니다. 민감한 정보는 입력하지 마세요.
      </p>
    </aside>
  );
}
