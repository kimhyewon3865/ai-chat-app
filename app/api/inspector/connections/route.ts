import { inspectorError, mapMcpError } from "@/lib/inspector/errors";
import { parseConnectRequest } from "@/lib/inspector/protocol";
import { saveSession } from "@/lib/inspector/session";
import { openInspectorConnection } from "@/lib/inspector/upstream";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body.ok) return jsonError(body.message, 400);

  const config = parseConnectRequest(body.value);
  if (!config.ok) return jsonError(config.message, 400);

  try {
    const opened = await openInspectorConnection(config.value, request.signal);
    if (request.signal.aborted) {
      await opened.client.close().catch(() => undefined);
      return new Response(null, { status: 499 });
    }
    const connectionId = crypto.randomUUID();
    saveSession(connectionId, opened.client, opened.catalog, config.value.name);
    return Response.json({ connectionId, catalog: opened.catalog });
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    return Response.json(mapMcpError(error, "connect"), { status: 502 });
  }
}

async function readJson(request: Request) {
  try {
    return { ok: true as const, value: await request.json() as unknown };
  } catch {
    return { ok: false as const, message: "요청을 확인해 주세요." };
  }
}

function jsonError(message: string, status: number) {
  return Response.json(inspectorError(message), { status });
}
