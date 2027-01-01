"use client";

import { useState } from "react";
import type { YearPage } from "@oracle/db";
import { frameLabels } from "@/lib/year-page";

// Draw only the public text of this page. Never capture the reader, URL or jacket.
async function saveFrame(page: YearPage) {
  const art = new Image();
  art.src = "/year-book/season-1.jpg";
  await art.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const gold = "#f7d299", cream = "#fff5e6";
  const bg = ctx.createLinearGradient(0, 220, 1080, 1320);
  bg.addColorStop(0, "#242845");
  bg.addColorStop(1, "#111027");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.drawImage(art, 0, 0, 1080, 261);
  const fade = ctx.createLinearGradient(0, 150, 0, 262);
  fade.addColorStop(0, "#24284500");
  fade.addColorStop(1, "#242845");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 150, 1080, 112);
  ctx.strokeStyle = "#e6ba7699";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 1020, 1290);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  function block(text: string, y: number, size: number, color: string, serif: boolean, maxLines: number) {
    const lines: string[] = [];
    do {
      lines.length = 0;
      ctx!.font = size + (serif ? "px Georgia, serif" : "px Arial, sans-serif");
      let line = "";
      for (const word of text.split(/\s+/)) {
        const next = line ? line + " " + word : word;
        if (line && ctx!.measureText(next).width > 896) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
      if (lines.length <= maxLines) break;
      size -= 2;
    } while (size > 20);
    ctx!.fillStyle = color;
    lines.forEach((line, i) => ctx!.fillText(line, 540, y + (i - (lines.length - 1) / 2) * size * 1.22, 900));
  }
  block(page.kicker.toLocaleUpperCase("ru"), 289, 28, gold, false, 1);
  block(page.title, 370, 74, cream, true, 1);
  block(page.paragraphs[0]!, 456, 52, gold, true, 1);
  frameLabels.forEach((label, i) => {
    block(label.toLocaleUpperCase("ru"), 550 + i * 158, 24, gold, false, 1);
    block(page.paragraphs[i + 1]!, 618 + i * 158, 38, cream, false, 2);
  });
  ctx.fillStyle = gold;
  ctx.fillRect(449, 1030, 182, 2);
  block(page.question ?? "", 1140, 46, gold, true, 3);
  block("ТВОЙ ОРАКУЛ   ·   tvoy-orakul.ru/arkan-2027", 1270, 24, cream, false, 1);

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG unavailable");
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "moy-2027.png";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function YearFrame({ page }: { page: YearPage }) {
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  async function download() {
    setState("saving");
    try {
      await saveFrame(page);
      setState("idle");
    } catch {
      setState("error");
    }
  }
  return <>
    <div className="yb-frame">
      <span>{page.kicker}</span>
      <h2>{page.title}</h2>
      <h3>{page.paragraphs[0]}</h3>
      <dl>{frameLabels.map((label, i) => <div key={label}>
        <dt>{label}</dt><dd>{page.paragraphs[i + 1]}</dd>
      </div>)}</dl>
      <blockquote>{page.question}</blockquote>
    </div>
    <div className="yb-frame-save">
      <button type="button" disabled={state === "saving"} onClick={download}>
        {state === "saving" ? "Сохраняем…" : "Сохранить карточку"}
      </button>
      <p role="status">{state === "error"
        ? "Не удалось сохранить картинку. Попробуйте ещё раз или сделайте снимок карточки."
        : "На картинке нет даты рождения и ссылки на вашу книгу."}</p>
    </div>
  </>;
}
