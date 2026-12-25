"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import type { NatalChart, SignId } from "@oracle/core/natal";
import { sunMoonAscSummary } from "@/lib/natal-copy";
import { natalCoverPath } from "@/lib/natal-covers";
import { keyTextFor } from "@/lib/natal-texts";

const traits: Record<SignId, string> = {
  aries: "Смелость Овна", taurus: "Стойкость Тельца", gemini: "Любознательность Близнецов",
  cancer: "Забота Рака", leo: "Яркость Льва", virgo: "Точность Девы",
  libra: "Дипломатичность Весов", scorpio: "Глубина Скорпиона", sagittarius: "Свободолюбие Стрельца",
  capricorn: "Решимость Козерога", aquarius: "Независимость Водолея", pisces: "Чуткость Рыб",
};

type SymbolItem = { label: string; trait: string; headline: string; src: string };

function symbols(chart: NatalChart): SymbolItem[] {
  if (!chart.timeKnown || !chart.ascendant) return [];
  const labels = sunMoonAscSummary(chart);
  const seen = new Set<SignId>();
  return (["sun", "moon", "ascendant"] as const).flatMap(body => {
    const point = body === "ascendant" ? chart.ascendant : chart.points.find(p => p.id === body);
    if (!point) return [];
    const src = natalCoverPath(keyTextFor(body, point.sign)?.href.split("/").pop() ?? "");
    const trait = seen.has(point.sign)
      ? (body === "moon" ? "Эмоции и привычки" : "Первое впечатление")
      : traits[point.sign];
    seen.add(point.sign);
    return src ? [{ src, label: labels[body], trait, headline: traits[point.sign] }] : [];
  });
}

// Only the three public symbols are drawn. Never capture the surrounding result or its metadata.
async function postcard(items: SymbolItem[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const images = await Promise.all(items.map(async item => {
    const image = new window.Image();
    image.src = item.src;
    await image.decode();
    return image;
  }));
  const bg = ctx.createRadialGradient(540, 600, 40, 540, 600, 860);
  bg.addColorStop(0, "#382837");
  bg.addColorStop(1, "#100e15");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1440);
  ctx.strokeStyle = "#bc9764";
  ctx.lineWidth = 2;
  ctx.strokeRect(44, 44, 992, 1352);
  ctx.strokeRect(54, 54, 972, 1332);
  ctx.textAlign = "center";
  ctx.fillStyle = "#edcc98";
  ctx.font = "34px Georgia, serif";
  ctx.fillText("✦   Т В О Й   О Р А К У Л   ✦", 540, 163);
  ctx.font = "78px Georgia, serif";
  ctx.fillStyle = "#f4eade";
  ctx.fillText("Мой небесный портрет", 540, 300, 900);
  items.forEach(({ label, trait }, i) => {
    const y = 526 + i * 264;
    ctx.save();
    ctx.beginPath();
    ctx.arc(246, y, 114, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.clip();
    ctx.drawImage(images[i]!, 134, y - 112, 224, 224);
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillStyle = "#edcc98";
    ctx.font = "36px Arial, sans-serif";
    ctx.fillText(label, 412, y - 16, 550);
    ctx.fillStyle = "#fff4e4";
    ctx.font = "48px Georgia, serif";
    ctx.fillText(trait, 412, y + 50, 550);
  });
  ctx.textAlign = "center";
  ctx.font = "36px Georgia, serif";
  ctx.fillText("tvoy-orakul.ru", 540, 1312);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(), "image/png"));
}

export function NatalPortrait({ chart }: { chart: NatalChart }) {
  const items = useMemo(() => symbols(chart), [chart]);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    const prepare = () => {
      postcard(items).then(blob => {
        if (current) setFile(new File([blob], "tvoy-orakul.png", { type: "image/png" }));
      }).catch(() => { if (current) setMessage("Не удалось подготовить открытку. Обновите страницу."); });
    };
    if (items.length === 3) prepare();
    return () => { current = false; };
  }, [items]);
  if (items.length !== 3) return null;

  async function send(share: boolean) {
    if (!file) return;
    setBusy(true);
    setMessage("");
    try {
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
        if (share) setMessage("Отправка здесь недоступна. Поделитесь скачанным изображением.");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setMessage("Попробуйте сохранить открытку на устройство.");
    } finally { setBusy(false); }
  }

  return <section className="sky-portrait" aria-label="Ваш небесный портрет">
    <div className="sky-trio">
      {items.map(item => <figure key={item.label}>
        <Image src={item.src} alt="" width={184} height={184} unoptimized />
        <figcaption>{item.label}</figcaption>
      </figure>)}
    </div>
    <div>
      <h3>Ваш небесный портрет</h3>
      <p>{[...new Set(items.map(item => item.headline))].join(". ")}.</p>
      <div className="sky-actions">
        <button type="button" disabled={!file || busy} onClick={() => void send(false)}>Сохранить открытку</button>
        <button type="button" disabled={!file || busy} onClick={() => void send(true)}>Поделиться</button>
      </div>
      <small role="status">{message || "На открытке только символы и знаки. Дата, время и город останутся у вас."}</small>
    </div>
  </section>;
}
