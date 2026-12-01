import type { DraftIssue, KeyValue, McpServer, ServerDraft, Transport } from "@/lib/inspector/types";

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const HTTP_TYPES = new Set(["streamable-http", "streamable_http", "http"]);

export const emptyDraft: ServerDraft = {
  name: "",
  transport: "stdio",
  command: "",
  argsText: "",
  env: [],
  url: "",
  headers: [],
};

export const configPlaceholder = `{
  "mcpServers": {
    "filesystem": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "."]
    },
    "remote": {
      "type": "streamable-http",
      "url": "http://127.0.0.1:3001/mcp"
    }
  }
}`;

export function serverToDraft(server: McpServer): ServerDraft {
  return {
    name: server.name,
    transport: server.transport,
    command: server.command,
    argsText: server.args.join("\n"),
    env: server.env.map((row) => ({ ...row })),
    url: server.url,
    headers: server.headers.map((row) => ({ ...row })),
  };
}

export function draftToServer(draft: ServerDraft, id: string): McpServer {
  return {
    id,
    name: draft.name.trim(),
    transport: draft.transport,
    command: draft.command.trim(),
    args: splitArgs(draft.argsText),
    env: cleanRows(draft.env),
    url: draft.url.trim(),
    headers: cleanRows(draft.headers),
    status: "disconnected",
  };
}

export function validateDraft(draft: ServerDraft, takenNames: string[]): DraftIssue | null {
  const name = draft.name.trim();
  if (!name) return { field: "name", message: "서버 이름을 입력하세요." };
  if (takenNames.includes(name)) return { field: "name", message: "같은 이름의 서버가 있습니다." };

  if (draft.transport === "stdio") {
    if (!draft.command.trim()) return { field: "command", message: "명령을 입력하세요." };
  } else {
    const urlError = urlIssue(draft.url, "주소를 입력하세요.");
    if (urlError) return { field: "url", message: urlError };
  }

  const rows = draft.transport === "stdio" ? draft.env : draft.headers;
  const seen = new Set<string>();
  for (const row of rows) {
    const key = row.key.trim();
    if (!key && !row.value.trim()) continue;
    if (!key) return { field: "pairs", message: "키를 입력하세요." };
    if (seen.has(key)) return { field: "pairs", message: `같은 키를 두 번 쓸 수 없습니다: ${key}` };
    seen.add(key);
  }
  return null;
}

export function connectionIssue(server: Pick<McpServer, "transport" | "command" | "url">) {
  if (server.transport === "stdio") {
    return server.command.trim() ? null : "명령을 입력한 뒤 연결하세요.";
  }
  return urlIssue(server.url, "주소를 입력한 뒤 연결하세요.");
}

export function serializeMcpConfig(servers: McpServer[]) {
  const mcpServers: Record<string, unknown> = {};
  for (const server of servers) {
    mcpServers[server.name] = server.transport === "stdio" ? stdioEntry(server) : httpEntry(server);
  }
  return JSON.stringify({ mcpServers }, null, 2);
}

export function parseMcpConfig(raw: string): Parsed<McpServer[]> {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "JSON 형식이 올바르지 않습니다." };
  }
  if (!isRecord(data) || !isRecord(data.mcpServers)) {
    return { ok: false, error: "최상위에 mcpServers 객체가 필요합니다." };
  }

  const servers: McpServer[] = [];
  let index = 0;
  for (const [name, value] of Object.entries(data.mcpServers)) {
    const trimmed = name.trim();
    if (!trimmed) return { ok: false, error: "서버 이름이 비어 있습니다." };
    if (!isRecord(value)) return { ok: false, error: `"${trimmed}" 설정은 객체여야 합니다.` };
    const parsed = parseEntry(trimmed, value, index);
    if (!parsed.ok) return parsed;
    servers.push(parsed.value);
    index += 1;
  }
  return { ok: true, value: servers };
}

function stdioEntry(server: McpServer) {
  const entry: Record<string, unknown> = { type: "stdio", command: server.command };
  if (server.args.length > 0) entry.args = server.args;
  const env = rowsToRecord(server.env);
  if (Object.keys(env).length > 0) entry.env = env;
  return entry;
}

function httpEntry(server: McpServer) {
  const entry: Record<string, unknown> = { type: "streamable-http", url: server.url };
  const headers = rowsToRecord(server.headers);
  if (Object.keys(headers).length > 0) entry.headers = headers;
  return entry;
}

function parseEntry(name: string, value: Record<string, unknown>, index: number): Parsed<McpServer> {
  const transport = resolveTransport(name, value);
  if (!transport.ok) return transport;

  const id = `imported-${index}`;
  if (transport.value === "stdio") {
    if (typeof value.command !== "string" || !value.command.trim()) {
      return { ok: false, error: `"${name}"에 command가 필요합니다.` };
    }
    const args = parseArgs(value.args, name);
    if (!args.ok) return args;
    const env = parseStringRecord(value.env, name, "env");
    if (!env.ok) return env;
    return {
      ok: true,
      value: {
        id,
        name,
        transport: "stdio",
        command: value.command.trim(),
        args: args.value,
        env: recordToRows(env.value, `${id}-env`),
        url: "",
        headers: [],
        status: "disconnected",
      },
    };
  }

  if (typeof value.url !== "string") {
    return { ok: false, error: `"${name}"에 url이 필요합니다.` };
  }
  const urlError = urlIssue(value.url, `"${name}"에 url이 필요합니다.`);
  if (urlError) return { ok: false, error: urlError };
  const headers = parseStringRecord(value.headers, name, "headers");
  if (!headers.ok) return headers;
  return {
    ok: true,
    value: {
      id,
      name,
      transport: "streamable-http",
      command: "",
      args: [],
      env: [],
      url: value.url.trim(),
      headers: recordToRows(headers.value, `${id}-header`),
      status: "disconnected",
    },
  };
}

function resolveTransport(name: string, value: Record<string, unknown>): Parsed<Transport> {
  const type = value.type;
  if (type === "sse") {
    return { ok: false, error: `"${name}"은 SSE입니다. stdio 또는 streamable HTTP만 가져올 수 있습니다.` };
  }
  if (typeof type === "string" && type.length > 0) {
    if (type === "stdio") return { ok: true, value: "stdio" };
    if (HTTP_TYPES.has(type)) return { ok: true, value: "streamable-http" };
    return { ok: false, error: `"${name}"의 type은 stdio 또는 streamable-http만 사용할 수 있습니다.` };
  }
  const hasCommand = typeof value.command === "string";
  const hasUrl = typeof value.url === "string";
  if (hasCommand && hasUrl) {
    return { ok: false, error: `"${name}"에 command와 url을 함께 쓸 수 없습니다.` };
  }
  if (hasCommand) return { ok: true, value: "stdio" };
  if (hasUrl) return { ok: true, value: "streamable-http" };
  return { ok: false, error: `"${name}"에 command 또는 url이 필요합니다.` };
}

function parseArgs(value: unknown, name: string): Parsed<string[]> {
  if (value === undefined) return { ok: true, value: [] };
  if (typeof value === "string") return { ok: true, value: value.trim() ? [value] : [] };
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return { ok: false, error: `"${name}"의 args는 문자열 배열이어야 합니다.` };
  }
  return { ok: true, value };
}

function parseStringRecord(value: unknown, name: string, field: string): Parsed<Record<string, string>> {
  if (value === undefined) return { ok: true, value: {} };
  if (!isRecord(value)) return { ok: false, error: `"${name}"의 ${field}는 객체여야 합니다.` };
  const record: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") {
      return { ok: false, error: `"${name}"의 ${field}.${key}는 문자열이어야 합니다.` };
    }
    record[key] = entry;
  }
  return { ok: true, value: record };
}

function recordToRows(record: Record<string, string>, prefix: string): KeyValue[] {
  return Object.entries(record).map(([key, value]) => ({ id: `${prefix}-${key}`, key, value }));
}

function rowsToRecord(rows: KeyValue[]) {
  const record: Record<string, string> = {};
  for (const row of cleanRows(rows)) record[row.key] = row.value;
  return record;
}

function cleanRows(rows: KeyValue[]) {
  return rows
    .map((row) => ({ ...row, key: row.key.trim() }))
    .filter((row) => row.key.length > 0);
}

function splitArgs(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function urlIssue(url: string, emptyMessage: string) {
  const trimmed = url.trim();
  if (!trimmed) return emptyMessage;
  if (!/^https?:\/\//i.test(trimmed)) return "주소는 http 또는 https로 시작해야 합니다.";
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
