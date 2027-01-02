import { NATAL_KEY_SUMMARIES } from "@oracle/content/natal-keys";
import type { NatalChart, SignId } from "@oracle/core/natal";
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
  // Prefer the career ruler, then the income or daily work ruler to avoid reusing a chapter portrait.
  const houses = outline?.houseDetails ?? [];
  const career = houses.find(({ house }) => house === 10);
  const ruler = id === "work"
    ? [career, ...houses].find(detail => detail && ["moon", "saturn", "neptune", "pluto"].includes(detail.ruler)) ?? career
    : undefined;
  const image = point ? engraving(natalKeyId(point.body, point.sign))
    : ruler ? engraving(natalKeyId(ruler.ruler, ruler.rulerSign)) : null;
  return image ?? (id === "scenario" ? "/images/natal/report-scenario.webp" : "/images/natal/natal-hero-960.webp");
}

export function NatalBookCover({ chart, compact = false }: { chart: NatalChart; compact?: boolean }) {
  const sign = chart.points.find(({ id }) => id === "sun")?.sign;
  return <BookCoverFace sign={sign} compact={compact} sun={sunMoonAscSummary(chart).sun} />;
}

export function BookCoverFace({ sign, sun, compact = true }: { sign?: SignId; sun?: string; compact?: boolean }) {
  const image = sign && engraving(natalKeyId("sun", sign));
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
