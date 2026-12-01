import { inspectorError } from "@/lib/inspector/errors";
import { closeSession, readCatalog } from "@/lib/inspector/session";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const catalog = readCatalog(id);
  if (!catalog) {
    return Response.json(inspectorError("연결이 없습니다. 다시 연결하세요."), { status: 404 });
  }
  return Response.json({ catalog });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const closed = await closeSession(id);
  if (!closed) {
    return Response.json(inspectorError("연결이 없습니다. 다시 연결하세요."), { status: 404 });
  }
  return new Response(null, { status: 204 });
}
