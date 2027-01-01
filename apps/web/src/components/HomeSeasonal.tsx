import Link from "next/link";
import { ECLIPSE_PATH } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import { moscowDate } from "@/lib/lunar-calendar-paths";
import { YearPromo } from "./year-arcana/YearPromo";
import styles from "./HomeSeasonal.module.css";

const seasons = [
  { from: "2027-02-01", through: "2027-02-21", title: "Затмения в феврале", dates: "6 и 21 февраля" },
  { from: "2027-07-05", through: "2027-08-17", title: "Летние затмения", dates: "18 июля, 2 и 17 августа" },
] as const;

// Only the featured slot is seasonal. The calendar stays in the catalog and search.
export function HomeSeasonal({ now }: { now: Date }) {
  const today = moscowDate(now);
  if (today <= "2027-01-31") {
    return <div className="home-seasonal"><YearPromo context="home" id="home-year" /></div>;
  }
  const season = seasons.find(({ from, through }) => from <= today && today <= through);
  if (!season) return null;

  return (
    <div className="home-seasonal">
      <section className={`home-year ${styles.eclipse}`} aria-labelledby="home-eclipses">
        <div className="home-year__copy">
          <p className="eyebrow">Натальная карта · 2027</p>
          <h2 id="home-eclipses">{season.title}</h2>
          <p>{season.dates}. Узнайте, в какой дом вашей карты попадает каждое затмение.</p>
        </div>
        <p className="home-year__cta">
          <Link className="button button--lavender" href={ECLIPSE_PATH} prefetch={false}>
            Открыть календарь затмений
          </Link>
        </p>
      </section>
    </div>
  );
}
