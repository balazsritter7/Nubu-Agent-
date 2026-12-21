export const OWNER_NAME = "Vadász Márkó";
export const OWNER_PHONE = "+36 30 695 1205";
export const CONSULT_LOCATION = "Online / Telefonos konzultáció (+36 30 695 1205)";
export const CONSULT_TITLE = "NUBUT Furniture konzultáció - Vadász Márkó";

export type ConsultationInput = {
  name: string;
  furnitureType: string;
  location: string;
  phone: string;
  email: string;
  date: string;
  time: string;
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function parseLocal(date: string, time: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute, 0);
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function compactStamp(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function isoLocal(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function utcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

export function consultationDetails(input: ConsultationInput): string {
  return [
    `Érdeklődő: ${input.name}`,
    `Telefonszám: ${input.phone}`,
    `E-mail cím: ${input.email}`,
    `Bútor típusa: ${input.furnitureType}`,
    `Helyszín: ${input.location}`,
    `Kapcsolattartó: ${OWNER_NAME}, ${OWNER_PHONE}`,
  ].join("\n");
}

export function googleCalendarUrl(input: ConsultationInput): string {
  const start = parseLocal(input.date, input.time);
  const end = addMinutes(start, 30);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: CONSULT_TITLE,
    dates: `${compactStamp(start)}/${compactStamp(end)}`,
    ctz: "Europe/Budapest",
    details: consultationDetails(input),
    location: CONSULT_LOCATION,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function outlookCalendarUrl(input: ConsultationInput): string {
  const start = parseLocal(input.date, input.time);
  const end = addMinutes(start, 30);
  const params = new URLSearchParams({
    subject: CONSULT_TITLE,
    startdt: isoLocal(start),
    enddt: isoLocal(end),
    body: consultationDetails(input),
    location: CONSULT_LOCATION,
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function icsEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function buildConsultationIcs(input: ConsultationInput, now = new Date()): string {
  const start = parseLocal(input.date, input.time);
  const end = addMinutes(start, 30);
  const uid = `nubut-${input.date}-${input.time.replace(":", "")}@nubut.hu`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NUBUT Furniture//Konzultacio//HU",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Budapest",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART;TZID=Europe/Budapest:${compactStamp(start)}`,
    `DTEND;TZID=Europe/Budapest:${compactStamp(end)}`,
    `SUMMARY:${icsEscape(CONSULT_TITLE)}`,
    `DESCRIPTION:${icsEscape(consultationDetails(input))}`,
    `LOCATION:${icsEscape(CONSULT_LOCATION)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function formatConsultationLong(date: string, time: string): string {
  const parsed = parseLocal(date, time);
  const day = new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(parsed);
  return `${day} · ${time}`;
}

export function formatConsultationShort(date: string, time: string): string {
  const parsed = parseLocal(date, time);
  const day = new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
  return `${day} ${time}`;
}
