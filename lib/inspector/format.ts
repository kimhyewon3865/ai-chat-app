import type { McpServer, ServerStatus, Transport } from "@/lib/inspector/types";

export function transportLabel(transport: Transport) {
  return transport === "stdio" ? "stdio" : "Streamable HTTP";
}

export function statusLabel(status: ServerStatus) {
  switch (status) {
    case "disconnected":
      return "연결 안 됨";
    case "connecting":
      return "연결 중";
    case "connected":
      return "연결됨";
    case "error":
      return "오류";
  }
}

export function serverTarget(server: Pick<McpServer, "transport" | "command" | "args" | "url">) {
  if (server.transport === "stdio") {
    const command = [server.command, ...server.args].filter(Boolean).join(" ");
    return command || "명령 없음";
  }
  return server.url.trim() || "주소 없음";
}
