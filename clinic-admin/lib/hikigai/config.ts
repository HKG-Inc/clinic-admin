const DEFAULT_PLATFORM_URL = "https://hikigaiplatform.io";
const DEFAULT_API_BASE = "https://backend.hikigaiplatform.io";
const DEFAULT_APPOINTMENTS_AGENT_SLUG = "clinic-agent";
const DEFAULT_TIMEOUT_SEC = 300;

function resolvePlatformUrl(): string {
  const platform = process.env.HIKIGAI_PLATFORM_URL?.trim();
  return (platform || DEFAULT_PLATFORM_URL).replace(/\/$/, "");
}

function resolveApiBaseUrl(): string {
  const explicit = process.env.HIKIGAI_API_BASE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");

  const platform = process.env.HIKIGAI_PLATFORM_URL?.trim();
  if (platform?.includes("hikigaiplatform.io")) {
    return DEFAULT_API_BASE;
  }
  if (platform) return platform.replace(/\/$/, "");

  return DEFAULT_API_BASE;
}

function resolveIdexxMcpUrl(projectId: string): string {
  const explicit = process.env.HIKIGAI_IDEXX_MCP_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");

  // Host segment matches the Hikigai project that owns the connector
  // (Marketplace: https://idexx-mcp-server-<shortId>.connectors.hikigaiplatform.io/mcp/).
  const shortId = projectId.split("-")[0];
  return `https://idexx-mcp-server-${shortId}.connectors.hikigaiplatform.io/mcp`;
}

function resolveAppointmentsAgentSlug(): string {
  return (
    process.env.HIKIGAI_APPOINTMENTS_AGENT_SLUG?.trim() || DEFAULT_APPOINTMENTS_AGENT_SLUG
  );
}

/** Main platform credentials — appointments, agents, IDEXX connector, etc. */
export function getHikigaiConfig() {
  const apiKey = process.env.HIKIGAI_API_KEY?.trim();
  const projectId = process.env.HIKIGAI_PROJECT_ID?.trim();

  if (!apiKey) {
    throw new Error("HIKIGAI_API_KEY is not configured");
  }
  if (!projectId) {
    throw new Error("HIKIGAI_PROJECT_ID is not configured");
  }

  return {
    apiKey,
    projectId,
    appointmentsAgentSlug: resolveAppointmentsAgentSlug(),
    idexxMcpUrl: resolveIdexxMcpUrl(projectId),
    idexxApiKey: process.env.HIKIGAI_IDEXX_API_KEY?.trim() || apiKey,
    idexxProjectId: process.env.HIKIGAI_IDEXX_PROJECT_ID?.trim() || projectId,
    platformUrl: resolvePlatformUrl(),
    apiBaseUrl: resolveApiBaseUrl(),
    defaultTimeoutSec: Number(process.env.HIKIGAI_DEFAULT_TIMEOUT_SEC ?? DEFAULT_TIMEOUT_SEC),
  } as const;
}

export interface BadgesConfig {
  apiKey: string;
  projectId: string;
  appId: string;
  platformUrl: string;
  apiBaseUrl: string;
}

/** QR badge / Identity API credentials — separate project and app from the main platform. */
export function getBadgesConfig(): BadgesConfig {
  const apiKey = process.env.HIKIGAI_BADGES_API_KEY?.trim();
  const projectId = process.env.HIKIGAI_BADGES_PROJECT_ID?.trim();
  const appId = process.env.HIKIGAI_BADGES_APP_ID?.trim();

  if (!apiKey) {
    throw new Error("HIKIGAI_BADGES_API_KEY is not configured");
  }
  if (!projectId) {
    throw new Error("HIKIGAI_BADGES_PROJECT_ID is not configured");
  }
  if (!appId) {
    throw new Error("HIKIGAI_BADGES_APP_ID is not configured");
  }

  return {
    apiKey,
    projectId,
    appId,
    platformUrl: resolvePlatformUrl(),
    apiBaseUrl: resolveApiBaseUrl(),
  };
}

export function isHikigaiConfigured(): boolean {
  return Boolean(
    process.env.HIKIGAI_API_KEY?.trim() && process.env.HIKIGAI_PROJECT_ID?.trim(),
  );
}

export function isBadgesConfigured(): boolean {
  return Boolean(
    process.env.HIKIGAI_BADGES_API_KEY?.trim() &&
      process.env.HIKIGAI_BADGES_PROJECT_ID?.trim() &&
      process.env.HIKIGAI_BADGES_APP_ID?.trim(),
  );
}

/** @deprecated Use isBadgesConfigured */
export function isIdentityConfigured(): boolean {
  return isBadgesConfigured();
}
