import { Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ChatToolUse } from "@/lib/chat/types";

export function ToolCard({ tool }: { tool: ChatToolUse }) {
  const entries = Object.entries(tool.arguments);

  return (
    <article className="flex flex-col gap-2 rounded-lg border bg-background px-3 py-2">
      <header className="flex flex-wrap items-center gap-2">
        <Wrench className="size-4 text-muted-foreground" aria-hidden />
        <h3 className="font-mono text-sm font-semibold">{tool.name}</h3>
        <Badge variant="secondary">{tool.serverName}</Badge>
        <span className="text-xs text-muted-foreground">{statusLabel(tool.status)}</span>
      </header>
      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">매개변수 없음</p>
      ) : (
        <dl className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
          {entries.map(([key, value]) => (
            <div key={key} className="contents">
              <dt className="truncate font-mono text-muted-foreground">{key}</dt>
              <dd className="min-w-0 break-all font-mono">{formatValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {tool.status === "running" ? <p className="text-xs text-muted-foreground">도구를 실행하는 중입니다.</p> : null}
      {tool.resultText ? (
        <pre className="max-h-40 overflow-auto rounded-md bg-muted p-2 font-mono text-[11px] leading-relaxed">
          {tool.resultText}
        </pre>
      ) : null}
      {tool.images?.map((image, index) => (
        <figure key={`${tool.id}-${index}`} className="flex flex-col gap-1">
          {/* Tool images arrive as data URLs, which next/image does not optimize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.src}
            alt={`${tool.name} 결과 이미지 ${index + 1}`}
            className="max-h-80 max-w-full rounded-md border bg-muted object-contain"
          />
          <figcaption className="font-mono text-[11px] text-muted-foreground">{image.mimeType}</figcaption>
        </figure>
      ))}
    </article>
  );
}

function statusLabel(status: ChatToolUse["status"]) {
  if (status === "running") return "실행 중";
  if (status === "error") return "실패";
  return "완료";
}

function formatValue(value: unknown) {
  if (typeof value === "string") return value.length > 300 ? `${value.slice(0, 300)}…` : value;
  const text = JSON.stringify(value);
  return text.length > 300 ? `${text.slice(0, 300)}…` : text;
}
