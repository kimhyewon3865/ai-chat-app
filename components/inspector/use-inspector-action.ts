"use client";

import { useEffect, useRef, useState } from "react";
import { InspectorClientError } from "@/lib/inspector/browser-api";
import type { ResultState } from "@/lib/inspector/types";

export function useInspectorAction() {
  const [result, setResult] = useState<ResultState>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  function fail(message: string) {
    abortRef.current?.abort();
    abortRef.current = null;
    setResult({ status: "error", message });
  }

  async function run(task: (signal: AbortSignal) => Promise<unknown>) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setResult({ status: "loading" });
    try {
      const body = await task(controller.signal);
      if (controller.signal.aborted) return;
      setResult({ status: "success", value: body });
    } catch (error) {
      if (controller.signal.aborted) return;
      const message =
        error instanceof InspectorClientError ? error.message : "서버 응답을 처리하지 못했습니다.";
      setResult({ status: "error", message });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  return { result, run, fail, pending: result.status === "loading" };
}
