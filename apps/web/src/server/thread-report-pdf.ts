import { prepareReading } from "@/lib/thread-edition";
import { existsSync } from "node:fs";
import { calculateLifeThread, THREAD_CHAPTER_IDS, THREAD_CHAPTER_TITLES, type LifeThread } from "@oracle/core";
import type { StoredThreadChapter } from "@oracle/db";
import { curveLevels, labelEvery, smoothPath, threadWindow } from "@/lib/life-thread-curve";
import { THREAD_REPORT_TITLE } from "@/lib/thread-copy";
import { formatIsoDate } from "@/lib/report-offer";
import path from "node:path";
import { PDF_PAGE, PDF_COLORS as COLORS, PDF_CONTENT_WIDTH as CONTENT_WIDTH, PDF_MARGIN as MARGIN, type PdfDoc as Doc } from "./pdf-common";
import { WHEEL_PALETTE as P } from "./pdf-natal-wheel";
import { calendarMatches, emblems, horizon, stars, type Book } from "@/lib/thread-book";
import { DISCLAIMER } from "@/lib/legal";
import { createPdfDoc, drawFooters, ensureSpace, newPage, paintPagesLight, registerPdfFonts } from "./pdf-common";
import { drawCover } from "./text-report-pdf";

const THREAD_LEAD = "Шесть глав о вашей нити. Это материал для размышления, а не предсказание.";
const THREAD_DEMO_LEAD = "Вымышленная дата. Шесть глав собраны из готовых описаний по рассчитанным периодам. Ваш разбор будет другим.";
const LEGEND = "Высота кривой — символический уровень этапа цикла личного года, а не оценка года. Золотая точка отмечает текущий год.";
const LEGEND_Y = 739;

// Кривая личных годов на тёмной панели, Catmull-Rom как на сайте. «Окно» — девять лет назад и вперёд с цифрами этапов, «всё» — вся жизнь
function drawCurve(doc: Doc, thread: LifeThread, mode: "window" | "all", top: number, height: number, caption: string) {
  const left = MARGIN.left;
  doc.rect(left, top, CONTENT_WIDTH, height).fill(P.panel);
  const years = threadWindow(thread.years, thread.currentYear, mode);
  if (years.length < 2) return;
  const detailed = mode === "window";
  const levels = curveLevels(years.map((item) => item.value));
  const x0 = left + 36;
  const x1 = left + CONTENT_WIDTH - 36;
  const plotTop = top + height * 0.25;
  const base = top + height * 0.71;
  const step = (x1 - x0) / (years.length - 1);
  const points = years.map((_, i) => ({ x: x0 + i * step, y: base - (levels[i] ?? 0) * (base - plotTop) }));
  const curve = smoothPath(points);
  const axis = base + 18;

  doc.moveTo(x0, axis).lineTo(x1, axis).lineWidth(0.6).stroke(P.line);
  const fade = doc.linearGradient(0, plotTop, 0, axis);
  fade.stop(0, P.gold, 0.35).stop(1, P.gold, 0);
  doc.path(`${curve} L${points.at(-1)!.x.toFixed(1)},${axis} L${x0},${axis} Z`).fill(fade);
  doc.path(curve).lineWidth(detailed ? 2 : 1.5).lineCap("round").stroke(P.gold);

  const every = labelEvery(mode, false, step);
  const nowIndex = Math.max(0, years.findIndex((item) => item.year === thread.currentYear));
  for (const [i, item] of years.entries()) {
    const point = points[i]!;
    const isNow = i === nowIndex;
    if (isNow) {
      doc.moveTo(point.x, point.y).lineTo(point.x, axis).dash(2, { space: 3 }).lineWidth(0.8).stroke(P.gold).undash();
      doc.circle(point.x, point.y, detailed ? 5.5 : 4).fill(P.gold);
      doc.circle(point.x, point.y, detailed ? 9 : 7).lineWidth(0.8).stroke(P.gold);
    } else if (detailed) {
      doc.circle(point.x, point.y, 2.2).fill(P.ink);
    }
    if (isNow || (item.year % every === 0 && Math.abs(i - nowIndex) * step > 30)) {
      doc.font("bodyBold").fontSize(8.5).fillColor(isNow ? P.gold : P.soft).text(String(item.year), point.x - 20, base + 40 * (height / 330 + 0.1), { width: 40, align: "center", lineBreak: false });
    }
    if (detailed) doc.font("body").fontSize(8).fillColor(P.soft).text(String(item.value), point.x - 10, point.y - 20, { width: 20, align: "center", lineBreak: false });
  }
  doc.font("bodyBold").fontSize(9).fillColor(P.gold).text(caption, x0, top + 20, { width: x1 - x0, lineBreak: false });
}

function drawThreadPage(doc: Doc, thread: LifeThread, birthDate: string) {
  doc.font("display").fontSize(26).fillColor(COLORS.ink).text("Ваша нить", MARGIN.left, MARGIN.top);
  doc.font("body").fontSize(10.5).fillColor(COLORS.muted).text(`Личные годы по дате ${formatIsoDate(birthDate)}`, MARGIN.left, doc.y + 6, { width: CONTENT_WIDTH });
  drawCurve(doc, thread, "window", 128, 320, `Вы здесь · ${thread.currentYear}`);
  drawCurve(doc, thread, "all", 468, 200, "Вся жизнь");
  thread.periods.forEach((period, i) => {
    const x = MARGIN.left + i * CONTENT_WIDTH / 4;
    const cell = { width: CONTENT_WIDTH / 4, align: "center" as const };
    doc.font("bodyBold").fontSize(10).fillColor(COLORS.accent).text(["I · Формирование", "II · Зрелость", "III · Плоды", "IV · Мудрость"][i] ?? "", x, 685, cell);
    doc.font("body").fontSize(10).fillColor(COLORS.ink).text(period.toYear ? `${period.fromYear}–${period.toYear}` : `с ${period.fromYear}`, x, 704, cell);
  });
  doc.font("body").fontSize(10).fillColor(COLORS.muted).text(LEGEND, MARGIN.left, LEGEND_Y, { width: CONTENT_WIDTH, lineGap: 2.5 });
}

export type ThreadPdfInput = { chapters: readonly StoredThreadChapter[]; birthDate: string; today: Date; assetsDir: string; demo?: boolean };

const left = MARGIN.left;
const width = CONTENT_WIDTH;

function scene(doc: Doc, id: StoredThreadChapter["id"], assetsDir: string) {
  const top = doc.y;
  const image = path.join(/*turbopackIgnore: true*/ assetsDir, "../../public/thread-book", `${id}.jpg`);
  if (existsSync(image)) {
    doc.image(image, left, top, { width });
    doc.y = top + width * 358 / 1100 + 18;
    return;
  }
  doc.save().translate(left, top).scale(width / 320);
  doc.rect(0, 0, 320, 100).fill(P.panel);
  for (const star of stars) doc.circle(star.x, star.y, star.r).fill(COLORS.coverInk);
  for (const line of horizon) doc.path(line).lineWidth(0.45).stroke(P.gold);
  doc.circle(160, 50, 42).dash(0.6, { space: 2.4 }).stroke(P.gold).undash();
  doc.circle(160, 50, 37).stroke(P.gold);
  doc.path(emblems[id]).lineWidth(1).stroke(COLORS.coverInk);
  doc.restore();
  doc.y = top + 100 * width / 320 + 18;
}

function contents(doc: Doc, chapters: readonly StoredThreadChapter[], calendar: Book | null) {
  doc.font("display").fontSize(26).fillColor(COLORS.ink).text("Оглавление", left, MARGIN.top);
  chapters.forEach(({ id }, i) => {
    const y = 118 + 38 * i;
    doc.moveTo(left, y - 8).lineTo(left + width, y - 8).lineWidth(0.5).stroke(COLORS.line);
    doc.font("display").fontSize(15).fillColor(COLORS.accent).text(`0${i + 1}`, left, y - 3);
    doc.font("bodyBold").fontSize(12).fillColor(COLORS.ink).text(THREAD_CHAPTER_TITLES[id], left + 38, y);
    doc.goTo(left, y - 8, width, 36, id);
  });
  if (!calendar) return;
  doc.font("display").fontSize(22).fillColor(COLORS.ink).text("Ваши личные месяцы", left, 376);
  doc.font("body").fontSize(10).fillColor(COLORS.muted).text("Нажмите на даты, чтобы открыть описание месяца.", left, 418);
  const cell = (width - 16) / 3;
  calendar.months.forEach((month, i) => {
    const x = left + (i % 3) * (cell + 8);
    const y = 454 + Math.floor(i / 3) * 73;
    doc.roundedRect(x, y, cell, 65, 5).fill(COLORS.highlight);
    doc.font("body").fontSize(10).fillColor(COLORS.muted).text(month.dates, x + 10, y + 11, { width: cell - 20 });
    doc.font("bodyBold").fontSize(11).fillColor(COLORS.ink).text(`${month.value} · ${month.label}`, x + 10, y + 32, { width: cell - 20 });
    doc.goTo(x, y, cell, 65, `month-${month.index}`);
  });
}

function chapterPage(doc: Doc, chapter: StoredThreadChapter, number: number, reading: ReturnType<typeof prepareReading>, calendar: Book | null, assetsDir: string) {
  const { id } = chapter;
  const { book } = reading;
  newPage(doc);
  doc.addNamedDestination(id, "Fit");
  scene(doc, id, assetsDir);
  doc.font("bodyBold").fontSize(9).fillColor(COLORS.accent).text(`ГЛАВА 0${number}`, left, doc.y, { characterSpacing: 1.4 });
  doc.font("display").fontSize(24).fillColor(COLORS.ink).text(THREAD_CHAPTER_TITLES[id], left, doc.y + 6, { width });
  const note = book?.notes[id];
  if (note) {
    const y = doc.y + 14;
    const options = { width: width - 28, lineGap: 3 };
    doc.font("bodyBold").fontSize(11);
    const h = doc.heightOfString(note, options) + 24;
    doc.rect(left, y, width, h).fill(COLORS.highlight);
    doc.rect(left, y, 2, h).fill(COLORS.gold);
    doc.fillColor(COLORS.ink).text(note, left + 14, y + 12, options);
    doc.y = y + h;
  }
  doc.y += 18;
  const body = { width, lineGap: 2.5, paragraphGap: 7 };
  const heading = { width, paragraphGap: 7 };
  const entries = reading.entries(chapter);
  const measure = (block: (typeof entries)[number]) => {
    doc.font("body").fontSize(12.5);
    const height = block.paragraphs.reduce((sum, p) => sum + doc.heightOfString(p, body) + 8, 0);
    doc.font("bodyBold").fontSize(14);
    const titleHeight = block.heading ? doc.heightOfString(block.heading, heading) + 12 : 0;
    return titleHeight + height;
  };
  entries.forEach((block, i) => {
    if (id === "now" && reading.updated && i === reading.monthStart) {
      if (doc.y > MARGIN.top + 245) newPage(doc);
      else doc.y += 18;
      doc.font("display").fontSize(23).fillColor(COLORS.ink).text("Календарь личных месяцев", left, doc.y, { width });
      doc.y += 14;
    }
    // Keep the last two short entries together when possible.
    const last = i > 0 && i === entries.length - 2 ? entries[i + 1] : undefined;
    const needed = measure(block);
    const pair = last ? needed + 6 + measure(last) : needed;
    const remaining = PDF_PAGE.height - MARGIN.bottom - doc.y;
    const target = pair <= 690 ? pair : needed;
    const balanceEnd = (id === "years" || id === "periods") && i >= entries.length - 2;
    // Split longer sections between paragraphs if the current page still has room.
    if (id === "rules" && i === entries.length - 1 && remaining < needed + 240 && remaining < 560) {
      newPage(doc);
    } else if (balanceEnd && pair <= 690) {
      ensureSpace(doc, target);
    } else if (target > remaining && needed > 290 && remaining >= 180) {
      doc.font("body").fontSize(12.5);
      ensureSpace(doc, 54 + doc.heightOfString(block.paragraphs[0] ?? "", body));
    } else {
      ensureSpace(doc, Math.min(target, 690));
    }
    doc.font("bodyBold").fontSize(14);
    if (id === "now" && calendar && i >= reading.monthStart) doc.addNamedDestination(`month-${i - reading.monthStart + 1}`, "XYZ", 0, doc.y, null);
    if (block.heading) doc.fillColor(COLORS.accent).text(block.heading, left, doc.y + 4, heading);
    for (const [index, p] of block.paragraphs.entries()) {
      // If the last pair is too long, keep the end of the penultimate entry with the final one.
      if (balanceEnd && last && pair > 690 && index > 0 && index === block.paragraphs.length - 2) {
        const tail = measure({ paragraphs: block.paragraphs.slice(index) }) + 6 + measure(last);
        if (tail <= 690) ensureSpace(doc, tail);
      }
      doc.font("body").fontSize(12.5);
      const needed = doc.heightOfString(p, body);
      if (needed < 250) ensureSpace(doc, needed);
      doc.fillColor(COLORS.ink).text(p, left, doc.y, body);
    }
    doc.y += 6;
  });
}

export function buildThreadReportPdf({ chapters, birthDate, today, assetsDir, demo }: ThreadPdfInput): Promise<Buffer> {
  const thread = calculateLifeThread(birthDate, today);
  const reading = prepareReading(thread, chapters);
  const { book } = reading;
  const ordered = THREAD_CHAPTER_IDS.flatMap((id) => chapters.filter((chapter) => chapter.id === id));
  const now = ordered.find((item) => item.id === "now");
  const calendar = book && now && calendarMatches(book, now.blocks) ? book : null;
  return new Promise((resolve, reject) => {
    const doc = createPdfDoc({ Title: THREAD_REPORT_TITLE, Subject: "Личные годы" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    registerPdfFonts(doc, assetsDir);
    const cover = book && path.join(/*turbopackIgnore: true*/ assetsDir, "../../public", book.cover);
    drawCover(doc, {
      title: THREAD_REPORT_TITLE,
      eyebrow: `${demo ? "Демонстрационный пример" : "Моя нить"} · ${formatIsoDate(birthDate)}`,
      lead: demo ? THREAD_DEMO_LEAD : THREAD_LEAD,
      chapters: [],
      assetsDir,
      coverImage: cover && existsSync(cover) ? cover : path.join(/*turbopackIgnore: true*/ assetsDir, "thread", "hero.jpg"),
      coverExtra: () => {
        doc.rect(22, 22, 551, 798).lineWidth(0.6).stroke(COLORS.gold);
        if (!book) return;
        doc.font("display").fontSize(21).fillColor(COLORS.gold).text(`Личный год ${book.year.value} · ${book.theme}`, left, 568, { width, align: "center" });
        doc.font("body").fontSize(12).fillColor(COLORS.coverInk).text(`${formatIsoDate(book.year.start)} — ${formatIsoDate(book.year.end)}`, left, 610, { width, align: "center" });
      },
    });
    paintPagesLight(doc);
    if (thread) {
      newPage(doc);
      drawThreadPage(doc, thread, birthDate);
    }
    newPage(doc);
    contents(doc, ordered, calendar);
    ordered.forEach((chapter, i) => chapterPage(doc, chapter, i + 1, reading, calendar, assetsDir));
    if (book && ordered.at(-1)?.id === "rules") {
      const room = PDF_PAGE.height - MARGIN.bottom - doc.y;
      if (room >= 235) {
        doc.font("display").fontSize(18).fillColor(COLORS.accent).text("Мой шаг на этой неделе", left, doc.y + 14, { width });
        doc.font("body").fontSize(12).fillColor(COLORS.ink).text("Что я попробую и как пойму, что это мне подходит?", left, doc.y + 7, { width });
        const lines = Math.min(7, Math.floor((PDF_PAGE.height - MARGIN.bottom - doc.y - 76) / 28));
        for (let i = 0; i < lines; i++) {
          doc.y += 28;
          doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.6).stroke(COLORS.line);
        }
      }
    }
    ensureSpace(doc, 70);
    doc.font("body").fontSize(9).fillColor(COLORS.muted).text(DISCLAIMER, left, doc.y + 10, { width });
    drawFooters(doc);
    doc.end();
  });
}
