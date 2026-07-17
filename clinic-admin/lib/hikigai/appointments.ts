import type { Visit } from "@/lib/types";
import { HikigaiApiError } from "./errors";
import { getAppointmentsForToday, getDoctors } from "./idexx-mcp";

/** IDEXX site ID for appointment lookups. */
const IDEXX_SITE_ID = 1;

interface IdexxAppointment {
  pimsId?: string;
  pimsIdentifier?: string;
  client?: {
    firstName?: string;
    lastName?: string;
    displayName?: string;
  };
  patient?: {
    name?: string;
    speciesPimsDescription?: string;
    breedPimsDescription?: string;
  };
  resource?: {
    firstName?: string;
    lastName?: string;
    title?: string;
  };
  reason?: {
    name?: string;
    description?: string;
  };
  notes?: string;
  startTime?: string;
  startTimeUtc?: string;
}

interface IdexxAppointmentsPayload {
  response?: IdexxAppointment[];
}

function parseJsonString<T>(raw: string | undefined | null): T | null {
  if (!raw?.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function formatAppointmentTime(iso?: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatOwnerName(client?: IdexxAppointment["client"]): string {
  if (!client) return "—";
  if (client.displayName?.trim()) return client.displayName.trim();
  const name = [client.firstName, client.lastName].filter(Boolean).join(" ").trim();
  return name || "—";
}

function formatVeterinarian(resource?: IdexxAppointment["resource"]): string {
  if (!resource) return "—";
  const name = [resource.title, resource.firstName, resource.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || "—";
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function normalizeAppointmentsPayload(payload: unknown): IdexxAppointment[] {
  if (!payload) return [];

  if (typeof payload === "string") {
    const parsed = parseJsonString<IdexxAppointmentsPayload | IdexxAppointment[]>(payload);
    return normalizeAppointmentsPayload(parsed);
  }

  if (Array.isArray(payload)) {
    return payload as IdexxAppointment[];
  }

  if (typeof payload === "object") {
    const record = payload as Record<string, unknown>;

    // Same shape previously returned via clinic-agent: { response: [...] }
    if (Array.isArray(record.response)) {
      return record.response as IdexxAppointment[];
    }

    // Some MCP wrappers nest under data / appointments / result
    const nested = record.data ?? record.appointments ?? record.result;
    if (nested !== undefined) {
      return normalizeAppointmentsPayload(nested);
    }

    // Agent-era field that may still appear as a JSON string
    if (typeof record.appointments_for_today === "string") {
      return normalizeAppointmentsPayload(record.appointments_for_today);
    }
  }

  throw new HikigaiApiError(
    `Unexpected get_appointments_for_today payload: ${JSON.stringify(payload).slice(0, 200)}`,
  );
}

export function mapIdexxAppointmentsToVisits(appointments: IdexxAppointment[]): Visit[] {
  return appointments.map((apt, index) => ({
    id: apt.pimsId ?? apt.pimsIdentifier ?? `apt-${index}`,
    petName: apt.patient?.name?.trim() || "—",
    ownerName: formatOwnerName(apt.client),
    species: apt.patient?.speciesPimsDescription?.trim() || "—",
    breed: apt.patient?.breedPimsDescription?.trim() || "—",
    veterinarian: formatVeterinarian(apt.resource),
    reason: apt.reason?.name?.trim() || apt.notes?.trim() || "—",
    time: formatAppointmentTime(apt.startTime ?? apt.startTimeUtc),
  }));
}

/** Fetch today's clinic appointments via IDEXX MCP `get_appointments_for_today`. */
export async function fetchClinicAppointments(date?: string): Promise<Visit[]> {
  const payload = await getAppointmentsForToday(IDEXX_SITE_ID, date ?? todayIsoDate());
  const appointments = normalizeAppointmentsPayload(payload);
  return mapIdexxAppointmentsToVisits(appointments);
}

/** Fetch doctors via IDEXX MCP `get_doctors`. */
export async function fetchClinicDoctors(siteId: number = IDEXX_SITE_ID): Promise<unknown> {
  return getDoctors(siteId);
}
