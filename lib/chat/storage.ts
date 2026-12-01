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

const storageKey = "ai-chat-app:sessions";
const legacyKey = "ai-chat-app:session";
const listeners = new Set<() => void>();

let memory: ChatStore = { activeId: "", sessions: [] };
let persisted: ChatStore = { activeId: "", sessions: [] };
let raw = "";
let status = "loading";
let notice = "";
let started = false;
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
  ensure();
  return raw;
}

export function getServerStoreSnapshot() {
  return "";
}

export function getStorageStatusSnapshot() {
  if (typeof window === "undefined") return "loading";
  ensure();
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

function ensure() {
  if (started) return;
  started = true;
  void load();
}

async function load() {
  const client = getBrowserSupabase();
  if (!client) {
    status = "unavailable";
    notice = "채팅 저장소 설정이 없습니다.";
    publish();
    return;
  }

  try {
    let store = settleStore(await fetchStore(client));
    if (store.sessions.length === 0) {
      const imported = readLocalStore();
      if (imported) {
        await persistStore(client, store, imported);
        clearLocal();
        store = imported;
      } else {
        const session = emptySession();
        store = { activeId: session.id, sessions: [session] };
        await persistStore(client, { activeId: "", sessions: [] }, store);
      }
    }
    memory = store;
    persisted = store;
    raw = serializeStore(store);
    status = "ready";
    notice = "";
  } catch {
    status = "unavailable";
    notice = "대화를 불러오지 못했습니다.";
  }
  publish();
}

function commit(next: ChatStore) {
  memory = next;
  raw = serializeStore(next);
  publish();
  if (status !== "ready") return;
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
  if (!client) return;
  chain = chain.then(async () => {
    const target = memory;
    const base = persisted;
    if (serializeStore(target) === serializeStore(base)) return;
    try {
      await persistStore(client, base, target);
      if (persisted === base) persisted = target;
      if (notice) {
        notice = "";
        publish();
      }
    } catch {
      notice = "대화를 저장하지 못했습니다.";
      publish();
    }
  });
}

function readLocalStore() {
  const current = readJson(localStorage.getItem(storageKey));
  if (current) {
    const store = settleStore(normalizeStore(current));
    return store.sessions.some((session) => session.messages.length > 0) ? store : null;
  }

  const legacy = readJson(localStorage.getItem(legacyKey));
  if (!legacy || typeof legacy !== "object" || !("messages" in legacy)) return null;
  const session = emptySession();
  session.messages = normalizeMessages(legacy.messages);
  session.title = titleFrom(session.messages);
  if (session.messages.length === 0) return null;
  return settleStore({ activeId: session.id, sessions: [session] });
}

function clearLocal() {
  localStorage.removeItem(storageKey);
  localStorage.removeItem(legacyKey);
}

function readJson(value: string | null) {
  if (!value) return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function publish() {
  listeners.forEach((listener) => listener());
}
