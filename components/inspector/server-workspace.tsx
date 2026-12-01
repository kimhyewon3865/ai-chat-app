"use client";

import { useState } from "react";
import { LoaderCircle, Plug, Plus, Unplug, Upload } from "lucide-react";
import { PromptPanel } from "@/components/inspector/prompt-panel";
import { ResourcePanel } from "@/components/inspector/resource-panel";
import { ToolPanel } from "@/components/inspector/tool-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { serverTarget, statusLabel, transportLabel } from "@/lib/inspector/format";
import type { Catalog, McpServer, ServerStatus } from "@/lib/inspector/types";

type CapabilityTab = "tools" | "resources" | "prompts";

type ServerWorkspaceProps = {
  pending?: boolean;
  server: McpServer | null;
  onCreate: () => void;
  onImport: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
};

export function ServerWorkspace({
  pending = false,
  server,
  onCreate,
  onImport,
  onEdit,
  onDelete,
  onConnect,
  onDisconnect,
}: ServerWorkspaceProps) {
  if (pending) {
    return (
      <div className="flex min-h-0 flex-1 items-center px-6 py-10">
        <p className="text-sm text-muted-foreground">연결을 확인하는 중입니다.</p>
      </div>
    );
  }

  if (!server) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-start justify-center gap-3 px-6 py-10">
        <h2 className="text-base font-semibold">서버가 없습니다</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          MCP 서버를 추가하거나 JSON 설정을 가져오세요. stdio와 streamable HTTP를 지원합니다.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={onCreate}>
            <Plus />
            서버 추가
          </Button>
          <Button type="button" variant="outline" onClick={onImport}>
            <Upload />
            가져오기
          </Button>
        </div>
      </div>
    );
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold">{server.name}</h2>
            <Badge variant="outline">{transportLabel(server.transport)}</Badge>
            <StatusBadge status={server.status} />
          </div>
          <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{serverTarget(server)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            편집
          </Button>
          <Button type="button" variant="destructive" size="sm" onClick={onDelete}>
            삭제
          </Button>
          {server.status === "connected" ? (
            <Button type="button" variant="outline" size="sm" onClick={onDisconnect}>
              <Unplug />
              연결 끊기
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={server.status === "connecting"}
              aria-busy={server.status === "connecting"}
              onClick={onConnect}
            >
              {server.status === "connecting" ? <LoaderCircle className="animate-spin" /> : <Plug />}
              {server.status === "connecting" ? "연결 중" : "연결"}
            </Button>
          )}
        </div>
      </header>
      {server.status === "connected" && server.connectionId && server.catalog ? (
        <ConnectedServer
          key={server.connectionId}
          catalog={server.catalog}
          connectionId={server.connectionId}
        />
      ) : (
        <ConnectionPanel server={server} />
      )}
    </section>
  );
}

function ConnectedServer({ catalog, connectionId }: { catalog: Catalog; connectionId: string }) {
  const [tab, setTab] = useState<CapabilityTab>("tools");
  const { tools, resources, prompts } = catalog;

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        if (value === "tools" || value === "resources" || value === "prompts") setTab(value);
      }}
      className="min-h-0 flex-1 gap-0"
    >
      <div className="border-b px-4 py-3">
        <TabsList>
          <TabsTrigger value="tools">도구 {tools.length}</TabsTrigger>
          <TabsTrigger value="resources">리소스 {resources.length}</TabsTrigger>
          <TabsTrigger value="prompts">프롬프트 {prompts.length}</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="tools" className="min-h-0 flex-1">
        <ToolPanel tools={tools} connectionId={connectionId} />
      </TabsContent>
      <TabsContent value="resources" className="min-h-0 flex-1">
        <ResourcePanel resources={resources} connectionId={connectionId} />
      </TabsContent>
      <TabsContent value="prompts" className="min-h-0 flex-1">
        <PromptPanel prompts={prompts} connectionId={connectionId} />
      </TabsContent>
    </Tabs>
  );
}

function ConnectionPanel({ server }: { server: McpServer }) {
  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-6">
      <p className="max-w-lg text-sm text-muted-foreground">
        연결하면 이 서버의 도구, 리소스, 프롬프트를 조회합니다.
      </p>
      {server.status === "connecting" ? (
        <p role="status" className="text-sm text-muted-foreground">
          서버에 연결하는 중입니다.
        </p>
      ) : null}
      {server.status === "error" && server.error ? (
        <p role="alert" className="text-sm text-destructive">
          {server.error}
        </p>
      ) : null}
    </div>
  );
}

function StatusBadge({ status }: { status: ServerStatus }) {
  const variant = status === "error" ? "destructive" : status === "connected" ? "default" : "secondary";
  return <Badge variant={variant}>{statusLabel(status)}</Badge>;
}
