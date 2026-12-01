import { maxImageSrcLength } from "@/lib/inspector/media";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage, ChatSession, ChatStore, ChatToolImage, ChatToolUse } from "@/lib/chat/types";

const sessionSelect = `
  id, title, updated_at,
  chat_messages (
    id, role, content, status, error, position,
    chat_tool_uses (
      id, name, server_name, arguments, status, result_text, position,
      chat_tool_images (mime_type, src, position)
    )
  )
`;

export async function fetchStore(client: SupabaseClient, userId: string): Promise<ChatStore> {
  const [settings, sessions] = await Promise.all([
    client.from("chat_settings").select("active_session_id").eq("user_id", userId).maybeSingle(),
    client.from("chat_sessions").select(sessionSelect).order("updated_at", { ascending: false }).limit(30),
  ]);
  if (settings.error) throw settings.error;
  if (sessions.error) throw sessions.error;

  const mapped = (sessions.data ?? []).map(mapSession);
  const requested = settings.data?.active_session_id;
  const activeId =
    typeof requested === "string" && mapped.some((session) => session.id === requested)
      ? requested
      : (mapped[0]?.id ?? "");
  return { activeId, sessions: mapped };
}

export async function persistStore(client: SupabaseClient, userId: string, previous: ChatStore, next: ChatStore) {
  const nextIds = new Set(next.sessions.map((session) => session.id));
  const removed = previous.sessions.filter((session) => !nextIds.has(session.id)).map((session) => session.id);
  if (removed.length > 0) {
    const { error } = await client.from("chat_sessions").delete().in("id", removed);
    if (error) throw error;
  }

  for (const session of next.sessions) {
    const before = previous.sessions.find((item) => item.id === session.id);
    if (before && sameSession(before, session)) continue;
    await replaceSession(client, userId, session);
  }

  if (previous.activeId !== next.activeId) {
    const { error } = await client.from("chat_settings").upsert({
      user_id: userId,
      active_session_id: next.activeId || null,
    });
    if (error) throw error;
  }
}

async function replaceSession(client: SupabaseClient, userId: string, session: ChatSession) {
  const { error: sessionError } = await client.from("chat_sessions").upsert({
    id: session.id,
    user_id: userId,
    title: session.title,
    updated_at: session.updatedAt,
  });
  if (sessionError) throw sessionError;

  const { error: deleteError } = await client.from("chat_messages").delete().eq("session_id", session.id);
  if (deleteError) throw deleteError;
  if (session.messages.length === 0) return;

  const { error: messageError } = await client.from("chat_messages").insert(
    session.messages.map((message, position) => ({
      id: message.id,
      session_id: session.id,
      role: message.role,
      content: message.content,
      status: message.status,
      error: message.error ?? null,
      position,
    })),
  );
  if (messageError) throw messageError;

  const tools = session.messages.flatMap((message) =>
    (message.tools ?? []).map((tool, position) => ({
      id: tool.id,
      message_id: message.id,
      name: tool.name,
      server_name: tool.serverName,
      arguments: tool.arguments,
      status: tool.status,
      result_text: tool.resultText ?? null,
      position,
    })),
  );
  if (tools.length > 0) {
    const { error } = await client.from("chat_tool_uses").insert(tools);
    if (error) throw error;
  }

  const images = session.messages.flatMap((message) =>
    (message.tools ?? []).flatMap((tool) =>
      (tool.images ?? []).map((image, position) => ({
        tool_use_id: tool.id,
        mime_type: image.mimeType,
        src: image.src,
        position,
      })),
    ),
  );
  if (images.length > 0) {
    const { error } = await client.from("chat_tool_images").insert(images);
    if (error) throw error;
  }
}

function mapSession(row: {
  id: string;
  title: string;
  updated_at: string;
  chat_messages: MessageRow[] | null;
}): ChatSession {
  const messages = [...(row.chat_messages ?? [])]
    .sort((a, b) => a.position - b.position)
    .flatMap(mapMessage);
  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updated_at,
    messages,
  };
}

function mapMessage(row: MessageRow): ChatMessage[] {
  if (row.role !== "user" && row.role !== "assistant") return [];
  if (row.status !== "complete" && row.status !== "streaming" && row.status !== "error") return [];
  const tools = [...(row.chat_tool_uses ?? [])].sort((a, b) => a.position - b.position).flatMap(mapTool);
  return [
    {
      id: row.id,
      role: row.role,
      content: row.content,
      status: row.status,
      error: row.error ?? undefined,
      tools: tools.length > 0 ? tools : undefined,
    },
  ];
}

function mapTool(row: ToolRow): ChatToolUse[] {
  if (row.status !== "running" && row.status !== "done" && row.status !== "error") return [];
  const images = [...(row.chat_tool_images ?? [])]
    .sort((a, b) => a.position - b.position)
    .flatMap(mapImage);
  return [
    {
      id: row.id,
      name: row.name,
      serverName: row.server_name,
      arguments: isRecord(row.arguments) ? row.arguments : {},
      status: row.status,
      resultText: row.result_text ?? undefined,
      images: images.length > 0 ? images : undefined,
    },
  ];
}

function mapImage(row: ImageRow): ChatToolImage[] {
  if (!row.src.startsWith("data:image/") || row.src.length > maxImageSrcLength) return [];
  return [{ mimeType: row.mime_type, src: row.src }];
}

function sameSession(left: ChatSession, right: ChatSession) {
  return left.title === right.title && left.updatedAt === right.updatedAt && JSON.stringify(left.messages) === JSON.stringify(right.messages);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type MessageRow = {
  id: string;
  role: string;
  content: string;
  status: string;
  error: string | null;
  position: number;
  chat_tool_uses: ToolRow[] | null;
};

type ToolRow = {
  id: string;
  name: string;
  server_name: string;
  arguments: unknown;
  status: string;
  result_text: string | null;
  position: number;
  chat_tool_images: ImageRow[] | null;
};

type ImageRow = {
  mime_type: string;
  src: string;
  position: number;
};
