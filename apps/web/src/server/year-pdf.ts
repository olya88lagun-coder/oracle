import path from "node:path";
import { arcanumByNumber } from "@oracle/content";
import type { YearPage } from "@oracle/db";
import { frameLabels, seasonImage, topics } from "../lib/year-page";
import { pdfArcanumImagePath } from "./pdf-assets";
import { createPdfDoc, drawFooters, PDF_PAGE, registerPdfFonts } from "./pdf-common";

const { width, height } = PDF_PAGE;
const ink = "#22203A", accent = "#864627", gold = "#F4D39E", paper = "#FCF7EE";

export function buildYearPdf(pages: YearPage[], birth: string, dir: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = createPdfDoc({ Title: "Мой 2027", Subject: "Персональная книга года" });
    const chunks: Buffer[] = [];
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    registerPdfFonts(doc, dir);
    const asset = (file: string) => path.join(/*turbopackIgnore: true*/ dir, "../../public/year-book", file);
    doc.image(asset("cover.jpg"), 0, 0, { width, height });
    doc.rect(0, 0, width, height).fillOpacity(0.14).fill("#0d0d25").fillOpacity(1);
    const center = (text: string, y: number, size: number, font = "body", color = gold) =>
      doc.font(font).fontSize(size).fillColor(color).text(text, 24, y, { width: width - 48, align: "center" });
    center("Т В О Й   О Р А К У Л", 45, 13);
    center("Мой 2027", 72, 66, "display", paper);
    center(pages[0]!.kicker, 187, 22);
    doc.rect(0, height - 155, width, 155).fillOpacity(0.6).fill("#101022").fillOpacity(1);
    center("Персональная книга для даты " + birth.split("-").reverse().join("."), 720, 17, "body", paper);
    const darkPages = new Set([0]);
    for (const [index, page] of pages.entries()) {
      doc.addPage();
      doc.rect(0, 0, width, height).fill(paper);
      doc.outline.addItem(page.kicker + " · " + page.title);
      if (page.id === "frame") {
        darkPages.add(index + 1);
        doc.rect(0, 0, width, height).fill("#1B1B35");
        doc.image(asset("season-1.jpg"), 0, 0, { width, height: 143 });
        doc.rect(20, 20, width - 40, height - 75).lineWidth(0.6).stroke("#B99466");
        center(page.kicker, 166, 15);
        center(page.title, 199, 36, "display", paper);
        center(page.paragraphs[0]!, 265, 25, "display");
        frameLabels.forEach((label, i) => {
          center(label.toLocaleUpperCase("ru"), 338 + 95 * i, 12, "bodyBold");
          center(page.paragraphs[i + 1]!, 364 + 95 * i, 18, "body", paper);
        });
        doc.moveTo(width / 2 - 42, 640).lineTo(width / 2 + 42, 640).stroke(gold);
        if (page.question) center(page.question, 676, 23, "display");
        continue;
      }
      const x = 48, w = width - 2 * x;
      if (page.month) doc.image(asset(seasonImage(page.month)), 0, 0, { width, height: 141 });
      else if (page.card) {
        doc.save().circle(width - 99, 92, 52).clip()
          .image(pdfArcanumImagePath(dir, arcanumByNumber(page.card)), width - 151, 40, { cover: [104, 104], align: "center", valign: "center" }).restore();
        doc.circle(width - 99, 92, 55).lineWidth(0.8).stroke("#BA9056");
      } else {
        doc.rect(0, 0, width, 118).fill("#202039");
        doc.circle(width - 85, 57, 29).lineWidth(0.8).stroke(gold);
        doc.circle(width - 85, 57, 4).fill(gold);
      }
      const y = page.month ? 162 : page.card ? 52 : 46;
      doc.font("bodyBold").fontSize(13).fillColor(page.month || page.card ? accent : gold)
        .text(page.kicker.toLocaleUpperCase("ru"), x, y, { width: w - 110 });
      let top = page.month ? 191 : page.card ? Math.max(86, doc.y + 8) : 150;
      const titleW = page.card && !page.month ? w - 123 : w;
      doc.font("display").fontSize(page.month ? 28 : 31).fillColor(ink).text(page.title, x, top, { width: titleW, lineGap: 1 });
      top = Math.max(doc.y + 22, page.month ? 0 : 183);
      const rows = page.paragraphs.map((s,i) => {
        const label = page.month && i >= 2 && i < 5 ? topics[i - 2] + ". " : "";
        return { text: label + s, small: Boolean(page.month && i === 1), question: false };
      });
      if (page.question) rows.push({ text: page.question, small: false, question: true });
      const style = (row: typeof rows[number], size: number) => {
        doc.font(row.question ? "display" : row.small ? "bodyBold" : "body")
          .fillColor(row.question || row.small ? accent : ink)
          .fontSize(row.question ? size + 3 : row.small ? size - 1 : size);
      };
      const options = { width: w, lineGap: 3 };
      let size = page.month ? 16 : 18;
      while (size > 9 && rows.reduce((sum, row) => {
        style(row, size);
        return sum + doc.heightOfString(row.text, options) + (row.question ? 28 : 13);
      }, top) > 772) size -= 0.5;
      for (const row of rows) {
        if (row.question) {
          doc.moveTo(x, top).lineTo(x + 83, top).stroke("#B18B64");
          top += 14;
        }
        style(row, size);
        doc.text(row.text, x, top, options);
        top = doc.y + 13;
      }
    }
    drawFooters(doc, darkPages);
    doc.end();
  });
}
