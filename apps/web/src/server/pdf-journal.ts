import { SCENARIO_FIELDS, SCENARIO_TITLES, type ScenarioField } from "@oracle/core";
import { DISCLAIMER } from "@/lib/legal";
import { ensureSpace, newPage, PDF_COLORS as COLORS, PDF_CONTENT_WIDTH as CONTENT_WIDTH, PDF_MARGIN as MARGIN, PDF_PAGE as PAGE, type PdfDoc as Doc } from "./pdf-common";

const left = MARGIN.left;
const right = PAGE.width - MARGIN.right;
const end = PAGE.height - MARGIN.bottom;
const plum = "#251A30";
const violet = "#694B72";

export function rule(doc: Doc, y: number) {
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.65).stroke(COLORS.line);
}

export function label(doc: Doc, text: string, x: number, y: number) {
  doc.font("bodyBold").fontSize(9).fillColor(violet).text(text, x, y, { width: right - x, characterSpacing: 1.4 });
}

function fieldHeight(doc: Doc, text: string, highlight: boolean, size: number, gap: number) {
  const inset = highlight ? 15 : 0;
  return doc.font("body").fontSize(size).heightOfString(text, { width: CONTENT_WIDTH - 2 * inset, lineGap: 3 }) + 21 + 2 * inset + gap;
}

export function drawField(doc: Doc, title: string, text: string, highlight = false, size = 11.5, gap = 14) {
  const inset = highlight ? 15 : 0;
  const options = { width: CONTENT_WIDTH - 2 * inset, lineGap: 3 };
  const height = doc.font("body").fontSize(size).heightOfString(text, options) + 21 + 2 * inset;
  ensureSpace(doc, Math.min(height, end - MARGIN.top));
  const y = doc.y;
  if (highlight && y + height <= end) {
    doc.roundedRect(left, y, CONTENT_WIDTH, height, 8).fill("#EFE6EF");
  }
  label(doc, title.toUpperCase(), left + inset, y + inset);
  doc.font("body").fontSize(size).fillColor(plum).text(text, left + inset, y + inset + 21, options);
  doc.y += inset + gap;
}

// Сценарий сначала примеряем целиком; если не помещается, распределяем поля
// между двумя страницами, а не оставляем один последний блок на пустом листе.
export function drawScenario(doc: Doc, scenario: Readonly<Record<ScenarioField, string>>) {
  const fields = SCENARIO_FIELDS.filter(field => field !== "experiment" && field !== "question");
  const measure = (items: readonly ScenarioField[], size: number, gap: number) => items.reduce((sum, field) => sum + fieldHeight(doc, scenario[field] ?? "", field === "turningPoint", size, gap), 0);
  const remaining = end - doc.y;
  const full = end - MARGIN.top - 48;
  let size = 11.5, gap = 14, split = fields.length;
  if (measure(fields, size, gap) > remaining) {
    gap = 8;
    size = 11;
    if (measure(fields, size, gap) > remaining) {
      size = 11.5; gap = 14;
      const splits = [2, 3].filter(i => measure(fields.slice(0, i), size, gap) <= remaining && measure(fields.slice(i), size, gap) <= full);
      split = splits.sort((a, b) => Math.abs(measure(fields.slice(0, a), size, gap) - measure(fields.slice(a), size, gap)) - Math.abs(measure(fields.slice(0, b), size, gap) - measure(fields.slice(b), size, gap)))[0] ?? 2;
    }
  }
  fields.forEach((field, index) => {
    if (index === split) {
      newPage(doc);
      doc.font("display").fontSize(23).fillColor(plum).text("Ваш сценарий · продолжение", left, MARGIN.top);
      doc.y += 16;
    }
    drawField(doc, SCENARIO_TITLES[field], scenario[field] ?? "", field === "turningPoint", size, gap);
  });
}

export function drawJournal(doc: Doc, scenario: Readonly<Record<ScenarioField, string>> | undefined) {
  doc.font("display").fontSize(29).fillColor(plum).text("Дневник на неделю", left, 48);
  doc.y += 20;
  if (scenario?.experiment) drawField(doc, SCENARIO_TITLES.experiment, scenario.experiment, true);
  ensureSpace(doc, 7 * 37 + 12);
  const start = doc.y;
  for (let i = 0; i < 7; i++) {
    label(doc, "ДЕНЬ " + (i + 1), left, start + 37 * i + 8);
    rule(doc, start + 37 * (i + 1));
  }
  doc.y = start + 7 * 37 + 22;
  const question = scenario?.question ?? "Какая мысль из разбора запомнилась вам больше всего?";
  ensureSpace(doc, Math.min(130 + doc.font("body").fontSize(11.5).heightOfString(question, { width: CONTENT_WIDTH, lineGap: 3 }), end - MARGIN.top));
  drawField(doc, SCENARIO_TITLES.question, question);
  ensureSpace(doc, 70);
  for (let y = doc.y + 16; y < end - 62; y += 28) rule(doc, y);
  doc.font("body").fontSize(9).fillColor(COLORS.muted).text(DISCLAIMER, left, end - 46, { width: CONTENT_WIDTH, lineGap: 2 });
}

