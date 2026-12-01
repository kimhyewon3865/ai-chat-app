import { SdkError, SdkErrorCode } from "@modelcontextprotocol/client";

export type InspectorErrorBody = {
  message: string;
};

const connectFallback = "서버에 연결하지 못했습니다.";
const invokeFallback = "서버 응답을 처리하지 못했습니다.";
const spawnFailure = "명령을 실행하지 못했습니다.";
const timeoutFailure = "응답 시간이 초과되었습니다.";
const closedSession = "연결이 없습니다. 다시 연결하세요.";

export function inspectorError(message: string): InspectorErrorBody {
  return { message };
}

export function mapMcpError(error: unknown, phase: "connect" | "invoke"): InspectorErrorBody {
  if (isNodeCode(error, ["ENOENT", "EACCES", "EINVAL"])) return inspectorError(spawnFailure);
  if (error instanceof SdkError && error.code === SdkErrorCode.RequestTimeout) {
    return inspectorError(timeoutFailure);
  }
  if (
    error instanceof SdkError &&
    (error.code === SdkErrorCode.NotConnected || error.code === SdkErrorCode.ConnectionClosed)
  ) {
    return inspectorError(closedSession);
  }
  if (isNodeCode(error, ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "ETIMEDOUT"])) {
    return inspectorError(connectFallback);
  }
  return inspectorError(phase === "connect" ? connectFallback : invokeFallback);
}

function isNodeCode(error: unknown, codes: string[]) {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  return typeof error.code === "string" && codes.includes(error.code);
}
