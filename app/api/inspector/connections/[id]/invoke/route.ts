import { inspectorError, mapMcpError } from "@/lib/inspector/errors";
import { parseInvokeRequest } from "@/lib/inspector/protocol";
import { readSession } from "@/lib/inspector/session";
import { invokeInspector } from "@/lib/inspector/upstream";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const client = readSession(id);
  if (!client) {
    return Response.json(inspectorError("연결이 없습니다. 다시 연결하세요."), { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(inspectorError("요청을 확인해 주세요."), { status: 400 });
  }

  const parsed = parseInvokeRequest(body);
  if (!parsed.ok) return Response.json(inspectorError(parsed.message), { status: 400 });

  try {
    const result = await invokeInspector(client, parsed.value, request.signal);
    if (request.signal.aborted) return new Response(null, { status: 499 });
    return Response.json({ result });
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    return Response.json(mapMcpError(error, "invoke"), { status: 502 });
  }
}
