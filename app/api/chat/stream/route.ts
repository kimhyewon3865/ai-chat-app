import { runChatTurn } from "@/lib/chat/agent";
import { chatError, isAbortError, mapUpstreamError } from "@/lib/chat/errors";
import type { ChatTurn } from "@/lib/chat/types";
import { getGeminiConfig } from "@/lib/gemini";
import { readRequestUser } from "@/lib/supabase/server";

const maxMessages = 40;
const maxChars = 8_000;

export const maxDuration = 120;

export async function POST(request: Request) {
  const user = await readRequestUser();
  if (!user) {
    return Response.json(chatError("forbidden", "로그인한 뒤에 대화를 보낼 수 있습니다."), { status: 401 });
  }

  const config = getGeminiConfig();
  if (!config) {
    return Response.json(
      chatError("unauthorized", "서버의 Gemini 설정이 없습니다."),
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(chatError("invalid"), { status: 400 });
  }

  const turns = parseTurns(body);
  if (!turns) {
    return Response.json(chatError("invalid"), { status: 400 });
  }
  const connectionIds = parseConnectionIds(body);

  const abort = new AbortController();
  const abortRequest = () => abort.abort();
  request.signal.addEventListener("abort", abortRequest);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (abort.signal.aborted) return;
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      try {
        await runChatTurn({
          ai: config.ai,
          model: config.model,
          turns,
          connectionIds,
          signal: abort.signal,
          send,
        });

        if (!abort.signal.aborted) send("done", {});
      } catch (error) {
        if (!abort.signal.aborted && !isAbortError(error)) {
          send("error", mapUpstreamError(error));
        }
      } finally {
        request.signal.removeEventListener("abort", abortRequest);
        try {
          controller.close();
        } catch {
          // The client already closed the stream.
        }
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

function parseConnectionIds(body: unknown) {
  if (!body || typeof body !== "object" || !("connectionIds" in body)) return [];
  const value = body.connectionIds;
  if (!Array.isArray(value)) return [];
  return value
    .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    .slice(0, 20);
}

function parseTurns(body: unknown): ChatTurn[] | null {
  if (!body || typeof body !== "object" || !("messages" in body)) return null;
  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > maxMessages) {
    return null;
  }

  const turns: ChatTurn[] = [];
  for (const item of messages) {
    if (!item || typeof item !== "object") return null;
    const role = "role" in item ? item.role : undefined;
    const content = "content" in item ? item.content : undefined;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return null;
    }
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > maxChars) return null;
    const previous = turns.at(-1);
    if (previous && previous.role === role) {
      previous.content = `${previous.content}\n\n${trimmed}`;
    } else {
      turns.push({ role, content: trimmed });
    }
  }

  if (turns[0]?.role !== "user" || turns.at(-1)?.role !== "user") return null;
  return turns;
}
