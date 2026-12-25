import { NATAL_KEY_SUMMARIES } from "@oracle/content/natal-keys";
import type { NatalChart } from "@oracle/core/natal";
import type { NatalChapterOutline, NatalChapterId } from "@oracle/core/natal-report";
import { sunMoonAscSummary } from "@/lib/natal-copy";
import { natalCoverPath } from "@/lib/natal-covers";
import { natalKeyId } from "@/lib/natal-texts";
import styles from "./NatalSales.module.css";

function engraving(key: string) {
  const slug = NATAL_KEY_SUMMARIES[key]?.slug;
  return slug ? natalCoverPath(slug) : null;
}

export function chapterArt(id: NatalChapterId, outline?: NatalChapterOutline) {
  const point = outline?.points[0];
  const ruler = outline?.houseDetails.find(({ house }) => house === 10);
  const image = point ? engraving(natalKeyId(point.body, point.sign))
    : ruler ? engraving(natalKeyId(ruler.ruler, ruler.rulerSign)) : null;
  return image ?? (id === "scenario" ? "/images/natal/report-scenario.webp" : "/images/natal/natal-hero-960.webp");
}

export function NatalBookCover({ chart, compact = false }: { chart: NatalChart; compact?: boolean }) {
  const solar = chart.points.find(({ id }) => id === "sun");
  const image = solar && engraving(natalKeyId("sun", solar.sign));
  const { sun } = sunMoonAscSummary(chart);
  return (
    <span className={compact ? `${styles.cover} ${styles.miniature}` : styles.cover} aria-hidden="true">
      <span className={styles.art} style={image ? { backgroundImage: `url("${image}")` } : undefined}>
        {!image && "☉"}
      </span>
      <span className={styles.bookTitle}>Натальная<br />карта</span>
      {!compact && <span className={styles.signature}>{sun}</span>}
    </span>
  );
}
