export const LEAD_STATUSES = [
  "waiting",
  "qualifying",
  "qualified",
  "prequalified",
  "quote_approved",
  "booked",
  "notified",
  "archived",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const STATUS_LABEL: Record<LeadStatus, string> = {
  waiting: "Várakozás érdeklődőre",
  qualifying: "Előminősítés alatt",
  qualified: "Minősített érdeklődő",
  prequalified: "Előminősítve",
  quote_approved: "Ajánlat jóváhagyva",
  booked: "Konzultáció lefoglalva",
  notified: "Márkó értesítve",
  archived: "Archivált",
};

export const OWNER_PIPELINE_LABEL: Record<LeadStatus, string> = {
  waiting: "Új",
  qualifying: "Előminősítés alatt",
  qualified: "Minősített",
  prequalified: "Előminősítve",
  quote_approved: "Ajánlat jóváhagyva",
  booked: "Konzultáció lefoglalva",
  notified: "Márkó értesítve",
  archived: "Archivált",
};

export type QualificationSettings = {
  budgetFloorHuf: number | null;
  serviceArea: string;
  minLeadTimeDays: number | null;
  notifyEmail: string;
  notifyWebhookUrl: string;
};

export type LeadRecord = {
  id: string;
  source: string;
  environment: string;
  status: LeadStatus;
  isSample: boolean;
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
  createdAt: string;
  updatedAt: string;
};

export type MessageRecord = {
  id: string;
  leadId: string;
  role: "assistant" | "user" | "system";
  body: string;
  createdAt: string;
};

export type UploadRecord = {
  id: string;
  leadId: string;
  originalName: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
};

export type ActivityRecord = {
  id: string;
  leadId: string | null;
  kind: string;
  message: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

export type NotificationRecord = {
  id: string;
  leadId: string;
  channel: string;
  target: string;
  status: string;
  detail: string;
  createdAt: string;
};

export type ProjectSheet = {
  status: string;
  name: string;
  phone: string;
  email: string;
  contact: string;
  furnitureType: string;
  location: string;
  projectSize: string;
  schedule: string;
  plans: string;
  budgetRange: string;
  frontMaterial: string;
};
