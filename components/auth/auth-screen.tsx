"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authFailureMessage } from "@/lib/auth/messages";
import { getBrowserSupabase } from "@/lib/supabase/browser";

type Mode = "login" | "signup";

type AuthScreenProps = {
  authError?: boolean;
};

export function AuthScreen({ authError = false }: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(
    authError ? "이메일 인증에 실패했습니다. 다시 로그인해 주세요." : "",
  );
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!authError) return;
    const params = new URLSearchParams(window.location.search);
    params.delete("auth");
    const next = params.toString();
    window.history.replaceState(null, "", next ? `/?${next}` : "/");
  }, [authError]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const nextEmail = email.trim();
    const client = getBrowserSupabase();
    if (!client) {
      setError("채팅 저장소 설정이 없습니다.");
      return;
    }
    if (!nextEmail.includes("@") || !nextEmail.includes(".")) {
      setError("이메일 주소를 확인해 주세요.");
      return;
    }
    if (password.length < 6) {
      setError("비밀번호는 6자 이상으로 입력해 주세요.");
      return;
    }
    if (mode === "signup" && password !== confirmPassword) {
      setError("비밀번호가 서로 다릅니다.");
      return;
    }

    setPending(true);
    setError("");
    setNotice("");

    if (mode === "login") {
      const { error: signInError } = await client.auth.signInWithPassword({
        email: nextEmail,
        password,
      });
      setPending(false);
      if (signInError) setError(authFailureMessage(signInError));
      return;
    }

    const { data, error: signUpError } = await client.auth.signUp({
      email: nextEmail,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    if (signUpError) {
      setPending(false);
      setError(authFailureMessage(signUpError));
      return;
    }

    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      setPending(false);
      setMode("login");
      setNotice("이미 가입된 이메일입니다. 로그인해 주세요.");
      return;
    }

    if (data.session) await client.auth.signOut();
    setPassword("");
    setConfirmPassword("");
    setPending(false);
    setMode("login");
    setNotice(
      data.session
        ? "가입되었습니다. 로그인해 주세요."
        : "가입되었습니다. 이메일로 보낸 인증 링크를 누르면 로그인됩니다.",
    );
  }

  const signup = mode === "signup";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold">{signup ? "회원가입" : "로그인"}</h1>
          <p className="text-sm text-muted-foreground">이메일로 인증한 뒤에 채팅을 사용할 수 있습니다.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">이메일</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            disabled={pending}
            required
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">비밀번호</Label>
          <Input
            id="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            value={password}
            disabled={pending}
            required
            minLength={6}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {signup ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm-password">비밀번호 확인</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              disabled={pending}
              required
              minLength={6}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </div>
        ) : null}
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="text-sm text-muted-foreground" role="status">
            {notice}
          </p>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? "처리 중입니다." : signup ? "가입하기" : "로그인"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => {
            setMode(signup ? "login" : "signup");
            setError("");
            setNotice("");
            setConfirmPassword("");
          }}
        >
          {signup ? "이미 계정이 있으면 로그인" : "계정이 없으면 회원가입"}
        </Button>
      </form>
    </main>
  );
}
