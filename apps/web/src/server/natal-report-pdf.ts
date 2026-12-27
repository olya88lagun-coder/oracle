import { NATAL_CHAPTER_IDS, NATAL_CHAPTER_TITLES, natalChapterOutline, type NatalChapterOutline } from "@oracle/core/natal-report";
import { natalPageSlug } from "@oracle/content/natal";
import type { StoredNatalChapter } from "@oracle/db";
import type { NatalReportChart } from "@/components/report/NatalReportView";
import { formatBirthMeta, REPORT_PAGE_LEAD, REPORT_PAGE_TITLE } from "@/lib/natal-copy";
import { pointLabel } from "@/lib/natal-report-offer";
import { SCENARIO_FIELDS, SCENARIO_TITLES } from "@oracle/core";
import { reflections } from "@/components/report/natalPractice";
import { natalQuestions } from "@/lib/natal-questions";
import { drawField, drawJournal, label, rule } from "./pdf-journal";
import { formatIsoDate } from "@/lib/report-offer";
import { existsSync } from "node:fs";
import path from "node:path";
import { drawNatalWheel, WHEEL_PALETTE } from "./pdf-natal-wheel";
import { createPdfDoc, drawFooters, newPage, paintPagesLight, registerPdfFonts, PDF_COLORS as COLORS, PDF_CONTENT_WIDTH as CONTENT_WIDTH, PDF_MARGIN as MARGIN, PDF_PAGE as PAGE, type PdfDoc as Doc } from "./pdf-common";
import { drawCover, drawCroppedImage, drawFramedImage, type GalleryImage } from "./text-report-pdf";

const COVER_GRAVURE = 118;
const COVER_GRAVURE_GAP = 22;

const LEGEND = "Знаки зодиака идут по внешнему кольцу, цифры внутри — дома. Зелёные хорды — трины, лавандовые — квадраты и оппозиции, пунктир — секстили.";

const natalImage = (assetsDir: string, name: string): string => path.join(/*turbopackIgnore: true*/ assetsDir, "natal", `${name}.jpg`);

// Гравюры точек главы; нет файла (новая страница без картинки) — точка пропускается
function galleryOf(assetsDir: string, outline: NatalChapterOutline | undefined): GalleryImage[] {
  return (outline?.points ?? []).flatMap((point) => {
    const file = natalImage(assetsDir, natalPageSlug(point.body, point.sign));
    return existsSync(file) ? [{ path: file, caption: pointLabel(point) }] : [];
  });
}

function outlinesOf(chart: NatalReportChart["chart"] | undefined): Map<string, NatalChapterOutline> {
  if (!chart?.timeKnown) return new Map();
  try {
    return new Map(natalChapterOutline(chart).map((outline) => [outline.id, outline]));
  } catch {
    return new Map();
  }
}

// Три главные гравюры карты (Солнце, Луна, асцендент) на обложке
function drawBigThree(doc: Doc, assetsDir: string, outline: NatalChapterOutline | undefined) {
  const items = galleryOf(assetsDir, outline);
  if (items.length === 0) return;
  const total = items.length * COVER_GRAVURE + (items.length - 1) * COVER_GRAVURE_GAP;
  const left = (PAGE.width - total) / 2;
  const top = 566;
  for (const [index, item] of items.entries()) {
    const x = left + index * (COVER_GRAVURE + COVER_GRAVURE_GAP);
    drawFramedImage(doc, item.path, x, top, COVER_GRAVURE);
    doc.font("bodyBold").fontSize(9).fillColor(COLORS.coverInk).text(item.caption, x - 6, top + COVER_GRAVURE + 10, { width: COVER_GRAVURE + 12, align: "center", lineGap: 1 });
  }
}

// Страница с колесом: тёмная панель, подпись о рождении и пояснение к цветам
function drawWheelPage(doc: Doc, chartData: NatalReportChart) {
  doc.font("display").fontSize(26).fillColor(COLORS.ink).text("Ваша карта", MARGIN.left, MARGIN.top);
  doc.font("body").fontSize(10.5).fillColor(COLORS.muted).text(formatBirthMeta(chartData.birth), MARGIN.left, doc.y + 6, { width: CONTENT_WIDTH });
  const panelTop = Math.max(128, doc.y + 16);
  doc.rect(MARGIN.left, panelTop, CONTENT_WIDTH, CONTENT_WIDTH).fill(WHEEL_PALETTE.panel);
  const padding = 14;
  drawNatalWheel(doc, chartData.chart, MARGIN.left + padding, panelTop + padding, CONTENT_WIDTH - 2 * padding);
  doc.font("body").fontSize(9.5).fillColor(COLORS.muted).text(LEGEND, MARGIN.left, panelTop + CONTENT_WIDTH + 16, { width: CONTENT_WIDTH, lineGap: 2.5 });
}

export type NatalPdfInput = { demo?: boolean; chapters: readonly StoredNatalChapter[]; date: string; placeName: string | null; chartData: NatalReportChart | null; assetsDir: string };

const left = MARGIN.left;
const right = PAGE.width - MARGIN.right;
const ink = "#251A30";
type Entry = { title: string; subtitle: string; key: string; page: number };

function contents(doc: Doc, entries: Entry[]) {
  doc.switchToPage(1);
  doc.font("display").fontSize(30).fillColor(ink).text("Оглавление", left, 42);
  doc.font("body").fontSize(11).fillColor(COLORS.muted).text("Выберите главу, чтобы перейти к ней.", left, 96);
  entries.forEach(({ key, title, subtitle, page }, i) => {
    const y = 128 + i * 58;
    rule(doc, y);
    doc.font("bodyBold").fontSize(13).fillColor(ink).text(title, left, y + 7);
    doc.font("body").fontSize(10).fillColor(COLORS.muted).text(subtitle, left, y + 29, { width: CONTENT_WIDTH - 36 });
    doc.font("display").fontSize(16).fillColor(ink).text(String(page), right - 32, y + 14, { width: 32, align: "right" });
    doc.goTo(left, y, CONTENT_WIDTH, 58, key);
  });
}

type ReadingBlock = { label?: string; text: string };

// Та же последовательность, что в NatalReportView; вопросы и практика берутся из одного источника.
export function natalPdfChapterBlocks(chapter: StoredNatalChapter): ReadingBlock[] {
  const paragraphs = chapter.paragraphs ?? [];
  const guide = chapter.id === "scenario" ? null : reflections[chapter.id];
  const blocks: ReadingBlock[] = [];
  paragraphs.forEach((text, index) => {
    blocks.push({ text, ...(guide && index === 0 ? { label: "Ключевая мысль" } : {}) });
    if (guide && index === Math.floor((paragraphs.length - 1) / 2)) {
      blocks.push({ label: "Сильная сторона", text: guide.strength }, { label: "Зона роста", text: guide.growth });
    }
  });
  if (guide && paragraphs.length) blocks.push({ label: "Попробуйте сегодня", text: guide.step });
  return blocks;
}

function drawChapterBlocks(doc: Doc, blocks: ReadingBlock[], title: string) {
  const end = PAGE.height - MARGIN.bottom;
  const options = { width: CONTENT_WIDTH, lineGap: 2 };
  const gap = 8;
  const labelHeight = 15;
  const measure = (block: ReadingBlock, size: number) => doc.font("body").fontSize(size).heightOfString(block.text, options) + (block.label ? labelHeight : 0) + gap;
  const sum = (items: ReadingBlock[], size: number) => items.reduce((height, block) => height + measure(block, size), 0);
  // Сначала пробуем уместить всю главу с дополнительными блоками без мелкого шрифта.
  const onePage = [12.5, 12, 11.5, 11].find((value) => sum(blocks, value) <= end - doc.y);
  const available = end - doc.y;
  const secondAvailable = end - MARGIN.top - 48;
  const splits = (size: number) => blocks.map((_, i) => i).filter(i => i > 0 && sum(blocks.slice(0, i), size) <= available && sum(blocks.slice(i), size) <= secondAvailable);
  // На двух страницах используем более крупный текст, если обе половины помещаются.
  const size = onePage ?? [13, 12.5, 12, 11.5].find(value => splits(value).length > 0) ?? 11.5;
  const continuation = () => {
    newPage(doc);
    doc.font("display").fontSize(19).fillColor(ink).text(title + " · продолжение", left, MARGIN.top, { width: CONTENT_WIDTH });
    doc.y += 14;
  };
  // Если глава не помещается, не оставляем на следующем листе один короткий абзац:
  // подбираем границу двух страниц по измеренной высоте и сохраняем блоки целиком.
  let breakAt = -1;
  if (sum(blocks, size) > available) {
    const candidates = splits(size);
    if (candidates.length) breakAt = candidates.reduce((best, i) => {
      const score = (n: number) => Math.abs(sum(blocks.slice(0, n), size) / available - sum(blocks.slice(n), size) / secondAvailable);
      return score(i) < score(best) ? i : best;
    });
  }
  blocks.forEach((block, index) => {
    const height = measure(block, size);
    if (index === breakAt || (doc.y + height > end && height <= end - MARGIN.top - 48)) continuation();
    if (block.label) {
      doc.font("bodyBold").fontSize(9.5).fillColor("#694B72").text(block.label, left, doc.y, { width: CONTENT_WIDTH });
      doc.y += 3;
    }
    doc.font("body").fontSize(size).fillColor(ink).text(block.text, left, doc.y, options);
    doc.y += gap;
  });
}

function chapterPage(doc: Doc, chapter: StoredNatalChapter, index: number, gallery: GalleryImage[], assetsDir: string) {
  label(doc, "ГЛАВА  " + String(index + 1).padStart(2, "0"), left, MARGIN.top);
  doc.font("display").fontSize(27).fillColor(ink).text(NATAL_CHAPTER_TITLES[chapter.id], left, doc.y + 5);
  doc.font("body").fontSize(12).fillColor(COLORS.muted).text(natalQuestions[chapter.id], left, doc.y + 8, { width: CONTENT_WIDTH, lineGap: 2 });
  const y = doc.y + 16;
  if (gallery.length) {
    const width = CONTENT_WIDTH / gallery.length;
    gallery.forEach((item, i) => {
      const x = left + i * width;
      drawFramedImage(doc, item.path, x + (width - 92) / 2, y, 92);
      doc.font("bodyBold").fontSize(9).fillColor(COLORS.muted).text(item.caption, x, y + 99, { width, align: "center" });
    });
    doc.y = y + 135;
  } else if (chapter.id === "scenario") {
    drawCroppedImage(doc, natalImage(assetsDir, "scenario"), left, y, CONTENT_WIDTH, 112);
    doc.y = y + 132;
  } else {
    rule(doc, y);
    doc.y = y + 16;
  }

  const blocks = natalPdfChapterBlocks(chapter);
  if (blocks.length) drawChapterBlocks(doc, blocks, NATAL_CHAPTER_TITLES[chapter.id]);
  if (chapter.scenario) {
    for (const field of SCENARIO_FIELDS) {
      if (field === "experiment" || field === "question") continue;
      drawField(doc, SCENARIO_TITLES[field], chapter.scenario[field] ?? "", field === "turningPoint");
    }
  }
}

export function buildNatalReportPdf({ chapters, date, placeName, chartData, assetsDir, demo }: NatalPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const outlines = outlinesOf(chartData?.chart);
    const byId = new Map(chapters.map((chapter) => [chapter.id, chapter]));
    const eyebrow = (demo ? "Пример · " : "Твой оракул · ") + formatIsoDate(date);
    const doc = createPdfDoc({ Title: REPORT_PAGE_TITLE, Subject: placeName ? eyebrow + ", " + placeName : eyebrow });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    registerPdfFonts(doc, assetsDir);
    drawCover(doc, {
      title: "Натальная карта", eyebrow, assetsDir, chapters: [],
      lead: demo ? "Пример на вымышленных данных, подготовленный с помощью ИИ. Девять глав и дневник на неделю." : REPORT_PAGE_LEAD,
      coverImage: natalImage(assetsDir, "hero"),
      coverExtra: chartData ? (page) => drawBigThree(page, assetsDir, outlines.get("core")) : undefined,
    });
    paintPagesLight(doc);
    newPage(doc);
    doc.outline.addItem("Оглавление");
    const entries: Entry[] = [];
    function begin(key: string, title: string, subtitle: string) {
      newPage(doc);
      doc.addNamedDestination(key, "Fit");
      doc.outline.addItem(title);
      entries.push({ key, title, subtitle, page: doc.bufferedPageRange().count });
    }
    if (chartData) {
      begin("wheel", "Ваша карта", "Планеты, знаки и дома");
      drawWheelPage(doc, chartData);
    }
    let index = 0;
    for (const id of NATAL_CHAPTER_IDS) {
      const chapter = byId.get(id);
      if (!chapter) continue;
      begin(id, NATAL_CHAPTER_TITLES[id], natalQuestions[id]);
      chapterPage(doc, chapter, index++, galleryOf(assetsDir, outlines.get(id)), assetsDir);
    }
    begin("journal", "Дневник на неделю", "Эксперимент и вопрос для себя");
    drawJournal(doc, byId.get("scenario")?.scenario);
    contents(doc, entries);
    drawFooters(doc);
    doc.end();
  });
}
