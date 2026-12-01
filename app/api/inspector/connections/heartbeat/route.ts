import { inspectorError } from "@/lib/inspector/errors";
import { parseConnectionIds } from "@/lib/inspector/protocol";
import { touchSessions } from "@/lib/inspector/session";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(inspectorError("요청을 확인해 주세요."), { status: 400 });
  }
  const ids = parseConnectionIds(body);
  if (!ids) return Response.json(inspectorError("요청을 확인해 주세요."), { status: 400 });
  return Response.json({ alive: touchSessions(ids) });
}
