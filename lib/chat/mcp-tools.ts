import type { FunctionDeclaration } from "@google/genai";
import { collectImages, maxImageSrcLength, previewJson } from "@/lib/inspector/media";
import { mapMcpError } from "@/lib/inspector/errors";
import { readSessionRecord } from "@/lib/inspector/session";
import type { JsonSchema } from "@/lib/inspector/types";
import type { ChatToolImage } from "@/lib/chat/types";

const maxTools = 32;
const resultLimit = 4_000;

export type McpToolBinding = {
  declarationName: string;
  connectionId: string;
  serverName: string;
  toolName: string;
};

export function declarationsFor(connectionIds: string[]) {
  const declarations: FunctionDeclaration[] = [];
  const bindings = new Map<string, McpToolBinding>();

  for (const connectionId of connectionIds) {
    if (declarations.length >= maxTools) break;
    const session = readSessionRecord(connectionId);
    if (!session) continue;
    for (const tool of session.catalog.tools) {
      if (declarations.length >= maxTools) break;
      const declarationName = `mcp_${declarations.length}`;
      declarations.push({
        name: declarationName,
        description: `[${session.name}] ${tool.name}: ${tool.description}`.slice(0, 1024),
        parametersJsonSchema: parametersOf(tool.inputSchema),
      });
      bindings.set(declarationName, {
        declarationName,
        connectionId,
        serverName: session.name,
        toolName: tool.name,
      });
    }
  }

  return { declarations, bindings };
}

export async function callMcpTool(
  binding: McpToolBinding,
  args: Record<string, unknown>,
  signal: AbortSignal,
): Promise<{ ok: boolean; text: string; images: ChatToolImage[] }> {
  const session = readSessionRecord(binding.connectionId);
  if (!session) {
    return { ok: false, text: "연결이 없습니다. 다시 연결하세요.", images: [] };
  }

  try {
    const result = await session.client.callTool(
      { name: binding.toolName, arguments: args },
      { signal, timeout: 60_000 },
    );
    const images = collectImages(result)
      .slice(0, 2)
      .filter((image) => image.src.length <= maxImageSrcLength)
      .map((image) => ({ mimeType: image.mimeType, src: image.src }));
    const failed = isRecord(result) && result.isError === true;
    return { ok: !failed, text: clip(previewJson(result)), images };
  } catch (error) {
    if (signal.aborted) throw error;
    return { ok: false, text: mapMcpError(error, "invoke").message, images: [] };
  }
}

function parametersOf(schema: JsonSchema) {
  return {
    type: "object",
    properties: schema.properties ?? {},
    ...(schema.required ? { required: schema.required } : {}),
    ...(schema.description ? { description: schema.description } : {}),
  };
}

function clip(value: string) {
  return value.length > resultLimit ? `${value.slice(0, resultLimit)}…` : value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
