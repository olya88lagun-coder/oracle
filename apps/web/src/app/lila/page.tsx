import { LILA_CELLS } from "@oracle/content/lila";
import { LILA_SESSION_PRICE_KOPECKS, LILA_SESSION_PRODUCT } from "@oracle/core";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Board } from "@/components/lila/Board";
import { CellArt } from "@/components/lila/CellArt";
import { LilaCellSearch } from "@/components/lila/LilaCellSearch";
import { LilaFaq, lilaFaqJsonLd } from "@/components/lila/LilaFaq";
import { LilaTryDice } from "@/components/lila/LilaTryDice";
import { Scene } from "@/components/Scene";
import { DISCLAIMER, formatRubles } from "@/lib/legal";
import { LILA_MODE_ROWS } from "@/lib/lila-modes";
import { lilaCellPath, LILA_GAME_PATH, LILA_PATH } from "@/lib/lila-paths";
import { jsonLdScript, lilaGameJsonLd, publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";
import { availableCellImages } from "@/server/lila-images";
import { salesEnabled } from "@/server/payments-deps";
import { DEMO_INTENTION } from "@/server/product-demos";

export const metadata: Metadata = publicMetadata({
  title: "Игра Лила онлайн — играть бесплатно, поле из 72 клеток",
  description: "Играйте в Лилу онлайн бесплатно, одному и без регистрации: выберите намерение, бросайте кубик и проходите 72 клетки с вопросами для размышления.",
  path: LILA_PATH,
  absoluteTitle: true,
  image: SITE_PREVIEW_IMAGE,
});

// Продажа зависит от настроек работающего сервера, а не окружения сборки.
export const dynamic = "force-dynamic";

// Демонстрационный абзац написан вручную по правилам GUIDE_SYSTEM из packages/ai/src/lila-prompt.ts (350–550 знаков, гипотезы, змея названа, встречный вопрос)
const DEMO_GUIDE = "Вы пришли сюда по змее с «Зависти», и это может перекликаться с вашей прошлой записью: «Сравниваю свой темп с чужим». Часто сравнение незаметно подменяет собственный план чужим: неделя начинает строиться под то, сколько успевают другие, а не под ваши силы и сроки. Стоит заметить, чьи результаты сейчас кажутся вам мерилом. Что останется в вашем плане, если убрать из него этот ориентир?";

export default function LilaPage() {
  const images = availableCellImages();
  const guided = salesEnabled(LILA_SESSION_PRODUCT);
  return (
    <Scene art={false}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(lilaGameJsonLd()) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(lilaFaqJsonLd(guided)) }} />
      <div className="lila-hero">
        <div className="scene__intro stack">
          <p className="eyebrow eyebrow--line">Практика</p>
          <h1 className="display">Игра Лила онлайн — путь по 72 клеткам</h1>
          <p className="lead">
            Сформулируйте намерение, бросайте кубик и проходите путь по 72 клеткам: у каждой — тема, вопрос и, при желании, ваша запись. Это способ посмотреть на свой вопрос по-новому, а не предсказание.
          </p>
          <p className="row">
            <Link className="button" href={LILA_GAME_PATH}>
              Играть
            </Link>
            <a className="button button--ghost" href="#try">
              Попробовать бросок
            </a>
          </p>
          <p className="muted">
            Без регистрации · партия сохраняется в вашем браузере · <a href="#how">Как это устроено</a>
          </p>
        </div>
        <Image className="lila-hero__art" src="/practices/lila.webp" alt="" width={1200} height={675} unoptimized priority />
      </div>

      <section className="card stack" id="try" aria-labelledby="try-title">
        <h2 id="try-title">Попробуйте первый бросок</h2>
        <p>В игру входят с шестёркой. Бросьте кубик здесь, чтобы почувствовать начало пути: проба ничего не сохраняет.</p>
        <LilaTryDice />
      </section>

      <section className="card stack" id="how" aria-labelledby="how-title">
        <h2 id="how-title">Как играть</h2>
        <ol>
          <li>Выберите намерение — один личный вопрос, к которому вы готовы возвращаться.</li>
          <li>Бросайте кубик. Чтобы начать, нужна шестёрка.</li>
          <li>На каждой клетке — короткий текст и вопрос для размышления. Записать мысль можно, но не обязательно.</li>
          <li>Стрелы поднимают на другую клетку, змеи возвращают к теме, которая просит внимания. Цель пути — клетка 68: на неё можно прийти точным броском или по стреле с клетки 54.</li>
        </ol>
        <p>Подробно разобрали <Link href="/blog/kak-igrat-v-lilu-onlain">правила игры Лила онлайн</Link>: вход на поле, змеи и стрелы, повторные визиты и завершение партии.</p>
      </section>

      <section className="card stack" aria-labelledby="not-title">
        <h2 id="not-title">Чем Лила не является</h2>
        <ul>
          <li>Не гадание: клетки не говорят, что произойдёт, а задают вопросы для размышления.</li>
          <li>Не чат: порядок игры задают поле и кубик, а вы сами решаете, что записать.</li>
          <li>Не замена психолога или врача: игра помогает собрать мысли, но не лечит и не ставит оценок.</li>
        </ul>
      </section>

      {guided && <section className="card stack" aria-labelledby="modes-title">
        <h2 id="modes-title">Два способа играть</h2>
        <div className="lila-modes">
          <div className="stack"><h3>Без проводника · бесплатно</h3><p>Поле, кубик, тексты клеток, три вопроса для повторных визитов и ваши записи. Можно начать без регистрации. Гостевая партия хранится в браузере; через VK ID её можно сохранить в портрете.</p><p><Link className="button button--ghost" href={LILA_GAME_PATH}>Играть бесплатно</Link></p></div>
          <div className="stack"><h3>С проводником · {formatRubles(LILA_SESSION_PRICE_KOPECKS)}</h3><p>Одна новая партия. ИИ связывает ходы с намерением. После завершения — четыре главы: «Намерение и путь», «Что повторялось», «Что вы замечали», «Вывод и шаг на неделю», а также PDF.</p><p>Вход через VK ID и разовая оплата до начала. Намерение и записи передаются GigaChat для подготовки текста.</p><p><Link className="button button--lavender" href={LILA_GAME_PATH}>Играть с проводником · {formatRubles(LILA_SESSION_PRICE_KOPECKS)}</Link></p><p className="muted">Сначала формулируете вопрос, оплата — на следующем шаге.</p><Link className="text-link" href="/lila/primer">Посмотреть пример итога и PDF</Link></div>
        </div>
        <div className="lila-modes-table-wrap">
          <table className="lila-modes-table" role="table">
            <caption>Что вы получите в каждом режиме</caption>
            <thead>
              <tr><th scope="col">Что</th><th scope="col">Без проводника</th><th scope="col">С проводником</th></tr>
            </thead>
            <tbody>
              {LILA_MODE_ROWS.map((row) => (
                <tr key={row.what}><th scope="row">{row.what}</th><td data-label="Без проводника">{row.free}</td><td data-label="С проводником">{row.guided}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">В обоих режимах одинаковые правила поля. Проводник предлагает гипотезы для размышления и не предсказывает исход вашего вопроса.</p>
      </section>}

      {guided && <section className="card stack" aria-labelledby="demo-title">
        <p className="eyebrow">Пример, а не настоящая партия</p>
        <h2 id="demo-title">Как отвечает проводник</h2>
        <p>Вопрос, ход и запись придуманы, абзац проводника составлен вручную по тем же правилам, что получает ИИ. В вашей партии формулировки будут другими.</p>
        <ol className="lila-demo">
          <li><small>Намерение</small><p>«{DEMO_INTENTION}»</p></li>
          <li><small>Ход</small><p>Кубик — 6. Клетка 12 «Зависть», змея ведёт на клетку 8 «Алчность».</p></li>
          <li className="lila-demo__guide"><small>Проводник · пример</small><p>{DEMO_GUIDE}</p></li>
          <li><small>Запись игрока</small><p>«Вижу, как сравнение отвлекает от моего плана.»</p></li>
        </ol>
        <p>Сколько длится партия: времени не ограничено, темп задаёте вы. Завершить партию и получить итог можно с десятого хода; всего в партии — не больше 120 ходов.</p>
        <p>Партию можно прервать и продолжить позже: партия с проводником хранится в вашем портрете и при следующем входе в игру откроется с того же хода.</p>
      </section>}

      <section className="stack" aria-labelledby="field">
        <h2 id="field">Поле Лилы</h2>
        <Board current={1} variant="full" />
        <Board current={1} variant="compact" />
      </section>

      <section className="card stack" aria-labelledby="cells">
        <h2 id="cells">72 клетки</h2>
        <p>Хотите разобраться в устройстве поля и значениях клеток? Откройте <Link className="text-link" href="/blog/kletki-lily-znachenie">справочник всех 72 клеток Лилы</Link>: как читать их темы, вопросы, змей и стрел.</p>
        <LilaCellSearch
          cells={LILA_CELLS.map((cell) => ({
            number: cell.number,
            name: cell.name,
            text: cell.about,
            tile: (
              <Link className="lila-tile" href={lilaCellPath(cell)}>
                <span className="lila-tile__art">
                  <CellArt cell={cell} size="thumb" available={images} decorative />
                  <span className="lila-tile__number">{cell.number}</span>
                </span>
                <span className="lila-tile__sep"> · </span>
                <span className="lila-tile__name">{cell.name}</span>
              </Link>
            ),
          }))}
        />
      </section>

      <LilaFaq guided={guided} />

      <p className="muted">{DISCLAIMER}</p>
    </Scene>
  );
}
