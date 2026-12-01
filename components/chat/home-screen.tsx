"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { AuthScreen } from "@/components/auth/auth-screen";
import { ChatScreen } from "@/components/chat/chat-screen";
import { deactivateChatUser } from "@/lib/chat/storage";
import { getBrowserSupabase } from "@/lib/supabase/browser";

type HomeScreenProps = {
  model: string;
  authError: boolean;
};

export function HomeScreen({ model, authError }: HomeScreenProps) {
  const [status, setStatus] = useState<"loading" | "unavailable" | "ready">("loading");
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const client = getBrowserSupabase();
    if (!client) {
      void Promise.resolve().then(() => setStatus("unavailable"));
      return;
    }

    let active = true;
    void client.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data.user);
      setStatus("ready");
    });
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setStatus("ready");
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    deactivateChatUser();
    await getBrowserSupabase()?.auth.signOut();
  }

  if (status === "loading") {
    return <Status text="로그인 상태를 확인하는 중입니다." />;
  }
  if (status === "unavailable") {
    return <Status text="채팅 저장소 설정이 없습니다." />;
  }
  if (!user) return <AuthScreen authError={authError} />;

  return <ChatScreen model={model} userId={user.id} email={user.email ?? ""} onSignOut={() => void signOut()} />;
}

function Status({ text }: { text: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <p className="text-sm text-muted-foreground" role="status">
        {text}
      </p>
    </main>
  );
}
