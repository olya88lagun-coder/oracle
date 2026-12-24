import { SCENARIO_TITLES, type ScenarioField } from "@oracle/core";
import { DISCLAIMER } from "@/lib/legal";
import { ensureSpace, PDF_COLORS as COLORS, PDF_CONTENT_WIDTH as CONTENT_WIDTH, PDF_MARGIN as MARGIN, PDF_PAGE as PAGE, type PdfDoc as Doc } from "./pdf-common";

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

export function drawField(doc: Doc, title: string, text: string, highlight = false) {
  const inset = highlight ? 15 : 0;
  const options = { width: CONTENT_WIDTH - 2 * inset, lineGap: 3 };
  const height = doc.font("body").fontSize(11.5).heightOfString(text, options) + 21 + 2 * inset;
  ensureSpace(doc, Math.min(height, end - MARGIN.top));
  const y = doc.y;
  if (highlight && y + height <= end) {
    doc.roundedRect(left, y, CONTENT_WIDTH, height, 8).fill("#EFE6EF");
  }
  label(doc, title.toUpperCase(), left + inset, y + inset);
  doc.font("body").fontSize(11.5).fillColor(plum).text(text, left + inset, y + inset + 21, options);
  doc.y += inset + 14;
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

