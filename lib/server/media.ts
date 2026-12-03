import "server-only";
import { query } from "./db";

/** Validated uploads stored in Postgres. Images are public; papers are private to their owner and admins. */

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const PAPER_TYPES = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"] as const;
export const MAX_IMAGE = 2_000_000;
export const MAX_PAPER = 4_000_000;

function sniff(buf: Buffer): string | null {
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return null;
}

export type UploadResult = { ok: true; id: string } | { ok: false; error: string };

/** Checks the real file type (magic bytes, not the name or browser-supplied type) and size, then stores it. */
export async function storeUpload(file: File, opts: { kind: "image" | "paper"; ownerUserId?: string | null; isPublic: boolean }): Promise<UploadResult> {
  const max = opts.kind === "image" ? MAX_IMAGE : MAX_PAPER;
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) return { ok: false, error: "Choose a file to upload." };
  if (file.size > max) return { ok: false, error: `The file is too large. The limit is ${Math.round(max / 1_000_000)} MB.` };
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniff(buf);
  const allowed: readonly string[] = opts.kind === "image" ? IMAGE_TYPES : PAPER_TYPES;
  if (!mime || !allowed.includes(mime)) {
    return { ok: false, error: opts.kind === "image" ? "Upload a PNG, JPG or WebP image." : "Upload a PDF or Word (.docx) file." };
  }
  const name = (file.name || "file").replace(/[^\w.\- ]+/g, "_").slice(0, 120);
  const rows = await query<{ id: string }>(
    "insert into media (filename, mime, size, data, is_public, owner_user_id) values ($1,$2,$3,$4,$5,$6) returning id",
    [name, mime, buf.length, buf, opts.isPublic, opts.ownerUserId ?? null],
  );
  return { ok: true, id: rows[0].id };
}

export async function getMedia(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const rows = await query<{ filename: string; mime: string; data: Buffer; is_public: boolean; owner_user_id: string | null }>(
    "select filename, mime, data, is_public, owner_user_id from media where id = $1",
    [id],
  );
  return rows[0] ?? null;
}
