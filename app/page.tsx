import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HomeScreen } from "@/components/chat/home-screen";

type HomeProps = {
  searchParams: Promise<{ auth?: string | string[]; code?: string | string[] }>;
};

export default function Home({ searchParams }: HomeProps) {
  const model = process.env.GEMINI_MODEL?.trim() || "모델 미설정";
  return (
    <Suspense fallback={<GateStatus />}>
      <HomeGate model={model} searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeGate({ model, searchParams }: HomeProps & { model: string }) {
  const params = await searchParams;
  const code = typeof params.code === "string" ? params.code : "";
  if (code) redirect(`/auth/confirm?code=${encodeURIComponent(code)}`);

  const auth = params.auth;
  const authError = auth === "error" || (Array.isArray(auth) && auth.includes("error"));
  return <HomeScreen model={model} authError={authError} />;
}

function GateStatus() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <p className="text-sm text-muted-foreground" role="status">
        로그인 상태를 확인하는 중입니다.
      </p>
    </main>
  );
}
