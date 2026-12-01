export type ChatErrorCode =
  | "unauthorized"
  | "forbidden"
  | "rate_limit"
  | "unavailable"
  | "invalid"
  | "unknown";

export type ChatErrorBody = {
  code: ChatErrorCode;
  message: string;
};

const messages: Record<ChatErrorCode, string> = {
  unauthorized: "서버의 Gemini 인증에 실패했습니다.",
  forbidden: "이 모델에 접근할 수 없습니다.",
  rate_limit: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
  unavailable: "모델 서버가 응답하지 않습니다. 다시 시도해 주세요.",
  invalid: "메시지를 확인해 주세요.",
  unknown: "응답을 가져오지 못했습니다. 다시 시도해 주세요.",
};

export function chatError(code: ChatErrorCode, message?: string): ChatErrorBody {
  return { code, message: message ?? messages[code] };
}

export function mapUpstreamError(error: unknown): ChatErrorBody {
  const status = readStatus(error);
  const statusName = readStatusName(error);

  if (status === 401) return chatError("unauthorized");
  if (status === 403) return chatError("forbidden");
  if (status === 429) return chatError("rate_limit");
  if (statusName === "NOT_FOUND") {
    return chatError("invalid", "설정된 모델을 찾지 못했습니다.");
  }
  if (status === 400 || status === 404) {
    return chatError("invalid", "요청을 처리하지 못했습니다.");
  }
  if (status !== undefined && status >= 500) return chatError("unavailable");
  return chatError("unknown");
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function readStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  const status = error.status;
  return typeof status === "number" ? status : undefined;
}

function readStatusName(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  try {
    const body = JSON.parse(error.message) as { error?: { status?: unknown } };
    return typeof body.error?.status === "string" ? body.error.status : undefined;
  } catch {
    return undefined;
  }
}
