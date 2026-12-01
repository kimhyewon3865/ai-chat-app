import { fetchStore, persistStore } from "@/lib/chat/remote";
import {
  emptySession,
  normalizeMessages,
  normalizeStore,
  serializeStore,
  settleStore,
  titleFrom,
} from "@/lib/chat/normalize";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { ChatMessage, ChatStore } from "@/lib/chat/types";

const listeners = new Set<() => void>();

let memory: ChatStore = { activeId: "", sessions: [] };
let persisted: ChatStore = { activeId: "", sessions: [] };
let raw = "";
let status = "loading";
let notice = "";
let userId: string | null = null;
let timer: number | null = null;
let chain: Promise<void> = Promise.resolve();

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getStoreSnapshot() {
  if (typeof window === "undefined") return "";
  return raw;
}

export function getServerStoreSnapshot() {
  return "";
}

export function getStorageStatusSnapshot() {
  if (typeof window === "undefined") return "loading";
  return notice ? `${status}|${notice}` : status;
}

export function getServerStorageStatusSnapshot() {
  return "loading";
}

export function readStorageNotice() {
  return notice;
}

export function parseStore(value: string): ChatStore {
  if (!value) return { activeId: "", sessions: [] };
  try {
    return normalizeStore(JSON.parse(value));
  } catch {
    return { activeId: "", sessions: [] };
  }
}

export function readStore() {
  return memory;
}

export function readMessages() {
  return memory.sessions.find((session) => session.id === memory.activeId)?.messages ?? [];
}

export function activateChatUser(id: string) {
  if (userId === id) return;
  userId = id;
  resetMemory();
  status = "loading";
  notice = "";
  publish();
  void load();
}

export function deactivateChatUser() {
  userId = null;
  resetMemory();
  status = "loading";
  notice = "";
  if (timer !== null) window.clearTimeout(timer);
  timer = null;
  publish();
}

export function saveSessionMessages(sessionId: string, messages: ChatMessage[]) {
  const prepared = normalizeMessages(messages);
  const sessions = memory.sessions.map((session) =>
    session.id === sessionId
      ? {
          ...session,
          messages: prepared,
          title: titleFrom(prepared),
          updatedAt: new Date().toISOString(),
        }
      : session,
  );
  commit({
    ...memory,
    sessions: sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  });
}

export function selectSession(id: string) {
  if (memory.activeId === id || !memory.sessions.some((session) => session.id === id)) return;
  commit({ ...memory, activeId: id });
}

export function createSession() {
  const active = memory.sessions.find((session) => session.id === memory.activeId);
  if (active && active.messages.length === 0) return active.id;

  const session = emptySession();
  commit({
    activeId: session.id,
    sessions: [session, ...memory.sessions].slice(0, 30),
  });
  return session.id;
}

export function deleteSession(id: string) {
  const sessions = memory.sessions.filter((session) => session.id !== id);
  if (sessions.length === memory.sessions.length) return;

  if (sessions.length === 0) {
    const session = emptySession();
    commit({ activeId: session.id, sessions: [session] });
    return;
  }

  commit({
    activeId: memory.activeId === id ? sessions[0].id : memory.activeId,
    sessions,
  });
}

async function load() {
  const id = userId;
  const client = getBrowserSupabase();
  if (!id || !client) {
    status = "unavailable";
    notice = "채팅 저장소 설정이 없습니다.";
    publish();
    return;
  }

  try {
    let store = settleStore(await fetchStore(client, id));
    if (userId !== id) return;
    if (store.sessions.length === 0) {
      const session = emptySession();
      store = { activeId: session.id, sessions: [session] };
      await persistStore(client, id, { activeId: "", sessions: [] }, store);
    }
    if (userId !== id) return;
    memory = store;
    persisted = store;
    raw = serializeStore(store);
    status = "ready";
    notice = "";
  } catch {
    if (userId !== id) return;
    status = "unavailable";
    notice = "대화를 불러오지 못했습니다.";
  }
  publish();
}

function commit(next: ChatStore) {
  memory = next;
  raw = serializeStore(next);
  publish();
  if (status !== "ready" || !userId) return;
  const streaming = next.sessions.some((session) => session.messages.some((message) => message.status === "streaming"));
  if (!streaming) {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    flush();
    return;
  }
  if (timer !== null) return;
  timer = window.setTimeout(() => {
    timer = null;
    flush();
  }, 400);
}

function flush() {
  const client = getBrowserSupabase();
  const id = userId;
  if (!client || !id) return;
  chain = chain.then(async () => {
    if (userId !== id) return;
    const target = memory;
    const base = persisted;
    if (serializeStore(target) === serializeStore(base)) return;
    try {
      await persistStore(client, id, base, target);
      if (userId !== id) return;
      if (persisted === base) persisted = target;
      if (notice) {
        notice = "";
        publish();
      }
    } catch {
      if (userId !== id) return;
      notice = "대화를 저장하지 못했습니다.";
      publish();
    }
  });
}

function resetMemory() {
  memory = { activeId: "", sessions: [] };
  persisted = { activeId: "", sessions: [] };
  raw = "";
}

function publish() {
  listeners.forEach((listener) => listener());
}
