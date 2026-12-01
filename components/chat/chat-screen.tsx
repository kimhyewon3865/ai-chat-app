"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Composer } from "@/components/chat/composer";
import { MessageList } from "@/components/chat/message-list";
import { SessionList } from "@/components/chat/session-list";
import { buttonVariants } from "@/components/ui/button";
import { touchInspectorConnections } from "@/lib/inspector/browser-api";
import { readInspectorSnapshot } from "@/lib/inspector/persistence";
import { ChatRequestError, streamChat } from "@/lib/chat/stream";
import {
  activateChatUser,
  createSession,
  deactivateChatUser,
  deleteSession,
  getServerStorageStatusSnapshot,
  getServerStoreSnapshot,
  getStorageStatusSnapshot,
  getStoreSnapshot,
  parseStore,
  readStore,
  saveSessionMessages,
  selectSession,
  subscribe,
} from "@/lib/chat/storage";
import type { ChatMessage, ChatToolUse } from "@/lib/chat/types";

type ChatScreenProps = {
  model: string;
  userId: string;
  email: string;
  onSignOut: () => void;
};

function subscribeToNothing() {
  return () => {};
}

function clientReady() {
  return true;
}

function serverReady() {
  return false;
}

export function ChatScreen({ model, userId, email, onSignOut }: ChatScreenProps) {
  const raw = useSyncExternalStore(subscribe, getStoreSnapshot, getServerStoreSnapshot);
  const statusSnapshot = useSyncExternalStore(
    subscribe,
    getStorageStatusSnapshot,
    getServerStorageStatusSnapshot,
  );
  const hydrated = useSyncExternalStore(subscribeToNothing, clientReady, serverReady);
  const [storageStatus, storageNotice = ""] = statusSnapshot.split("|");
  const ready = hydrated && storageStatus === "ready";
  const store = useMemo(() => parseStore(raw), [raw]);
  const messages = useMemo(
    () => store.sessions.find((session) => session.id === store.activeId)?.messages ?? [],
    [store],
  );
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const connectedCount = hydrated
    ? readInspectorSnapshot().servers.filter((server) => server.connectionId).length
    : 0;

  useEffect(() => {
    activateChatUser(userId);
    return () => deactivateChatUser();
  }, [userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  useEffect(() => {
    if (!hydrated) return;
    const beat = () => {
      const ids = readInspectorSnapshot().servers.flatMap((server) =>
        server.connectionId ? [server.connectionId] : [],
      );
      if (ids.length === 0) return;
      void touchInspectorConnections(ids).catch(() => undefined);
    };
    beat();
    const timer = window.setInterval(beat, 10_000);
    return () => window.clearInterval(timer);
  }, [hydrated]);

  function mergeTool(tool: ChatToolUse, result: { status: "done" | "error"; resultText?: string; images?: ChatToolUse["images"] }): ChatToolUse {
  return {
    ...tool,
    status: result.status,
    resultText: result.resultText,
    images: result.images,
  };
}

function stop() {
    abortRef.current?.abort();
  }

  function openSession(id: string) {
    if (id === readStore().activeId) return;
    stop();
    setDraft("");
    selectSession(id);
  }

  function startNew() {
    stop();
    setDraft("");
    createSession();
  }

  function removeSession(id: string) {
    if (id === readStore().activeId) stop();
    deleteSession(id);
  }

  function send() {
    const content = draft.trim();
    const sessionId = readStore().activeId;
    if (!content || streaming || !ready || !sessionId) return;

    const assistantId = crypto.randomUUID();
    const next: ChatMessage[] = [
      ...messages,
      { id: crypto.randomUUID(), role: "user", content, status: "complete" },
      { id: assistantId, role: "assistant", content: "", status: "streaming" },
    ];

    setDraft("");
    saveSessionMessages(sessionId, next);
    void run(sessionId, assistantId);
  }

  function retry() {
    const sessionId = readStore().activeId;
    const last = messages.at(-1);
    if (!last || last.status !== "error" || streaming || !sessionId) return;

    saveSessionMessages(
      sessionId,
      messages.map((message) =>
        message.id === last.id
          ? { ...message, content: "", status: "streaming", error: undefined }
          : message,
      ),
    );
    void run(sessionId, last.id);
  }

  async function run(sessionId: string, assistantId: string) {
    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);

    const messagesOf = () =>
      readStore().sessions.find((session) => session.id === sessionId)?.messages ?? [];
    const update = (next: ChatMessage) => {
      saveSessionMessages(
        sessionId,
        messagesOf().map((message) => (message.id === assistantId ? next : message)),
      );
    };

    try {
      const connectionIds = readInspectorSnapshot().servers.flatMap((server) =>
        server.connectionId ? [server.connectionId] : [],
      );
      await streamChat(
        messagesOf()
          .filter((message) => message.id !== assistantId && message.status !== "error")
          .filter((message) => message.content.trim())
          .map((message) => ({ role: message.role, content: message.content })),
        connectionIds,
        controller.signal,
        {
          onDelta: (text) => {
            const current = messagesOf().find((message) => message.id === assistantId);
            if (!current) return;
            update({ ...current, content: current.content + text, status: "streaming" });
          },
          onTool: (tool) => {
            const current = messagesOf().find((message) => message.id === assistantId);
            if (!current) return;
            update({ ...current, tools: [...(current.tools ?? []), tool], status: "streaming" });
          },
          onToolResult: (result) => {
            const current = messagesOf().find((message) => message.id === assistantId);
            if (!current) return;
            update({
              ...current,
              status: "streaming",
              tools: (current.tools ?? []).map((tool) => (tool.id === result.id ? mergeTool(tool, result) : tool)),
            });
          },
        },
      );

      const current = messagesOf().find((message) => message.id === assistantId);
      if (current) update({ ...current, status: "complete" });
    } catch (error) {
      const current = messagesOf().find((message) => message.id === assistantId);
      if (!current) return;

      if (controller.signal.aborted) {
        if (!current.content.trim()) {
          saveSessionMessages(
            sessionId,
            messagesOf().filter((message) => message.id !== assistantId),
          );
        } else {
          update({ ...current, status: "complete" });
        }
        return;
      }

      const message =
        error instanceof ChatRequestError
          ? error.message
          : "응답을 가져오지 못했습니다. 다시 시도해 주세요.";
      update({ ...current, status: "error", error: message });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setStreaming(false);
    }
  }

  return (
    <section className="flex h-dvh min-h-0 bg-background">
      <SessionList
        sessions={store.sessions}
        activeId={store.activeId}
        disabled={!ready || streaming}
        onSelect={openSession}
        onCreate={startNew}
        onDelete={removeSession}
      />
      <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <h1 className="text-base font-semibold">채팅</h1>
          <p className="truncate text-sm text-muted-foreground">
            {model}
            {connectedCount > 0 ? ` · MCP 서버 ${connectedCount}개` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden max-w-40 truncate text-sm text-muted-foreground sm:inline" title={email}>
            {email}
          </span>
          <button type="button" className={buttonVariants({ variant: "outline", size: "sm" })} onClick={onSignOut}>
            로그아웃
          </button>
          <Link href="/inspector" className={buttonVariants({ variant: "outline", size: "sm" })}>
            인스펙터
          </Link>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="mx-auto flex w-full max-w-3xl px-4 py-8">
            <p className="relative max-w-xs rounded-2xl bg-muted px-4 py-3 text-sm text-foreground" role="status">
              {ready ? "메시지를 보내 대화를 시작하세요." : storageNotice || "대화를 불러오는 중입니다."}
              <span
                aria-hidden
                className="absolute bottom-0 left-6 size-3 -translate-x-1/2 translate-y-1/2 rotate-45 rounded-[2px] bg-muted"
              />
            </p>
          </div>
        ) : (
          <MessageList messages={messages} onRetry={retry} />
        )}
        <div ref={bottomRef} />
      </div>
        {storageNotice && messages.length > 0 ? (
          <p className="px-4 pt-3 text-sm text-destructive" role="status">
            {storageNotice}
          </p>
        ) : null}
        <Composer
        value={draft}
        streaming={streaming}
        disabled={!ready}
        onChange={setDraft}
        onSubmit={send}
        onStop={stop}
      />
      </div>
    </section>
  );
}
