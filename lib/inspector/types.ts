export type Transport = "stdio" | "streamable-http";

export type ServerStatus = "disconnected" | "connecting" | "connected" | "error";

export type KeyValue = {
  id: string;
  key: string;
  value: string;
};

export type McpServer = {
  id: string;
  name: string;
  transport: Transport;
  command: string;
  args: string[];
  env: KeyValue[];
  url: string;
  headers: KeyValue[];
  status: ServerStatus;
  error?: string;
  connectionId?: string;
  catalog?: Catalog;
};

export type ServerDraft = {
  name: string;
  transport: Transport;
  command: string;
  argsText: string;
  env: KeyValue[];
  url: string;
  headers: KeyValue[];
};

export type JsonSchema = {
  type?: string;
  description?: string;
  enum?: string[];
  default?: string | number | boolean;
  properties?: Record<string, JsonSchema>;
  required?: string[];
};

export type McpTool = {
  name: string;
  description: string;
  inputSchema: JsonSchema;
};

export type McpResource = {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
};

export type PromptArgument = {
  name: string;
  description?: string;
  required?: boolean;
  enum?: string[];
};

export type McpPrompt = {
  name: string;
  description: string;
  arguments: PromptArgument[];
};

export type Catalog = {
  tools: McpTool[];
  resources: McpResource[];
  prompts: McpPrompt[];
};

export type FieldValue = string | number | boolean;

export type ResultState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; value: unknown }
  | { status: "error"; message: string };

export type DraftField = "name" | "command" | "url" | "pairs";

export type DraftIssue = {
  field: DraftField;
  message: string;
};
