import { Download, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { serverTarget, statusLabel, transportLabel } from "@/lib/inspector/format";
import type { McpServer } from "@/lib/inspector/types";
import { cn } from "@/lib/utils";

type ServerListProps = {
  pending?: boolean;
  servers: McpServer[];
  activeId: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onImport: () => void;
  onExport: () => void;
};

export function ServerList({
  pending = false,
  servers,
  activeId,
  onSelect,
  onCreate,
  onImport,
  onExport,
}: ServerListProps) {
  return (
    <aside className="flex max-h-72 w-full shrink-0 flex-col border-b border-sidebar-border bg-sidebar text-sidebar-foreground lg:h-full lg:max-h-none lg:w-72 lg:border-r lg:border-b-0">
      <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-3 py-3">
        <h2 className="text-sm font-semibold">서버</h2>
        <Button type="button" variant="outline" size="sm" onClick={onCreate}>
          <Plus />
          추가
        </Button>
      </div>
      <div className="flex gap-1 px-2 py-2">
        <Button type="button" variant="ghost" size="sm" className="flex-1" onClick={onImport}>
          <Upload />
          가져오기
        </Button>
        <Button type="button" variant="ghost" size="sm" className="flex-1" onClick={onExport}>
          <Download />
          내보내기
        </Button>
      </div>
      <nav aria-label="MCP 서버" className="min-h-0 flex-1 overflow-y-auto p-2">
        {pending ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">연결을 확인하는 중입니다.</p>
        ) : servers.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">추가된 서버가 없습니다.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {servers.map((server) => {
              const selected = server.id === activeId;
              return (
                <li key={server.id}>
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    onClick={() => onSelect(server.id)}
                    className={cn(
                      "flex w-full min-w-0 flex-col gap-0.5 rounded-lg px-2 py-2 text-left",
                      selected ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <StatusDot status={server.status} />
                      <span className="truncate text-sm">{server.name}</span>
                    </span>
                    <span className="truncate pl-4 text-xs text-muted-foreground">
                      {transportLabel(server.transport)} · {statusLabel(server.status)}
                    </span>
                    <span className="truncate pl-4 font-mono text-[11px] text-muted-foreground">
                      {serverTarget(server)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
      <p className="border-t border-sidebar-border px-3 py-2 text-xs text-muted-foreground">
        연결은 이 탭을 새로고침해도 유지됩니다. 탭을 닫으면 잠시 후 끊깁니다. 환경 변수와 헤더는
        브라우저에 저장하지 않습니다.
      </p>
    </aside>
  );
}

function StatusDot({ status }: { status: McpServer["status"] }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2 shrink-0 rounded-full bg-muted-foreground/50",
        status === "connected" && "bg-foreground",
        status === "connecting" && "animate-pulse bg-foreground",
        status === "error" && "bg-destructive",
      )}
    />
  );
}
