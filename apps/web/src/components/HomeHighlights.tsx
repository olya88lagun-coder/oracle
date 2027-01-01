import Link from "next/link";
import { SOLAR_PATH } from "@/app/natalnaya-karta/solyar/content";
import { HomeSeasonal } from "./HomeSeasonal";
import styles from "./HomeHighlights.module.css";

export function HomeHighlights({ now }: { now: Date }) {
  return (
    <div className={styles.highlights}>
      <HomeSeasonal now={now} />
      <section className={`home-solar ${styles.solar}`} aria-labelledby="home-solar-title">
        <div className={styles.copy}>
          <p className="eyebrow">Ко дню рождения</p>
          <h2 id="home-solar-title">Соляр на год</h2>
          <p>Узнайте, в какой день и час начнётся ваш солнечный год и с какой темой он связан.</p>
        </div>
        <Link className="button" href={SOLAR_PATH} prefetch={false}>
          Рассчитать соляр бесплатно
        </Link>
      </section>
    </div>
  );
}
