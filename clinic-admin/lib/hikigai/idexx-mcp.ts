import { getHikigaiConfig } from "./config";
import { HikigaiApiError } from "./errors";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params?: Record<string, unknown>;
}

interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

interface JsonRpcResponse {
  jsonrpc?: "2.0";
  id?: number | string | null;
  result?: unknown;
  error?: JsonRpcError;
}

interface McpTextContent {
  type: "text";
  text: string;
}

interface McpToolResult {
  content?: Array<McpTextContent | { type: string; [key: string]: unknown }>;
  structuredContent?: unknown;
  isError?: boolean;
}

function buildMcpUrl(): string {
  const { idexxMcpUrl, idexxApiKey, idexxProjectId } = getHikigaiConfig();
  const base = idexxMcpUrl.replace(/\/$/, "");
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}apiKey=${encodeURIComponent(idexxApiKey)}&projectId=${encodeURIComponent(idexxProjectId)}`;
}

function parseSseOrJson(raw: string): JsonRpcResponse {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new HikigaiApiError("IDEXX MCP returned an empty response");
  }

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return JSON.parse(trimmed) as JsonRpcResponse;
  }

  // Streamable HTTP may return SSE: event/data lines
  const dataLines = trimmed
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .filter(Boolean);

  if (dataLines.length === 0) {
    throw new HikigaiApiError(`IDEXX MCP returned an unexpected response: ${trimmed.slice(0, 200)}`);
  }

  const last = dataLines[dataLines.length - 1];
  return JSON.parse(last) as JsonRpcResponse;
}

function extractToolPayload(result: unknown): unknown {
  if (!result || typeof result !== "object") return result;

  const toolResult = result as McpToolResult;
  if (toolResult.isError) {
    const text = toolResult.content
      ?.filter((item): item is McpTextContent => item.type === "text")
      .map((item) => item.text)
      .join("\n");
    throw new HikigaiApiError(text || "IDEXX MCP tool returned an error");
  }

  if (toolResult.structuredContent !== undefined) {
    return toolResult.structuredContent;
  }

  const textParts =
    toolResult.content
      ?.filter((item): item is McpTextContent => item.type === "text")
      .map((item) => item.text)
      .filter(Boolean) ?? [];

  if (textParts.length === 1) {
    const only = textParts[0].trim();
    try {
      return JSON.parse(only);
    } catch {
      return only;
    }
  }

  if (textParts.length > 1) {
    return textParts.join("\n");
  }

  return result;
}

async function mcpRequest(
  url: string,
  body: JsonRpcRequest | Omit<JsonRpcRequest, "id">,
  sessionId?: string | null,
): Promise<{ response: JsonRpcResponse | null; sessionId: string | null }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (sessionId) headers["Mcp-Session-Id"] = sessionId;

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const nextSession = response.headers.get("mcp-session-id") ?? sessionId ?? null;
  const raw = await response.text();

  if (!response.ok) {
    throw new HikigaiApiError(
      `IDEXX MCP request failed (${response.status}): ${raw.slice(0, 200) || response.statusText}`,
      response.status,
      raw,
    );
  }

  // Notifications may return 202/204 with empty body
  if (!raw.trim()) {
    return { response: null, sessionId: nextSession };
  }

  const parsed = parseSseOrJson(raw);
  if (parsed.error) {
    throw new HikigaiApiError(
      parsed.error.message || "IDEXX MCP JSON-RPC error",
      response.status,
      parsed.error,
    );
  }

  return { response: parsed, sessionId: nextSession };
}

/** Call a tool on the IDEXX MCP server over Streamable HTTP. */
export async function callIdexxMcpTool(
  toolName: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const url = buildMcpUrl();

  const { sessionId: initializedSession } = await mcpRequest(url, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "clinic-admin", version: "0.1.0" },
    },
  });

  await mcpRequest(
    url,
    {
      jsonrpc: "2.0",
      method: "notifications/initialized",
      params: {},
    } as Omit<JsonRpcRequest, "id">,
    initializedSession,
  );

  const { response } = await mcpRequest(
    url,
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: {
        name: toolName,
        arguments: args,
      },
    },
    initializedSession,
  );

  if (!response) {
    throw new HikigaiApiError(`IDEXX MCP tool "${toolName}" returned no result`);
  }

  return extractToolPayload(response.result);
}

export async function getDoctors(siteId: number): Promise<unknown> {
  return callIdexxMcpTool("get_doctors", { site_id: siteId });
}

export async function getAppointmentsForToday(
  siteId: number,
  date?: string,
): Promise<unknown> {
  const args: Record<string, unknown> = { site_id: siteId };
  if (date) args.date = date;
  return callIdexxMcpTool("get_appointments_for_today", args);
}
