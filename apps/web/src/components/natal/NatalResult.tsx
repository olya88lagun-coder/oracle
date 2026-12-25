import type { NatalChart } from "@oracle/core/natal";
import { useId, type ReactNode } from "react";
import { ACTION_RECALCULATE, RESULT_TITLE, formatBirthMeta, sunMoonAscSummary } from "@/lib/natal-copy";
import type { NatalKeyRegistry } from "@/lib/natal-texts";
import type { QuickVariant } from "@/lib/natal-quick-pages";
import { NatalAnswer } from "./NatalAnswer";
import { NatalAspects } from "./NatalAspects";
import { NatalFocus } from "./NatalFocus";
import { NatalGlyph } from "./NatalGlyph";
import { NatalKeys } from "./NatalKeys";
import { NatalShareButton } from "./NatalShareButton";
import { NatalSpheres } from "./NatalSpheres";
import { NatalTable } from "./NatalTable";
import type { NatalBirth } from "./NatalWheel";
import { NatalWheelExplorer, WheelInvitation } from "./NatalWheelExplorer";

type Props = {
  chart: NatalChart;
  birth: NatalBirth;
  keyTexts?: NatalKeyRegistry; // опубликованные ключевые тексты; по умолчанию реестр из lib/natal-texts.ts
  titleId?: string; // id заголовка h2: на него ссылается обёртка результата; без параметра берётся свой уникальный
  onRecalculate?: () => void;
  answer?: QuickVariant; // страница быстрого расчёта: ответ (асцендент или лунный знак) над картой
  offer?: ReactNode; // блок продажи «Разбор натальной карты»: ведёт NatalCalculator, под ключевыми блоками
  guided?: boolean; // навигация и понятный порядок чтения на главной странице практики
  saveAction?: ReactNode; // «Сохранить в портрет» и его состояние: ведёт NatalCalculator, первым в ряду действий
};

export function NatalResult({ chart, birth, keyTexts, titleId, onRecalculate, saveAction, offer, answer, guided = false }: Props) {
  const ownId = useId();
  const headingId = titleId ?? `${ownId}-title`;
  const summary = sunMoonAscSummary(chart);
  const sectionId = (part: string) => `${ownId}-${part}`;
  const hasAscendant = chart.timeKnown && chart.ascendant !== null;

  return (
    <section className="natal-result" aria-labelledby={headingId}>
      <div className="natal-result__heading">
        <h2 id={headingId}>
          {RESULT_TITLE}
        </h2>
      </div>
      <p className="natal-result__meta">{formatBirthMeta(birth)}</p>
      <div className="natal-summary">
        <div className="natal-summary__item">
          <NatalGlyph id="sun" />
          <span>{summary.sun}</span>
        </div>
        <div className="natal-summary__item">
          <NatalGlyph id="moon" />
          <span>{summary.moon}</span>
        </div>
        <div className={hasAscendant ? "natal-summary__item" : "natal-summary__item natal-summary__item--muted"}>
          <span className="natal-summary__axis" aria-hidden="true">
            AC
          </span>
          <span>{summary.ascendant}</span>
        </div>
      </div>
      {answer && <NatalAnswer chart={chart} variant={answer} registry={keyTexts} />}
      {guided && (
        <nav className="natal-result__navigation" aria-label="Разделы натальной карты">
          <a href={`#${sectionId("wheel")}`}>Колесо и положения</a>
          <a href={`#${sectionId("meaning")}`}>Расшифровка</a>
          <a href={`#${sectionId("aspects")}`}>Аспекты</a>
          {offer && chart.timeKnown && <a href={`#${sectionId("offer")}`}>Полный разбор</a>}
        </nav>
      )}
      <div className="natal-result__details" id={guided ? sectionId("wheel") : undefined}>
        <NatalWheelExplorer chart={chart} birth={birth} keyTexts={keyTexts} />
        <WheelInvitation />
        <NatalTable chart={chart} registry={keyTexts} />
      </div>
      <NatalFocus chart={chart} reportShown={offer !== undefined && chart.timeKnown} />
      {guided && <div id={sectionId("meaning")} className="natal-result__anchor"><NatalKeys chart={chart} registry={keyTexts} /></div>}
      <NatalSpheres chart={chart} />
      {guided ? <div id={sectionId("aspects")} className="natal-result__anchor"><NatalAspects chart={chart} /></div> : <NatalAspects chart={chart} />}
      {!guided && <NatalKeys chart={chart} registry={keyTexts} />}
      {guided && offer ? <div id={sectionId("offer")} className="natal-result__anchor">{offer}</div> : offer}
      <div className="natal-actions">
        {saveAction}
        <NatalShareButton />
        <button type="button" className="natal-button" onClick={onRecalculate}>
          {ACTION_RECALCULATE}
        </button>
      </div>
    </section>
  );
}
