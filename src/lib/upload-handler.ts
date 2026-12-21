import { newId } from "./ids";
import { countUploads, insertUpload, logActivity, rescoreLead } from "./leads";
import { MAX_UPLOADS_PER_LEAD, persistUploadOnDisk, validateUpload } from "./uploads";

export async function storeLeadUpload(leadId: string, file: File): Promise<{ id: string; name: string }> {
  const count = await countUploads(leadId);
  if (count >= MAX_UPLOADS_PER_LEAD) {
    throw new Error("Ehhez a leadhez már elérte a feltölthető fájlok számát.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const valid = validateUpload(file.name || "feltoltes", buffer);
  const id = newId("upl");
  await insertUpload({
    id,
    leadId,
    originalName: valid.originalName,
    storedName: valid.storedName,
    mimeType: valid.mimeType,
    byteSize: valid.byteSize,
    sha256: valid.sha256,
    content: valid.content,
  });
  await persistUploadOnDisk(leadId, valid.storedName, valid.content).catch(() => undefined);
  await logActivity(leadId, "upload", "Fájl érkezett a Projekthez.", {
    name: valid.originalName,
    mimeType: valid.mimeType,
    byteSize: valid.byteSize,
  });
  await rescoreLead(leadId);
  return { id, name: valid.originalName };
}
