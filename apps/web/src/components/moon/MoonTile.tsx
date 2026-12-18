import Link from "next/link";
import { SIGN_NAMES } from "@/lib/lunar-calendar";
import { phaseImage, phaseThumbnailSrcSet } from "@/lib/moon-images";
import { MOON_PATH } from "@/lib/moon-paths";
import type { MoonTileData } from "@/lib/moon-tile";
import { MoonTileStreak } from "./MoonTileStreak";

// Плитка «Луна сегодня» на главной («Портал»): дышащая Луна, факты дня, неделя фазами и вход на «Луну сегодня».
// Данные считаются на сервере; строка серии появляется в браузере (MoonTileStreak). Без цен и без оценок дней
export function MoonTile({ data }: { data: MoonTileData }) {
  const percent = Math.round(data.illumination * 100);
  return (
    <section id="moon-portal" className="moon-portal" aria-labelledby="moon-portal-title">
      <div className="moon-portal__halo" aria-hidden="true">
        <span className="moon-portal__orbit" />
        {data.discImage && <img src={phaseImage(data.phase, 320) ?? data.discImage} srcSet={phaseThumbnailSrcSet(data.phase) ?? undefined} sizes="122px" alt="" width={122} height={122} loading="lazy" decoding="async" />}
      </div>
      <div className="moon-portal__body">
        <p className="moon-portal__eyebrow">Луна сегодня · {data.dateLabel}</p>
        <h2 id="moon-portal-title">{data.phaseName}, {data.lunarDay.number}-е сутки{data.lunarDay.symbol ? ` «${data.lunarDay.symbol}»` : ""}</h2>
        <p className="moon-portal__text">Луна {data.signName}. {data.until.label}.</p>
        <MoonTileStreak />
        <ul className="moon-portal__chips">
          <li>{percent} % света</li>
          <li>{SIGN_NAMES[data.sign]}</li>
          {data.rise && <li>Восход {data.rise}</li>}
        </ul>
        <ul className="moon-portal__week" aria-label="Фазы Луны на неделю">
          {data.week.map((day) => (
            <li key={day.date} className={`moon-portal__day${day.isToday ? " is-today" : ""}`}>
              {phaseImage(day.phase, 96) && <img src={phaseImage(day.phase, 96)!} srcSet={phaseThumbnailSrcSet(day.phase) ?? undefined} sizes="44px" alt="" width={44} height={44} loading="lazy" decoding="async" />}
              <span>{day.isToday ? "сегодня" : day.label}</span>
            </li>
          ))}
        </ul>
        <p className="moon-portal__cta"><Link className="button button--lavender" href={MOON_PATH}>Открыть Луну сегодня</Link></p>
      </div>
    </section>
  );
}
