import type { ChatToolImage, ChatToolUse, ChatTurn } from "@/lib/chat/types";

export type ChatToolResult = {
  id: string;
  status: "done" | "error";
  resultText?: string;
  images?: ChatToolImage[];
};

export class ChatRequestError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "ChatRequestError";
    this.code = code;
  }
}

export async function streamChat(
  messages: ChatTurn[],
  connectionIds: string[],
  signal: AbortSignal,
  handlers: {
    onDelta: (text: string) => void;
    onTool: (tool: ChatToolUse) => void;
    onToolResult: (result: ChatToolResult) => void;
  },
) {
  const response = await fetch("/api/chat/stream", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ messages, connectionIds }),
    signal,
  });

  if (!response.ok) {
    throw await errorFromResponse(response);
  }

  if (!response.body) {
    throw new ChatRequestError(
      "응답을 가져오지 못했습니다. 다시 시도해 주세요.",
      "unknown",
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      const event = parseEvent(block);
      if (!event) continue;
      if (event.event === "delta") handlers.onDelta(event.text);
      if (event.event === "tool") handlers.onTool(event.tool);
      if (event.event === "tool-result") handlers.onToolResult(event.result);
      if (event.event === "error") {
        throw new ChatRequestError(event.message, event.code);
      }
    }
  }
}

async function errorFromResponse(response: Response) {
  const body = (await response.json().catch(() => null)) as {
    code?: unknown;
    message?: unknown;
  } | null;
  const message =
    typeof body?.message === "string"
      ? body.message
      : "응답을 가져오지 못했습니다. 다시 시도해 주세요.";
  const code = typeof body?.code === "string" ? body.code : "unknown";
  return new ChatRequestError(message, code);
}

function parseEvent(block: string):
  | { event: "delta"; text: string }
  | { event: "tool"; tool: ChatToolUse }
  | { event: "tool-result"; result: ChatToolResult }
  | { event: "error"; code: string; message: string }
  | { event: "done" }
  | null {
  let event = "message";
  const data: string[] = [];

  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    if (line.startsWith("data:")) data.push(line.slice(5).trim());
  }

  if (data.length === 0) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(data.join("\n"));
  } catch {
    return null;
  }

  if (!payload || typeof payload !== "object") return null;

  if (event === "delta" && "text" in payload && typeof payload.text === "string") {
    return { event: "delta", text: payload.text };
  }

  if (event === "tool") {
    const tool = parseTool(payload);
    if (tool) return { event: "tool", tool };
  }

  if (event === "tool-result") {
    const result = parseToolResult(payload);
    if (result) return { event: "tool-result", result };
  }

  if (
    event === "error" &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    const code =
      "code" in payload && typeof payload.code === "string" ? payload.code : "unknown";
    return { event: "error", code, message: payload.message };
  }

  if (event === "done") return { event: "done" };
  return null;
}

function parseTool(payload: object): ChatToolUse | null {
  if (!("id" in payload) || typeof payload.id !== "string") return null;
  if (!("name" in payload) || typeof payload.name !== "string") return null;
  if (!("serverName" in payload) || typeof payload.serverName !== "string") return null;
  const args = "arguments" in payload && isRecord(payload.arguments) ? payload.arguments : {};
  return {
    id: payload.id,
    name: payload.name,
    serverName: payload.serverName,
    arguments: args,
    status: "running",
  };
}

function parseToolResult(payload: object): ChatToolResult | null {
  if (!("id" in payload) || typeof payload.id !== "string") return null;
  if (!("status" in payload) || (payload.status !== "done" && payload.status !== "error")) return null;
  const images = "images" in payload ? parseImages(payload.images) : undefined;
  return {
    id: payload.id,
    status: payload.status,
    resultText: "resultText" in payload && typeof payload.resultText === "string" ? payload.resultText : undefined,
    images,
  };
}

function parseImages(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const images = value.flatMap((item) => {
    if (!isRecord(item) || typeof item.mimeType !== "string" || typeof item.src !== "string") return [];
    if (!item.src.startsWith("data:image/")) return [];
    return [{ mimeType: item.mimeType, src: item.src }];
  });
  return images.length > 0 ? images : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
