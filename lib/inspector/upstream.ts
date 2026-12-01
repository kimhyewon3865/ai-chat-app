import {
  Client,
  SdkError,
  SdkErrorCode,
  StreamableHTTPClientTransport,
  type Prompt,
  type Resource,
  type ServerCapabilities,
  type Tool,
} from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import type { Stream } from "node:stream";
import type { Catalog, JsonSchema, McpPrompt, McpResource, McpTool } from "@/lib/inspector/types";
import type { ConnectRequest, InvokeRequest } from "@/lib/inspector/protocol";

const connectTimeout = 20_000;
const invokeTimeout = 60_000;

export async function openInspectorConnection(config: ConnectRequest, signal: AbortSignal) {
  const client = new Client(
    { name: "ai-chat-app", version: "0.1.0" },
    { versionNegotiation: { mode: "auto" } },
  );
  const transport = createTransport(config);
  if (transport instanceof StdioClientTransport) drainStderr(transport.stderr);

  try {
    await client.connect(transport, { signal, timeout: connectTimeout });
    const catalog = await loadCatalog(client, signal);
    return { client, catalog };
  } catch (error) {
    await client.close().catch(() => undefined);
    throw error;
  }
}

export async function invokeInspector(client: Client, request: InvokeRequest, signal: AbortSignal) {
  const options = { signal, timeout: invokeTimeout };
  if (request.kind === "tool") {
    return client.callTool({ name: request.name, arguments: request.arguments }, options);
  }
  if (request.kind === "resource") {
    return client.readResource({ uri: request.uri }, options);
  }
  return client.getPrompt({ name: request.name, arguments: request.arguments }, options);
}

function drainStderr(stderr: Stream | null) {
  if (stderr && "resume" in stderr && typeof stderr.resume === "function") stderr.resume();
}

function createTransport(config: ConnectRequest) {
  if (config.transport === "stdio") {
    return new StdioClientTransport({
      command: config.command,
      args: config.args,
      env: config.env,
      stderr: "pipe",
    });
  }
  return new StreamableHTTPClientTransport(new URL(config.url), {
    requestInit: { headers: config.headers },
  });
}

async function loadCatalog(client: Client, signal: AbortSignal): Promise<Catalog> {
  const capabilities = client.getServerCapabilities();
  const options = { signal, timeout: connectTimeout };
  const [tools, resources, prompts] = await Promise.all([
    listOrEmpty(capabilities, "tools", () => client.listTools(undefined, options), { tools: [] }),
    listOrEmpty(capabilities, "resources", () => client.listResources(undefined, options), { resources: [] }),
    listOrEmpty(capabilities, "prompts", () => client.listPrompts(undefined, options), { prompts: [] }),
  ]);
  return {
    tools: tools.tools.map(mapTool),
    resources: resources.resources.map(mapResource),
    prompts: prompts.prompts.map(mapPrompt),
  };
}

async function listOrEmpty<T>(
  capabilities: ServerCapabilities | undefined,
  key: "tools" | "resources" | "prompts",
  load: () => Promise<T>,
  empty: T,
) {
  if (capabilities && capabilities[key] == null) return empty;
  try {
    return await load();
  } catch (error) {
    if (
      error instanceof SdkError &&
      (error.code === SdkErrorCode.CapabilityNotSupported ||
        error.code === SdkErrorCode.MethodNotSupportedByProtocolVersion)
    ) {
      return empty;
    }
    throw error;
  }
}

function mapTool(tool: Tool): McpTool {
  return {
    name: tool.name,
    description: tool.description ?? "",
    inputSchema: mapSchema(tool.inputSchema),
  };
}

function mapResource(resource: Resource): McpResource {
  return {
    uri: resource.uri,
    name: resource.name,
    description: resource.description ?? "",
    mimeType: resource.mimeType ?? "",
  };
}

function mapPrompt(prompt: Prompt): McpPrompt {
  return {
    name: prompt.name,
    description: prompt.description ?? "",
    arguments: (prompt.arguments ?? []).map((argument) => ({
      name: argument.name,
      description: argument.description,
      required: argument.required,
    })),
  };
}

function mapSchema(schema: unknown): JsonSchema {
  if (!schema || typeof schema !== "object") return { type: "object" };
  const record = schema as Record<string, unknown>;
  const properties: Record<string, JsonSchema> = {};
  if (isRecord(record.properties)) {
    for (const [key, value] of Object.entries(record.properties)) properties[key] = mapSchema(value);
  }
  return {
    type: typeof record.type === "string" ? record.type : undefined,
    description: typeof record.description === "string" ? record.description : undefined,
    enum: stringList(record.enum),
    properties: Object.keys(properties).length > 0 ? properties : undefined,
    required: stringList(record.required),
  };
}

function stringList(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((item): item is string => typeof item === "string");
  return items.length > 0 ? items : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
