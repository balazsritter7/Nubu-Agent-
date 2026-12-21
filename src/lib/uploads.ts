import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_UPLOADS_PER_LEAD = 10;

const ALLOWED: Array<{ mime: string; test: (buf: Buffer) => boolean }> = [
  {
    mime: "application/pdf",
    test: (buf) => buf.subarray(0, 4).toString("utf8") === "%PDF",
  },
  {
    mime: "image/jpeg",
    test: (buf) => buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  {
    mime: "image/png",
    test: (buf) =>
      buf.length > 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47,
  },
  {
    mime: "image/webp",
    test: (buf) =>
      buf.length > 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP",
  },
];

export type ValidatedUpload = {
  originalName: string;
  storedName: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  content: Buffer;
};

export function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^\w.\- ()áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/g, "_");
  return base.slice(0, 120) || "feltoltes";
}

export function validateUpload(originalName: string, content: Buffer): ValidatedUpload {
  if (content.byteLength === 0) {
    throw new Error("A fájl üres.");
  }
  if (content.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("A fájl nagyobb a megengedett 8 MB-nál.");
  }
  const matched = ALLOWED.find((item) => item.test(content));
  if (!matched) {
    throw new Error("Csak PDF, JPG, PNG vagy WEBP fájl tölthető fel.");
  }
  const storedName = `${randomUUID()}${extensionFor(matched.mime)}`;
  return {
    originalName: sanitizeFilename(originalName),
    storedName,
    mimeType: matched.mime,
    byteSize: content.byteLength,
    sha256: createHash("sha256").update(content).digest("hex"),
    content,
  };
}

function extensionFor(mime: string): string {
  if (mime === "application/pdf") return ".pdf";
  if (mime === "image/jpeg") return ".jpg";
  if (mime === "image/png") return ".png";
  return ".webp";
}

export async function persistUploadOnDisk(
  leadId: string,
  storedName: string,
  content: Buffer,
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]+$/.test(leadId) || !/^[a-zA-Z0-9._-]+$/.test(storedName)) {
    throw new Error("Érvénytelen tárolási azonosító.");
  }
  const dir = path.join(process.cwd(), "data", "uploads", leadId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, storedName), content);
}
