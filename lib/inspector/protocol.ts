import type { Catalog } from "@/lib/inspector/types";

export type ConnectRequest =
  | {
      name: string;
      transport: "stdio";
      command: string;
      args: string[];
      env: Record<string, string>;
    }
  | {
      name: string;
      transport: "streamable-http";
      url: string;
      headers: Record<string, string>;
    };

export type InvokeRequest =
  | { kind: "tool"; name: string; arguments: Record<string, unknown> }
  | { kind: "resource"; uri: string }
  | { kind: "prompt"; name: string; arguments: Record<string, string> };

export type ConnectResponse = {
  connectionId: string;
  catalog: Catalog;
};

export function parseConnectionIds(value: unknown) {
  if (!isRecord(value) || !Array.isArray(value.ids)) return null;
  if (value.ids.length > 50 || value.ids.some((id) => typeof id !== "string" || !id.trim())) return null;
  return value.ids as string[];
}

export function parseConnectRequest(value: unknown): { ok: true; value: ConnectRequest } | { ok: false; message: string } {
  if (!isRecord(value)) return { ok: false, message: "요청을 확인해 주세요." };
  if (value.transport === "stdio") {
    if (typeof value.command !== "string" || !value.command.trim()) {
      return { ok: false, message: "명령을 입력한 뒤 연결하세요." };
    }
    const args = parseStringList(value.args);
    const env = parseStringRecord(value.env);
    if (!args || !env) return { ok: false, message: "요청을 확인해 주세요." };
    return {
      ok: true,
      value: { name: readName(value), transport: "stdio", command: value.command.trim(), args, env },
    };
  }
  if (value.transport === "streamable-http") {
    if (typeof value.url !== "string" || !/^https?:\/\//i.test(value.url.trim())) {
      return { ok: false, message: "주소는 http 또는 https로 시작해야 합니다." };
    }
    const headers = parseStringRecord(value.headers);
    if (!headers) return { ok: false, message: "요청을 확인해 주세요." };
    return {
      ok: true,
      value: { name: readName(value), transport: "streamable-http", url: value.url.trim(), headers },
    };
  }
  return { ok: false, message: "요청을 확인해 주세요." };
}

export function parseInvokeRequest(value: unknown): { ok: true; value: InvokeRequest } | { ok: false; message: string } {
  if (!isRecord(value)) return { ok: false, message: "요청을 확인해 주세요." };
  if (value.kind === "tool") {
    if (typeof value.name !== "string" || !value.name.trim()) return { ok: false, message: "요청을 확인해 주세요." };
    const args = parseUnknownRecord(value.arguments);
    if (!args) return { ok: false, message: "요청을 확인해 주세요." };
    return { ok: true, value: { kind: "tool", name: value.name, arguments: args } };
  }
  if (value.kind === "resource") {
    if (typeof value.uri !== "string" || !value.uri.trim()) return { ok: false, message: "요청을 확인해 주세요." };
    return { ok: true, value: { kind: "resource", uri: value.uri } };
  }
  if (value.kind === "prompt") {
    if (typeof value.name !== "string" || !value.name.trim()) return { ok: false, message: "요청을 확인해 주세요." };
    const args = parseStringRecord(value.arguments);
    if (!args) return { ok: false, message: "요청을 확인해 주세요." };
    return { ok: true, value: { kind: "prompt", name: value.name, arguments: args } };
  }
  return { ok: false, message: "요청을 확인해 주세요." };
}

function readName(value: Record<string, unknown>) {
  if (typeof value.name !== "string") return "MCP";
  const name = value.name.trim();
  return name.slice(0, 80) || "MCP";
}

function parseStringList(value: unknown) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) return null;
  return value;
}

function parseStringRecord(value: unknown) {
  if (value === undefined) return {};
  if (!isRecord(value)) return null;
  const record: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") return null;
    if (key.trim()) record[key] = entry;
  }
  return record;
}

function parseUnknownRecord(value: unknown) {
  if (value === undefined) return {};
  if (!isRecord(value)) return null;
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
