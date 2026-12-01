import type { Content, FunctionCall, GoogleGenAI, Part } from "@google/genai";
import { callMcpTool, declarationsFor, type McpToolBinding } from "@/lib/chat/mcp-tools";
import { toContents } from "@/lib/gemini";
import type { ChatTurn } from "@/lib/chat/types";

const maxRounds = 4;

type Send = (event: string, data: unknown) => void;

export async function runChatTurn(options: {
  ai: GoogleGenAI;
  model: string;
  turns: ChatTurn[];
  connectionIds: string[];
  signal: AbortSignal;
  send: Send;
}) {
  const { declarations, bindings } = declarationsFor(options.connectionIds);
  const contents = toContents(options.turns);
  const tools = declarations.length > 0 ? [{ functionDeclarations: declarations }] : undefined;
  const instruction = tools
    ? "You are a helpful chat assistant. Reply in the same language as the user. When a connected tool can answer, call it. After tool results arrive, write the final answer from those results. Do not invent tool output. If a tool returns an image, tell the user the image is ready."
    : "You are a helpful chat assistant. Reply in the same language as the user.";

  for (let round = 0; round < maxRounds; round += 1) {
    if (options.signal.aborted) return;
    const response = await options.ai.models.generateContentStream({
      model: options.model,
      contents,
      config: {
        abortSignal: options.signal,
        systemInstruction: instruction,
        tools,
      },
    });

    const calls: FunctionCall[] = [];
    const modelParts: Part[] = [];
    let streamed = false;
    for await (const chunk of response) {
      if (options.signal.aborted) return;
      const parts = chunk.candidates?.[0]?.content?.parts ?? [];
      if (parts.length === 0 && chunk.text && calls.length === 0) {
        streamed = true;
        options.send("delta", { text: chunk.text });
        continue;
      }
      for (const part of parts) {
        if (part.functionCall) {
          const key = callKey(part.functionCall);
          if (modelParts.some((item) => item.functionCall && callKey(item.functionCall) === key)) continue;
          calls.push(part.functionCall);
          modelParts.push(part);
          continue;
        }
        if (part.thought || part.thoughtSignature) {
          modelParts.push(part);
          continue;
        }
        if (part.text && calls.length === 0) {
          streamed = true;
          options.send("delta", { text: part.text });
        }
      }
    }

    if (calls.length === 0) return;
    if (streamed) options.send("delta", { text: "\n\n" });
    contents.push({ role: "model", parts: modelParts });
    await runCalls(contents, calls, bindings, options.signal, options.send);
  }
}

async function runCalls(
  contents: Content[],
  calls: FunctionCall[],
  bindings: Map<string, McpToolBinding>,
  signal: AbortSignal,
  send: Send,
) {
  const parts: Part[] = [];
  for (const call of calls) {
    if (signal.aborted) return;
    const binding = call.name ? bindings.get(call.name) : undefined;
    const args = isRecord(call.args) ? call.args : {};
    const id = crypto.randomUUID();
    const name = binding?.toolName ?? call.name ?? "tool";
    const serverName = binding?.serverName ?? "MCP";
    send("tool", { id, name, serverName, arguments: args });

    const outcome = binding
      ? await callMcpTool(binding, args, signal)
      : { ok: false, text: "알 수 없는 도구입니다.", images: [] };
    if (signal.aborted) return;

    send("tool-result", {
      id,
      status: outcome.ok ? "done" : "error",
      resultText: outcome.text,
      images: outcome.images,
    });
    parts.push({
      functionResponse: {
        name: call.name,
        id: call.id,
        response: outcome.ok ? { output: outcome.text } : { error: outcome.text },
      },
    });
  }

  contents.push({ role: "user", parts });
}

function callKey(call: FunctionCall) {
  return `${call.id ?? ""}:${call.name ?? ""}:${JSON.stringify(call.args ?? {})}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
