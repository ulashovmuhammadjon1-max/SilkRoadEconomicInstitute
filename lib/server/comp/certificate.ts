import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { AWARD_LABEL } from "@/lib/comp/ui";
import { query } from "../db";
import { getSettings } from "./core";

type Cert = { id: string; award: keyof typeof AWARD_LABEL; number: string; issued_at: Date; full_name: string; team: string };

const NAVY = rgb(0.118, 0.102, 0.302);
const ORANGE = rgb(1, 0.478, 0.102);
const GOLD = rgb(0.72, 0.56, 0.22);
const MUTED = rgb(0.36, 0.35, 0.47);

/** Standard PDF fonts cover Western European characters; map common extras (e.g. Uzbek ʻ) and drop the rest. */
function clean(s: string) {
  return s
    .replace(/[ʻʼ‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .normalize("NFC")
    .replace(/[^\x20-\x7E -ÿ]/g, "");
}

function centered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = NAVY) {
  const t = clean(text);
  const w = font.widthOfTextAtSize(t, size);
  page.drawText(t, { x: (page.getWidth() - w) / 2, y, size, font, color });
}

function fit(font: PDFFont, text: string, max: number, size: number) {
  let s = size;
  while (s > 14 && font.widthOfTextAtSize(clean(text), s) > max) s -= 1;
  return s;
}

export async function buildCertificates(ids: string[] | "all") {
  const settings = await getSettings();
  const certs = await query<Cert>(
    `select c.id, c.award, c.number, c.issued_at, m.full_name, t.name team
       from comp_certificates c join comp_members m on m.id = c.member_id join comp_teams t on t.id = m.team_id
      ${ids === "all" ? "" : "where c.id = any($1::uuid[])"}
      order by c.award, t.name, m.position`,
    ids === "all" ? [] : [ids],
  );
  const founders = await query<{ name: string; title: string; mime: string | null; data: Buffer | null }>(
    `select p.name, p.title, i.mime, i.data from comp_people p left join comp_images i on i.id = p.signature_id where p.kind = 'founder' and p.signature_id is not null order by p.sort, p.created_at limit 3`,
  );

  const pdf = await PDFDocument.create();
  pdf.setTitle(`${settings.name} certificates`);
  pdf.setAuthor("Silk Road Economic Institute");
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const sigs: (PDFImage | null)[] = [];
  for (const f of founders) {
    if (!f.data) sigs.push(null);
    else sigs.push(f.mime === "image/png" ? await pdf.embedPng(f.data) : await pdf.embedJpg(f.data));
  }

  for (const c of certs) {
    const page = pdf.addPage([842, 595]); // A4 landscape
    const W = page.getWidth(), H = page.getHeight();
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 0.985, 0.955) });
    page.drawRectangle({ x: 22, y: 22, width: W - 44, height: H - 44, borderColor: NAVY, borderWidth: 2.5 });
    page.drawRectangle({ x: 32, y: 32, width: W - 64, height: H - 64, borderColor: GOLD, borderWidth: 0.8 });
    page.drawRectangle({ x: 32, y: H - 40, width: W - 64, height: 8, color: c.award === "participation" ? NAVY : ORANGE });

    centered(page, "SILK ROAD ECONOMIC INSTITUTE", H - 92, sansBold, 11, MUTED);
    centered(page, settings.name, H - 122, serifBold, fit(serifBold, settings.name, W - 160, 26));
    const heading = c.award === "participation" ? "Certificate of Participation" : `Certificate of Achievement`;
    centered(page, heading, H - 178, serifItalic, 34);
    if (c.award !== "participation") centered(page, AWARD_LABEL[c.award].toUpperCase(), H - 210, sansBold, 15, ORANGE);
    centered(page, "This certificate is presented to", H - 252, serif, 14, MUTED);
    centered(page, c.full_name, H - 300, serifBold, fit(serifBold, c.full_name, W - 200, 40));
    page.drawLine({ start: { x: W / 2 - 200, y: H - 312 }, end: { x: W / 2 + 200, y: H - 312 }, thickness: 0.8, color: GOLD });
    const line =
      c.award === "participation"
        ? `member of team "${c.team}", for taking part in three rounds of economic case analysis and policy design`
        : `member of team "${c.team}", awarded ${AWARD_LABEL[c.award]} for outstanding economic analysis and policy recommendations`;
    centered(page, line, H - 340, serif, fit(serif, line, W - 160, 14));
    centered(page, settings.event_date, H - 362, serif, 13, MUTED);

    // Signatures
    const n = founders.length;
    const slot = (W - 160) / Math.max(n, 1);
    founders.forEach((f, i) => {
      const cx = 80 + slot * i + slot / 2;
      const img = sigs[i];
      if (img) {
        const s = Math.min(150 / img.width, 48 / img.height);
        page.drawImage(img, { x: cx - (img.width * s) / 2, y: 118, width: img.width * s, height: img.height * s });
      }
      page.drawLine({ start: { x: cx - 95, y: 112 }, end: { x: cx + 95, y: 112 }, thickness: 0.8, color: NAVY });
      const name = clean(f.name);
      page.drawText(name, { x: cx - serifBold.widthOfTextAtSize(name, 13) / 2, y: 96, size: 13, font: serifBold, color: NAVY });
      const title = clean(f.title || "Founder");
      page.drawText(title, { x: cx - sans.widthOfTextAtSize(title, 9.5) / 2, y: 82, size: 9.5, font: sans, color: MUTED });
    });

    const num = `Certificate No. ${c.number}`;
    page.drawText(num, { x: 48, y: 46, size: 8.5, font: sans, color: MUTED });
    const site = "silkroadecon.asia";
    page.drawText(site, { x: W - 48 - sans.widthOfTextAtSize(site, 8.5), y: 46, size: 8.5, font: sans, color: MUTED });
  }
  return { bytes: await pdf.save(), count: certs.length, first: certs[0] };
}
