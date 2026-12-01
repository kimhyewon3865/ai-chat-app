export type ChatRole = "user" | "assistant";

export type ChatMessageStatus = "complete" | "streaming" | "error";

export type ChatToolImage = {
  mimeType: string;
  src: string;
};

export type ChatToolUse = {
  id: string;
  name: string;
  serverName: string;
  arguments: Record<string, unknown>;
  status: "running" | "done" | "error";
  resultText?: string;
  images?: ChatToolImage[];
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  status: ChatMessageStatus;
  error?: string;
  tools?: ChatToolUse[];
};

export type ChatTurn = {
  role: ChatRole;
  content: string;
};

export type ChatSession = {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
};

export type ChatStore = {
  activeId: string;
  sessions: ChatSession[];
};
