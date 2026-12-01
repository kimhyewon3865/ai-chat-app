type AuthFailure = {
  message: string;
  code?: string;
};

export function authFailureMessage(error: AuthFailure) {
  const code = error.code ?? "";
  const text = error.message.toLowerCase();

  if (code === "invalid_credentials" || text.includes("invalid login")) {
    return "이메일 또는 비밀번호가 올바르지 않습니다.";
  }
  if (code === "email_not_confirmed" || text.includes("email not confirmed")) {
    return "이메일 인증을 마친 뒤 로그인해 주세요.";
  }
  if (code === "user_already_exists" || text.includes("already registered")) {
    return "이미 가입된 이메일입니다. 로그인해 주세요.";
  }
  if (code === "weak_password" || text.includes("at least")) {
    return "비밀번호는 6자 이상으로 입력해 주세요.";
  }
  if (code === "over_request_rate_limit" || text.includes("rate limit")) {
    return "요청이 많습니다. 잠시 후 다시 시도해 주세요.";
  }
  return "인증에 실패했습니다. 다시 시도해 주세요.";
}
