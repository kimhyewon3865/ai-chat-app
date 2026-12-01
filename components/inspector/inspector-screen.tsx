"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ConfigDialog } from "@/components/inspector/config-dialog";
import { ServerForm } from "@/components/inspector/server-form";
import { ServerList } from "@/components/inspector/server-list";
import { ServerWorkspace } from "@/components/inspector/server-workspace";
import { buttonVariants } from "@/components/ui/button";
import {
  connectInspector,
  disconnectInspector,
  InspectorClientError,
  readInspectorConnection,
  touchInspectorConnections,
} from "@/lib/inspector/browser-api";
import { connectionIssue, draftToServer, emptyDraft, serializeMcpConfig, serverToDraft } from "@/lib/inspector/config";
import { readInspectorSnapshot, writeInspectorSnapshot } from "@/lib/inspector/persistence";
import type { ConnectRequest } from "@/lib/inspector/protocol";
import type { KeyValue, McpServer, ServerDraft } from "@/lib/inspector/types";

type FormState = { mode: "create" } | { mode: "edit"; server: McpServer } | null;
type ConfigMode = "import" | "export";

export function InspectorScreen() {
  const [servers, setServers] = useState<McpServer[]>([]);
  const [activeId, setActiveId] = useState("");
  const [form, setForm] = useState<FormState>(null);
  const [formKey, setFormKey] = useState("create");
  const [configMode, setConfigMode] = useState<ConfigMode | null>(null);
  const [ready, setReady] = useState(false);
  const attempts = useRef(new Map<string, number>());
  const controllers = useRef(new Map<string, AbortController>());
  const serversRef = useRef(servers);
  serversRef.current = servers;

  useEffect(() => {
    const pending = controllers.current;
    return () => {
      for (const controller of pending.values()) controller.abort();
    };
  }, []);

  useEffect(() => {
    const saved = readInspectorSnapshot();
    let cancelled = false;
    void restoreServers(saved.servers).then((restored) => {
      if (cancelled) return;
      setServers(restored);
      setActiveId(restored.some((server) => server.id === saved.activeId) ? saved.activeId : (restored[0]?.id ?? ""));
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    writeInspectorSnapshot({ activeId, servers });
  }, [ready, activeId, servers]);

  useEffect(() => {
    if (!ready) return;
    const beat = () => {
      const ids = serversRef.current.flatMap((server) => (server.connectionId ? [server.connectionId] : []));
      if (ids.length === 0) return;
      void touchInspectorConnections(ids)
        .then((alive) => {
          setServers((current) =>
            current.map((server) => {
              if (!server.connectionId || alive.includes(server.connectionId)) return server;
              return {
                ...server,
                status: "disconnected",
                connectionId: undefined,
                catalog: undefined,
                error: "연결이 없습니다. 다시 연결하세요.",
              };
            }),
          );
        })
        .catch(() => undefined);
    };
    beat();
    const timer = window.setInterval(beat, 10_000);
    return () => window.clearInterval(timer);
  }, [ready]);

  const active = servers.find((server) => server.id === activeId) ?? null;
  const editing = form?.mode === "edit" ? form.server : null;

  function openCreate() {
    setForm({ mode: "create" });
    setFormKey(`create-${crypto.randomUUID()}`);
  }

  function openEdit() {
    if (!active) return;
    setForm({ mode: "edit", server: active });
    setFormKey(`edit-${active.id}-${crypto.randomUUID()}`);
  }

  function nextAttempt(id: string) {
    const attempt = (attempts.current.get(id) ?? 0) + 1;
    attempts.current.set(id, attempt);
    return attempt;
  }

  async function connect(id: string) {
    const server = servers.find((item) => item.id === id);
    if (!server || server.status === "connecting") return;
    const message = connectionIssue(server);
    if (message) {
      patch(id, { status: "error", error: message, connectionId: undefined, catalog: undefined });
      return;
    }
    if (server.connectionId) release(server.connectionId);
    const attempt = nextAttempt(id);
    const controller = new AbortController();
    controllers.current.get(id)?.abort();
    controllers.current.set(id, controller);
    patch(id, { status: "connecting", error: undefined, connectionId: undefined, catalog: undefined });
    try {
      const opened = await connectInspector(connectRequest(server), controller.signal);
      if (attempts.current.get(id) !== attempt) {
        release(opened.connectionId);
        return;
      }
      patch(id, {
        status: "connected",
        error: undefined,
        connectionId: opened.connectionId,
        catalog: opened.catalog,
      });
    } catch (error) {
      if (attempts.current.get(id) !== attempt || controller.signal.aborted) return;
      patch(id, {
        status: "error",
        error: error instanceof InspectorClientError ? error.message : "서버에 연결하지 못했습니다.",
        connectionId: undefined,
        catalog: undefined,
      });
    } finally {
      if (controllers.current.get(id) === controller) controllers.current.delete(id);
    }
  }

  function disconnect(id: string) {
    const server = servers.find((item) => item.id === id);
    dropSession(id, server?.connectionId);
    patch(id, { status: "disconnected", error: undefined, connectionId: undefined, catalog: undefined });
  }

  function dropSession(id: string, connectionId: string | undefined) {
    nextAttempt(id);
    controllers.current.get(id)?.abort();
    controllers.current.delete(id);
    release(connectionId);
  }

  function patch(id: string, next: Partial<McpServer>) {
    setServers((current) => current.map((item) => (item.id === id ? { ...item, ...next } : item)));
  }

  function save(draft: ServerDraft) {
    if (form?.mode === "create") {
      const server = draftToServer(draft, crypto.randomUUID());
      setServers((current) => [...current, server]);
      setActiveId(server.id);
    } else if (form?.mode === "edit") {
      const id = form.server.id;
      dropSession(id, form.server.connectionId);
      setServers((current) =>
        current.map((item) => (item.id === id ? draftToServer(draft, id) : item)),
      );
    }
    setForm(null);
  }

  function remove(id: string) {
    const server = servers.find((item) => item.id === id);
    dropSession(id, server?.connectionId);
    const remaining = servers.filter((item) => item.id !== id);
    setServers(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? "");
  }

  function importServers(next: McpServer[]) {
    for (const server of servers) dropSession(server.id, server.connectionId);
    setServers(next);
    setActiveId(next[0]?.id ?? "");
    setConfigMode(null);
  }

  return (
    <section className="flex h-dvh min-h-0 flex-col bg-background">
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <h1 className="text-base font-semibold">MCP 인스펙터</h1>
          <p className="text-sm text-muted-foreground">서버의 도구, 리소스, 프롬프트를 시험합니다.</p>
        </div>
        <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <ArrowLeft />
          채팅
        </Link>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <ServerList
          pending={!ready}
          servers={servers}
          activeId={activeId}
          onSelect={setActiveId}
          onCreate={openCreate}
          onImport={() => setConfigMode("import")}
          onExport={() => setConfigMode("export")}
        />
        <ServerWorkspace
          pending={!ready}
          server={active}
          onCreate={openCreate}
          onImport={() => setConfigMode("import")}
          onEdit={openEdit}
          onDelete={() => {
            if (active) remove(active.id);
          }}
          onConnect={() => {
            if (active) connect(active.id);
          }}
          onDisconnect={() => {
            if (active) disconnect(active.id);
          }}
        />
      </div>
      <ServerForm
        key={formKey}
        open={form !== null}
        title={editing ? "서버 편집" : "서버 추가"}
        initial={editing ? serverToDraft(editing) : emptyDraft}
        takenNames={servers.filter((server) => server.id !== editing?.id).map((server) => server.name)}
        onOpenChange={(open) => {
          if (!open) setForm(null);
        }}
        onSave={save}
      />
      <ConfigDialog
        open={configMode !== null}
        mode={configMode ?? "import"}
        json={serializeMcpConfig(servers)}
        onOpenChange={(open) => {
          if (!open) setConfigMode(null);
        }}
        onModeChange={setConfigMode}
        onImport={importServers}
      />
    </section>
  );
}

async function restoreServers(servers: McpServer[]) {
  return Promise.all(
    servers.map(async (server) => {
      if (!server.connectionId) return { ...server, status: "disconnected" as const };
      try {
        const opened = await readInspectorConnection(server.connectionId);
        return { ...server, status: "connected" as const, catalog: opened.catalog, error: undefined };
      } catch {
        return {
          ...server,
          status: "disconnected" as const,
          connectionId: undefined,
          catalog: undefined,
          error: "연결이 없습니다. 다시 연결하세요.",
        };
      }
    }),
  );
}

function release(connectionId: string | undefined) {
  if (!connectionId) return;
  void disconnectInspector(connectionId).catch(() => undefined);
}

function connectRequest(server: McpServer): ConnectRequest {
  if (server.transport === "stdio") {
    return {
      name: server.name,
      transport: "stdio",
      command: server.command,
      args: server.args,
      env: rowsToRecord(server.env),
    };
  }
  return {
    name: server.name,
    transport: "streamable-http",
    url: server.url,
    headers: rowsToRecord(server.headers),
  };
}

function rowsToRecord(rows: KeyValue[]) {
  return Object.fromEntries(rows.filter((row) => row.key.trim()).map((row) => [row.key.trim(), row.value]));
}
