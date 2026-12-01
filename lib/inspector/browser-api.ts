import type { ConnectRequest, ConnectResponse, InvokeRequest } from "@/lib/inspector/protocol";
import type { Catalog } from "@/lib/inspector/types";

export class InspectorClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InspectorClientError";
  }
}

export function connectInspector(request: ConnectRequest, signal: AbortSignal) {
  return requestJson<ConnectResponse>("/api/inspector/connections", {
    method: "POST",
    body: JSON.stringify(request),
    signal,
  });
}

export function readInspectorConnection(connectionId: string) {
  return requestJson<{ catalog: Catalog }>(connectionPath(connectionId), { method: "GET" });
}

export async function touchInspectorConnections(ids: string[]) {
  const body = await requestJson<{ alive: string[] }>("/api/inspector/connections/heartbeat", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
  return body.alive;
}

export async function disconnectInspector(connectionId: string) {
  const response = await fetch(connectionPath(connectionId), { method: "DELETE" });
  if (response.ok || response.status === 404) return;
  throw await errorFrom(response);
}

export async function invokeInspectorAction(
  connectionId: string,
  request: InvokeRequest,
  signal: AbortSignal,
) {
  const body = await requestJson<{ result: unknown }>(`${connectionPath(connectionId)}/invoke`, {
    method: "POST",
    body: JSON.stringify(request),
    signal,
  });
  return body.result;
}

function connectionPath(connectionId: string) {
  return `/api/inspector/connections/${encodeURIComponent(connectionId)}`;
}

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...init.headers },
  });
  if (!response.ok) throw await errorFrom(response);
  return response.json() as Promise<T>;
}

async function errorFrom(response: Response) {
  try {
    const body = (await response.json()) as { message?: unknown };
    if (typeof body.message === "string" && body.message.trim()) {
      return new InspectorClientError(body.message);
    }
  } catch {
    // The body was not the error shape.
  }
  return new InspectorClientError("서버에 연결하지 못했습니다.");
}
