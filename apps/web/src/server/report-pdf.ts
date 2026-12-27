import { reportChapters, type Matrix } from "@oracle/core";
import { arcanumByNumber } from "@oracle/content";
import type { StoredChapter } from "@oracle/db";
import { planReadingPages } from "./pdf-pagination";
import { drawScenario, drawJournal, label, rule } from "./pdf-journal";
import { chapterArcanaLabel, formatIsoDate, orderedChapters } from "@/lib/report-offer";
import { pdfArcanumImagePath } from "./pdf-assets";
import {
  createPdfDoc,
  drawFooters,
  ensureSpace,
  newPage,
  paintPagesLight,
  PDF_COLORS as COLORS,
  PDF_CONTENT_WIDTH as CONTENT_WIDTH,
  PDF_MARGIN as MARGIN,
  PDF_PAGE as PAGE,
  registerPdfFonts,
  type PdfDoc as Doc,
} from "./pdf-common";

export type ReportPdfInput = { matrix: Matrix; birthDate: string; chapters: readonly StoredChapter[]; assetsDir: string; demo?: boolean };
const left = MARGIN.left;
const right = PAGE.width - MARGIN.right;
const mid = PAGE.width / 2;
const plum = "#251A30";
const violet = "#694B72";
const gold = "#DFBF89";
const end = PAGE.height - MARGIN.bottom;

type Entry = { id: string; title: string; subtitle: string; image?: string; page: number };

function portrait(doc: Doc, file: string, x: number, y: number, size: number) {
  const r = size / 2;
  const arch = () => doc.moveTo(x, y + size).lineTo(x, y + r)
    .bezierCurveTo(x, y + r * 0.448, x + r * 0.448, y, x + r, y)
    .bezierCurveTo(x + size - r * 0.448, y, x + size, y + r * 0.448, x + size, y + r)
    .lineTo(x + size, y + size).closePath();
  doc.save();
  arch().clip();
  doc.image(file, x, y, { width: size, height: size });
  doc.restore();
  arch().lineWidth(1).stroke(gold);
}

function drawCover(doc: Doc, input: ReportPdfInput) {
  const center = arcanumByNumber(input.matrix.E);
  doc.rect(0, 0, PAGE.width, PAGE.height).fill(plum);
  doc.rect(24, 24, PAGE.width - 48, PAGE.height - 48).lineWidth(0.7).stroke(gold);
  const centered = { width: CONTENT_WIDTH, align: "center" as const };
  doc.font("bodyBold").fontSize(10).fillColor(gold).text("ТВОЙ ОРАКУЛ", left, 63, { ...centered, characterSpacing: 3 });
  doc.font("display").fontSize(43).fillColor(COLORS.paper).text("Матрица судьбы", left, 96, centered);
  doc.font("body").fontSize(13).fillColor(gold).text(formatIsoDate(input.birthDate), left, 170, { ...centered, characterSpacing: 2 });
  doc.circle(mid, 385, 163).lineWidth(0.45).stroke(gold);
  portrait(doc, pdfArcanumImagePath(input.assetsDir, center), mid - 151, 234, 302);
  doc.moveTo(mid, 209).lineTo(mid + 3, 219).lineTo(mid + 13, 222).lineTo(mid + 3, 225)
    .lineTo(mid, 235).lineTo(mid - 3, 225).lineTo(mid - 13, 222).lineTo(mid - 3, 219).closePath().fill(gold);
  doc.font("bodyBold").fontSize(9).fillColor(gold).text("В ЦЕНТРЕ МАТРИЦЫ  ·  " + center.number, left, 573, { ...centered, characterSpacing: 1.6 });
  doc.font("display").fontSize(29).fillColor(COLORS.paper).text(center.name, left, 595, centered);
  const note = input.demo
    ? "Демонстрационный пример на вымышленную дату, подготовленный с помощью ИИ."
    : "Семь глав для размышления и страница для ваших наблюдений на неделю.";
  doc.font("body").fontSize(11).fillColor("#E0D3DF").text(note, mid - 173, 663, { width: 346, align: "center", lineGap: 3 });
  doc.font("bodyBold").fontSize(9).fillColor(gold).text("tvoy-orakul.ru", left, 749, { ...centered, characterSpacing: 1.2 });
}

function drawContents(doc: Doc, entries: Entry[]) {
  doc.switchToPage(1);
  doc.font("display").fontSize(32).fillColor(plum).text("Оглавление", left, 48);
  doc.font("body").fontSize(11).fillColor(COLORS.muted).text("Нажмите на название, чтобы перейти к нужной странице.", left, 102);
  entries.forEach((entry, i) => {
    const y = 144 + i * 77;
    rule(doc, y);
    if (entry.image) portrait(doc, entry.image, left, y + 13, 50);
    else {
      doc.roundedRect(left + 6, y + 16, 38, 44, 3).lineWidth(1).stroke(violet);
      for (const dy of [28, 37, 46]) doc.moveTo(left + 14, y + dy).lineTo(left + 36, y + dy).stroke(violet);
    }
    doc.font("bodyBold").fontSize(14).fillColor(plum).text(entry.title, left + 68, y + 13);
    doc.font("body").fontSize(10).fillColor(COLORS.muted).text(entry.subtitle, left + 68, y + 38, { width: CONTENT_WIDTH - 110 });
    doc.font("display").fontSize(17).fillColor(violet).text(String(entry.page), right - 40, y + 24, { width: 40, align: "right" });
    doc.goTo(left, y, CONTENT_WIDTH, 76, entry.id);
  });
}

function beginPage(doc: Doc, entries: Entry[], entry: Omit<Entry, "page">) {
  newPage(doc);
  doc.addNamedDestination(entry.id, "Fit");
  doc.outline.addItem(entry.title);
  entries.push({ ...entry, page: doc.bufferedPageRange().count });
}

function drawChapter(doc: Doc, chapter: StoredChapter, entry: Omit<Entry, "page">, number: number) {
  if (entry.image) portrait(doc, entry.image, left, 50, 114);
  const x = left + 137;
  const width = right - x;
  label(doc, "ГЛАВА  0" + number, x, 58);
  doc.font("display").fontSize(26).fillColor(plum).text(entry.title, x, 79, { width });
  doc.font("bodyBold").fontSize(10).fillColor(COLORS.muted).text(entry.subtitle, x, doc.y + 8, { width });
  const divider = Math.max(185, doc.y + 16);
  rule(doc, divider);
  doc.y = divider + 20;
  const paragraphs = chapter.paragraphs ?? [];
  const options = { width: CONTENT_WIDTH, lineGap: 4 };
  const gap = 14;
  const capacity = end - 8;
  const available = capacity - doc.y;
  const full = capacity - MARGIN.top - 54;
  const measure = (p: string, size: number) => doc.font("body").fontSize(size).heightOfString(p, options) + gap;
  const plans = [14, 13.5, 13, 12, 11.5].flatMap(size => {
    const ends = planReadingPages(paragraphs.map(p => measure(p, size)), available, full);
    return ends ? [{ size, ends }] : [];
  }).sort((a,b) => a.ends.length - b.ends.length || b.size - a.size);
  const chosen = plans[0];
  const size = chosen?.size ?? 12;
  const breaks = new Set(chosen?.ends.slice(0, -1) ?? []);
  paragraphs.forEach((paragraph, index) => {
    const height = measure(paragraph, size);
    if (breaks.has(index) || (!chosen && doc.y + height > capacity && height <= full)) {
      newPage(doc);
      doc.font("display").fontSize(19).fillColor(plum).text(entry.title + " · продолжение", left, MARGIN.top, { width: CONTENT_WIDTH });
      doc.y = MARGIN.top + 54;
    } else if (!chosen) ensureSpace(doc, Math.min(height, 72));
    doc.font("body").fontSize(size).fillColor(plum).text(paragraph, left, doc.y, options);
    doc.y += gap;
  });
  if (chapter.scenario) drawScenario(doc, chapter.scenario);
}

export function buildReportPdf(input: ReportPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = createPdfDoc({ Title: "Разбор матрицы судьбы", Subject: `Разбор по дате ${formatIsoDate(input.birthDate)}` });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    try {
      registerPdfFonts(doc, input.assetsDir);

      drawCover(doc, input);
      paintPagesLight(doc);
      newPage(doc);
      doc.outline.addItem("Оглавление");
      const entries: Entry[] = [];
      const toc = reportChapters(input.matrix);
      const chapters = orderedChapters(input.chapters);
      const illustrated = new Set<number>([input.matrix.E]);
      for (const chapter of chapters) {
        const item = toc.find((candidate) => candidate.id === chapter.id);
        if (!item) continue;
        const number = item.arcana.find((n) => !illustrated.has(n)) ?? item.arcana[0] ?? input.matrix.E;
        illustrated.add(number);
        const image = pdfArcanumImagePath(input.assetsDir, arcanumByNumber(number));
        const entry = { id: item.id, title: item.title, subtitle: chapterArcanaLabel(item), image };
        beginPage(doc, entries, entry);
        drawChapter(doc, chapter, entry, toc.indexOf(item) + 1);
      }
      beginPage(doc, entries, { id: "journal", title: "Дневник на неделю", subtitle: "Место для ваших наблюдений" });
      drawJournal(doc, chapters.find((chapter) => chapter.id === "scenario")?.scenario);
      // Номера известны только после вёрстки всех глав переменной длины.
      drawContents(doc, entries);
      drawFooters(doc);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
