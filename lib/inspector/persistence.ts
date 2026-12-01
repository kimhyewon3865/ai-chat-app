import type { McpServer, Transport } from "@/lib/inspector/types";

const storageKey = "inspector-servers";

export type InspectorSnapshot = {
  activeId: string;
  servers: McpServer[];
};

export function readInspectorSnapshot(): InspectorSnapshot {
  if (typeof window === "undefined") return { activeId: "", servers: [] };
  try {
    const parsed = JSON.parse(sessionStorage.getItem(storageKey) ?? "") as unknown;
    if (!isRecord(parsed) || !Array.isArray(parsed.servers)) return { activeId: "", servers: [] };
    const servers = parsed.servers.flatMap((item) => {
      const server = parseServer(item);
      return server ? [server] : [];
    });
    const activeId = typeof parsed.activeId === "string" ? parsed.activeId : "";
    return { activeId, servers };
  } catch {
    return { activeId: "", servers: [] };
  }
}

export function writeInspectorSnapshot(snapshot: InspectorSnapshot) {
  const body = {
    activeId: snapshot.activeId,
    servers: snapshot.servers.map((server) => ({
      id: server.id,
      name: server.name,
      transport: server.transport,
      command: server.command,
      args: server.args,
      url: server.url,
      connectionId: server.connectionId,
    })),
  };
  sessionStorage.setItem(storageKey, JSON.stringify(body));
}

function parseServer(value: unknown): McpServer | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  if (!isTransport(value.transport)) return null;
  return {
    id: value.id,
    name: value.name,
    transport: value.transport,
    command: typeof value.command === "string" ? value.command : "",
    args: stringList(value.args),
    env: [],
    url: typeof value.url === "string" ? value.url : "",
    headers: [],
    status: typeof value.connectionId === "string" ? "connecting" : "disconnected",
    connectionId: typeof value.connectionId === "string" ? value.connectionId : undefined,
  };
}

function isTransport(value: unknown): value is Transport {
  return value === "stdio" || value === "streamable-http";
}

function stringList(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
