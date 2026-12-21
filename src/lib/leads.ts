import { sql } from "./db";
import { newId } from "./ids";
import { DEFAULT_SETTINGS, qualifyLead } from "./qualification";
import { sheetFromLead } from "./sheet";
import type {
  ActivityRecord,
  LeadRecord,
  LeadStatus,
  MessageRecord,
  NotificationRecord,
  QualificationSettings,
  UploadRecord,
} from "./types";
import { LEAD_STATUSES } from "./types";

type LeadRow = {
  id: string;
  source: string;
  environment: string;
  status: LeadStatus;
  is_sample: boolean;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  furniture_type: string | null;
  location: string | null;
  project_size: string | null;
  schedule: string | null;
  plans_note: string | null;
  budget_range: string | null;
  budget_min_huf: string | number | null;
  budget_max_huf: string | number | null;
  front_material: string | null;
  notes: string | null;
  current_step: number;
  qualification_score: number;
  qualification_reasons: string[] | string;
  qualified: boolean;
  inbound_note: string | null;
  created_at: string | Date;
  updated_at: string | Date;
  access_token_hash?: string;
};

function asIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function asNumber(value: string | number | null): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function asReasons(value: string[] | string): string[] {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function mapLead(row: LeadRow): LeadRecord {
  return {
    id: row.id,
    source: row.source,
    environment: row.environment,
    status: row.status,
    isSample: Boolean(row.is_sample),
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    furnitureType: row.furniture_type,
    location: row.location,
    projectSize: row.project_size,
    schedule: row.schedule,
    plansNote: row.plans_note,
    budgetRange: row.budget_range,
    budgetMinHuf: asNumber(row.budget_min_huf),
    budgetMaxHuf: asNumber(row.budget_max_huf),
    frontMaterial: row.front_material,
    notes: row.notes,
    currentStep: Number(row.current_step),
    qualificationScore: Number(row.qualification_score),
    qualificationReasons: asReasons(row.qualification_reasons),
    qualified: Boolean(row.qualified),
    inboundNote: row.inbound_note,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
  };
}

export async function getSettings(): Promise<QualificationSettings> {
  const rows = await sql<{ value: QualificationSettings | string }>(
    "select value from settings where key = $1",
    ["qualification"],
  );
  if (rows.length === 0) return DEFAULT_SETTINGS;
  const value = rows[0].value;
  const parsed = typeof value === "string" ? (JSON.parse(value) as QualificationSettings) : value;
  return { ...DEFAULT_SETTINGS, ...parsed };
}

export async function saveSettings(settings: QualificationSettings): Promise<QualificationSettings> {
  const next = { ...DEFAULT_SETTINGS, ...settings };
  await sql(
    `insert into settings (key, value, updated_at)
     values ($1, $2::jsonb, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    ["qualification", JSON.stringify(next)],
  );
  await logActivity(null, "settings", "A minősítési szabályok frissültek.", next);
  return next;
}

export async function logActivity(
  leadId: string | null,
  kind: string,
  message: string,
  payload: unknown = {},
): Promise<void> {
  await sql(
    `insert into activity_log (id, lead_id, kind, message, payload)
     values ($1, $2, $3, $4, $5::jsonb)`,
    [newId("act"), leadId, kind, message, JSON.stringify(payload)],
  );
}

export async function insertLead(input: {
  id: string;
  accessTokenHash: string;
  source: string;
  environment: string;
  status: LeadStatus;
  inboundNote: string;
  isSample?: boolean;
}): Promise<LeadRecord> {
  await sql(
    `insert into leads (
      id, access_token_hash, source, environment, status, is_sample, inbound_note, current_step
    ) values ($1, $2, $3, $4, $5, $6, $7, 0)`,
    [
      input.id,
      input.accessTokenHash,
      input.source,
      input.environment,
      input.status,
      input.isSample ?? false,
      input.inboundNote,
    ],
  );
  const lead = await getLead(input.id);
  if (!lead) throw new Error("A lead mentése sikertelen.");
  return lead;
}

export async function getLead(id: string): Promise<LeadRecord | null> {
  const rows = await sql<LeadRow>("select * from leads where id = $1", [id]);
  return rows[0] ? mapLead(rows[0]) : null;
}

export async function getLeadTokenHash(id: string): Promise<string | null> {
  const rows = await sql<{ access_token_hash: string }>(
    "select access_token_hash from leads where id = $1",
    [id],
  );
  return rows[0]?.access_token_hash ?? null;
}

export async function listLeads(filters: {
  q?: string;
  status?: string;
  environment?: string;
}): Promise<LeadRecord[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (filters.environment) {
    params.push(filters.environment);
    clauses.push(`environment = $${params.length}`);
  }
  if (filters.status && LEAD_STATUSES.includes(filters.status as LeadStatus)) {
    params.push(filters.status);
    clauses.push(`status = $${params.length}`);
  }
  if (filters.q?.trim()) {
    params.push(`%${filters.q.trim().toLowerCase()}%`);
    clauses.push(
      `(lower(coalesce(contact_name, '')) like $${params.length}
        or lower(coalesce(contact_email, '')) like $${params.length}
        or lower(coalesce(location, '')) like $${params.length}
        or lower(coalesce(furniture_type, '')) like $${params.length}
        or lower(id) like $${params.length})`,
    );
  }
  const where = clauses.length > 0 ? `where ${clauses.join(" and ")}` : "";
  const rows = await sql<LeadRow>(
    `select * from leads ${where} order by created_at desc`,
    params,
  );
  return rows.map(mapLead);
}

export async function updateLeadFields(
  id: string,
  fields: Partial<{
    status: LeadStatus;
    contactName: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    furnitureType: string | null;
    location: string | null;
    projectSize: string | null;
    schedule: string | null;
    plansNote: string | null;
    budgetRange: string | null;
    budgetMinHuf: number | null;
    budgetMaxHuf: number | null;
    frontMaterial: string | null;
    notes: string | null;
    currentStep: number;
    qualificationScore: number;
    qualificationReasons: string[];
    qualified: boolean;
    inboundNote: string | null;
  }>,
): Promise<LeadRecord> {
  const map: Record<string, unknown> = {
    status: fields.status,
    contact_name: fields.contactName,
    contact_email: fields.contactEmail,
    contact_phone: fields.contactPhone,
    furniture_type: fields.furnitureType,
    location: fields.location,
    project_size: fields.projectSize,
    schedule: fields.schedule,
    plans_note: fields.plansNote,
    budget_range: fields.budgetRange,
    budget_min_huf: fields.budgetMinHuf,
    budget_max_huf: fields.budgetMaxHuf,
    front_material: fields.frontMaterial,
    notes: fields.notes,
    current_step: fields.currentStep,
    qualification_score: fields.qualificationScore,
    qualification_reasons:
      fields.qualificationReasons === undefined
        ? undefined
        : JSON.stringify(fields.qualificationReasons),
    qualified: fields.qualified,
    inbound_note: fields.inboundNote,
  };
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [column, value] of Object.entries(map)) {
    if (value === undefined) continue;
    params.push(value);
    const cast = column === "qualification_reasons" ? "::jsonb" : "";
    sets.push(`${column} = $${params.length}${cast}`);
  }
  params.push(id);
  await sql(
    `update leads set ${sets.join(", ")}, updated_at = now() where id = $${params.length}`,
    params,
  );
  const lead = await getLead(id);
  if (!lead) throw new Error("A lead nem található.");
  return lead;
}

export async function addMessage(
  leadId: string,
  role: MessageRecord["role"],
  body: string,
): Promise<void> {
  await sql(
    "insert into messages (id, lead_id, role, body) values ($1, $2, $3, $4)",
    [newId("msg"), leadId, role, body],
  );
}

export async function listMessages(leadId: string): Promise<MessageRecord[]> {
  const rows = await sql<{
    id: string;
    lead_id: string;
    role: MessageRecord["role"];
    body: string;
    created_at: string | Date;
  }>("select * from messages where lead_id = $1 order by created_at asc", [leadId]);
  return rows.map((row) => ({
    id: row.id,
    leadId: row.lead_id,
    role: row.role,
    body: row.body,
    createdAt: asIso(row.created_at),
  }));
}

export async function listUploads(leadId: string): Promise<UploadRecord[]> {
  const rows = await sql<{
    id: string;
    lead_id: string;
    original_name: string;
    mime_type: string;
    byte_size: number;
    created_at: string | Date;
  }>(
    `select id, lead_id, original_name, mime_type, byte_size, created_at
     from uploads where lead_id = $1 order by created_at asc`,
    [leadId],
  );
  return rows.map((row) => ({
    id: row.id,
    leadId: row.lead_id,
    originalName: row.original_name,
    mimeType: row.mime_type,
    byteSize: Number(row.byte_size),
    createdAt: asIso(row.created_at),
  }));
}

export async function countUploads(leadId: string): Promise<number> {
  const rows = await sql<{ count: string | number }>(
    "select count(*)::int as count from uploads where lead_id = $1",
    [leadId],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function getUploadContent(leadId: string, uploadId: string) {
  const rows = await sql<{
    original_name: string;
    mime_type: string;
    content: Buffer | Uint8Array;
  }>(
    "select original_name, mime_type, content from uploads where id = $1 and lead_id = $2",
    [uploadId, leadId],
  );
  return rows[0] ?? null;
}

export async function insertUpload(input: {
  id: string;
  leadId: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  content: Buffer;
}): Promise<void> {
  await sql(
    `insert into uploads (
      id, lead_id, original_name, stored_name, mime_type, byte_size, sha256, content
    ) values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      input.id,
      input.leadId,
      input.originalName,
      input.storedName,
      input.mimeType,
      input.byteSize,
      input.sha256,
      input.content,
    ],
  );
}

export async function listActivity(leadId?: string): Promise<ActivityRecord[]> {
  const rows = leadId
    ? await sql<{
        id: string;
        lead_id: string | null;
        kind: string;
        message: string;
        payload: Record<string, unknown> | string;
        created_at: string | Date;
      }>(
        "select * from activity_log where lead_id = $1 order by created_at desc limit 200",
        [leadId],
      )
    : await sql<{
        id: string;
        lead_id: string | null;
        kind: string;
        message: string;
        payload: Record<string, unknown> | string;
        created_at: string | Date;
      }>("select * from activity_log order by created_at desc limit 200");
  return rows.map((row) => ({
    id: row.id,
    leadId: row.lead_id,
    kind: row.kind,
    message: row.message,
    payload:
      typeof row.payload === "string"
        ? (JSON.parse(row.payload) as Record<string, unknown>)
        : row.payload,
    createdAt: asIso(row.created_at),
  }));
}

export async function listNotifications(leadId?: string): Promise<NotificationRecord[]> {
  const rows = leadId
    ? await sql<{
        id: string;
        lead_id: string;
        channel: string;
        target: string;
        status: string;
        detail: string;
        created_at: string | Date;
      }>(
        "select * from notification_log where lead_id = $1 order by created_at desc",
        [leadId],
      )
    : await sql<{
        id: string;
        lead_id: string;
        channel: string;
        target: string;
        status: string;
        detail: string;
        created_at: string | Date;
      }>("select * from notification_log order by created_at desc limit 200");
  return rows.map((row) => ({
    id: row.id,
    leadId: row.lead_id,
    channel: row.channel,
    target: row.target,
    status: row.status,
    detail: row.detail,
    createdAt: asIso(row.created_at),
  }));
}

export async function rescoreLead(leadId: string): Promise<LeadRecord> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  const settings = await getSettings();
  const uploadCount = await countUploads(leadId);
  const result = qualifyLead(lead, settings, uploadCount);
  const progressed =
    lead.status === "prequalified" ||
    lead.status === "quote_approved" ||
    lead.status === "booked" ||
    lead.status === "notified";
  const nextStatus: LeadStatus =
    lead.status === "archived"
      ? "archived"
      : progressed
        ? lead.status
        : lead.currentStep >= 11
          ? result.qualified
            ? "qualified"
            : "qualifying"
          : lead.status === "waiting"
            ? "waiting"
            : lead.currentStep > 0
              ? "qualifying"
              : lead.status;
  return updateLeadFields(leadId, {
    qualificationScore: result.score,
    qualificationReasons: result.reasons,
    qualified: result.qualified,
    status: nextStatus,
  });
}

export async function leadDetail(id: string) {
  const lead = await getLead(id);
  if (!lead) return null;
  const [messages, uploads, activity, notifications] = await Promise.all([
    listMessages(id),
    listUploads(id),
    listActivity(id),
    listNotifications(id),
  ]);
  return {
    lead,
    sheet: sheetFromLead(lead, uploads.length, uploads),
    messages,
    uploads,
    activity,
    notifications,
  };
}
