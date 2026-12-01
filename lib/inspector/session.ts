import type { Client } from "@modelcontextprotocol/client";
import type { Catalog } from "@/lib/inspector/types";

const leaseMs = 30_000;

type HeldSession = {
  client: Client;
  catalog: Catalog;
  name: string;
  seenAt: number;
};

type InspectorGlobal = typeof globalThis & {
  __mcpInspectorSessions?: Map<string, HeldSession>;
  __mcpInspectorSweep?: ReturnType<typeof setInterval>;
};

function sessions() {
  const store = globalThis as InspectorGlobal;
  store.__mcpInspectorSessions ??= new Map();
  return store.__mcpInspectorSessions;
}

export function saveSession(id: string, client: Client, catalog: Catalog, name: string) {
  sessions().set(id, { client, catalog, name, seenAt: Date.now() });
  ensureSweep();
}

export function readSession(id: string) {
  const held = sessions().get(id);
  if (!held) return undefined;
  held.seenAt = Date.now();
  return held.client;
}

export function readSessionRecord(id: string) {
  const held = sessions().get(id);
  if (!held) return undefined;
  held.seenAt = Date.now();
  return { client: held.client, catalog: held.catalog, name: held.name || "MCP" };
}

export function readCatalog(id: string) {
  const client = readSession(id);
  if (!client) return undefined;
  return sessions().get(id)?.catalog;
}

export function touchSessions(ids: string[]) {
  return ids.filter((id) => readSession(id) !== undefined);
}

export async function closeSession(id: string) {
  const held = sessions().get(id);
  if (!held) return false;
  sessions().delete(id);
  await held.client.close().catch(() => undefined);
  return true;
}

function ensureSweep() {
  const store = globalThis as InspectorGlobal;
  if (store.__mcpInspectorSweep) return;
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [id, held] of sessions()) {
      if (now - held.seenAt > leaseMs) void closeSession(id);
    }
  }, 5_000);
  timer.unref?.();
  store.__mcpInspectorSweep = timer;
}
