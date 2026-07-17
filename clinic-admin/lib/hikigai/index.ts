export {
  getHikigaiConfig,
  getBadgesConfig,
  isHikigaiConfigured,
  isBadgesConfigured,
  isIdentityConfigured,
} from "./config";
export { invokeAgent } from "./client";
export { buildIdexxMcpConnector, IDEXX_MCP_CONNECTOR_NAME } from "./connectors";
export {
  callIdexxMcpTool,
  getAppointmentsForToday,
  getDoctors,
} from "./idexx-mcp";
export { HikigaiApiError } from "./errors";
export {
  getAccessToken,
  getBadgesAccessToken,
  clearAccessTokenCache,
  clearBadgesAccessTokenCache,
} from "./auth";
export {
  issueQrBadge,
  listIdentityUsers,
  listIdentityUsersWithBadges,
  signupIdentityUser,
} from "./identity";
export {
  deriveQrBadgeInfo,
  listEndUserCredentials,
  revokeEndUserCredential,
} from "./credentials";
export {
  fetchClinicAppointments,
  fetchClinicDoctors,
  mapIdexxAppointmentsToVisits,
} from "./appointments";
export type {
  IdentityUser,
  IdentityUserWithBadge,
  IssueQrBadgeResponse,
  SignupIdentityUserRequest,
  SignupIdentityUserResponse,
} from "./identity";
export type { EndUserCredential, QrBadgeInfo } from "./credentials";
export type {
  ClinicalDecisionSupportInput,
  ClinicalDecisionSupportOutput,
  HikigaiInvokeResponse,
  InvokeAgentOptions,
} from "./types";
