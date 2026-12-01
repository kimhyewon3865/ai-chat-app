import { maxImageSrcLength } from "@/lib/inspector/media";
import type { ChatMessage, ChatSession, ChatStore, ChatToolUse } from "@/lib/chat/types";

const maxMessages = 40;
const maxSessions = 30;

export function normalizeStore(value: unknown): ChatStore {
  if (!value || typeof value !== "object" || !("sessions" in value)) {
    const session = emptySession();
    return { activeId: session.id, sessions: [session] };
  }

  const sessions = Array.isArray(value.sessions)
    ? value.sessions.flatMap(normalizeSession).slice(0, maxSessions)
    : [];
  if (sessions.length === 0) {
    const session = emptySession();
    return { activeId: session.id, sessions: [session] };
  }

  const requested = "activeId" in value && typeof value.activeId === "string" ? value.activeId : "";
  const activeId = sessions.some((session) => session.id === requested) ? requested : sessions[0].id;
  return { activeId, sessions };
}

export function settleStore(store: ChatStore): ChatStore {
  return {
    ...store,
    sessions: store.sessions.map((session) => ({
      ...session,
      messages: session.messages.map(settleMessage),
    })),
  };
}

export function normalizeMessages(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap(normalizeMessage).slice(-maxMessages);
}

export function emptySession(): ChatSession {
  return {
    id: crypto.randomUUID(),
    title: "새 대화",
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

export function titleFrom(messages: ChatMessage[]) {
  const first = messages.find((message) => message.role === "user" && message.content.trim());
  if (!first) return "새 대화";
  const line = first.content.trim().split("\n")[0].replace(/\s+/g, " ");
  return line.length > 28 ? `${line.slice(0, 28)}…` : line;
}

export function serializeStore(store: ChatStore) {
  return JSON.stringify({
    activeId: store.activeId,
    sessions: store.sessions.map((session) => ({
      id: session.id,
      title: session.title,
      updatedAt: session.updatedAt,
      messages: session.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        status: message.status,
        error: message.error,
        tools: message.tools,
      })),
    })),
  });
}

function normalizeSession(value: unknown): ChatSession[] {
  if (!value || typeof value !== "object") return [];
  const session = value as Partial<ChatSession>;
  const messages = keptMessages(normalizeMessages(session.messages));
  return [
    {
      id: typeof session.id === "string" ? session.id : crypto.randomUUID(),
      title: titleFrom(messages),
      updatedAt: typeof session.updatedAt === "string" ? session.updatedAt : new Date().toISOString(),
      messages,
    },
  ];
}

function keptMessages(messages: ChatMessage[]) {
  return messages.filter(
    (message) =>
      message.content.trim() ||
      message.status === "error" ||
      message.status === "streaming" ||
      Boolean(message.tools?.length),
  );
}

function settleMessage(message: ChatMessage): ChatMessage {
  const tools = message.tools?.map((tool) =>
    tool.status === "running"
      ? {
          ...tool,
          status: "error" as const,
          resultText: tool.resultText ?? "도구 실행이 끝나기 전에 중단되었습니다.",
        }
      : tool,
  );
  if (message.status !== "streaming") return { ...message, tools };
  return { ...message, tools, status: "complete" };
}

function normalizeMessage(value: unknown): ChatMessage[] {
  if (!value || typeof value !== "object") return [];

  const message = value as Partial<ChatMessage>;
  if ((message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string") {
    return [];
  }

  const status = message.status === "error" || message.status === "streaming" ? message.status : "complete";
  const tools = normalizeTools(message.tools);
  if (!message.content.trim() && status !== "error" && status !== "streaming" && tools.length === 0) return [];

  return [
    {
      id: typeof message.id === "string" ? message.id : crypto.randomUUID(),
      role: message.role,
      content: message.content,
      status,
      error: typeof message.error === "string" ? message.error : undefined,
      tools: tools.length > 0 ? tools : undefined,
    },
  ];
}

function normalizeTools(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const tool = item as Partial<ChatToolUse>;
    if (typeof tool.id !== "string" || typeof tool.name !== "string") return [];
    if (tool.status !== "running" && tool.status !== "done" && tool.status !== "error") return [];
    const images = Array.isArray(tool.images)
      ? tool.images.flatMap((image) => {
          if (!image || typeof image.mimeType !== "string" || typeof image.src !== "string") return [];
          if (!image.src.startsWith("data:image/") || image.src.length > maxImageSrcLength) return [];
          return [{ mimeType: image.mimeType, src: image.src }];
        })
      : undefined;
    return [
      {
        id: tool.id,
        name: tool.name,
        serverName: typeof tool.serverName === "string" ? tool.serverName : "MCP",
        arguments: isRecord(tool.arguments) ? tool.arguments : {},
        status: tool.status,
        resultText: typeof tool.resultText === "string" ? tool.resultText : undefined,
        images: images && images.length > 0 ? images.slice(0, 2) : undefined,
      },
    ];
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
