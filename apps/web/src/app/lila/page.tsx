import { GuidedLink } from "@/components/lila/GuidedLink";
import { LILA_CELLS } from "@oracle/content/lila";
import { LILA_CONCLUSION_CHAPTERS, LILA_CONCLUSION_TITLES, LILA_SESSION_PRICE_KOPECKS, LILA_SESSION_PRODUCT } from "@oracle/core";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Board } from "@/components/lila/Board";
import { CellArt } from "@/components/lila/CellArt";
import { LilaCellSearch } from "@/components/lila/LilaCellSearch";
import { LilaFaq, lilaFaqJsonLd } from "@/components/lila/LilaFaq";
import { LilaTryDice } from "@/components/lila/LilaTryDice";
import { Scene } from "@/components/Scene";
import { DISCLAIMER, formatRubles } from "@/lib/legal";
import { LILA_MODE_ROWS } from "@/lib/lila-modes";
import { lilaCellPath, LILA_GAME_PATH, LILA_PATH } from "@/lib/lila-paths";
import { jsonLdScript, lilaGameJsonLd, publicMetadata } from "@/lib/seo";
import { availableCellImages } from "@/server/lila-images";
import { salesEnabled } from "@/server/payments-deps";
import { DEMO_INTENTION } from "@/server/product-demos";
import { LILA_HOME_DESCRIPTION, LILA_HOME_TITLE } from "./lila-seo";
import "./lila-home.css";

export const metadata: Metadata = publicMetadata({
  title: LILA_HOME_TITLE,
  description: LILA_HOME_DESCRIPTION,
  path: LILA_PATH,
  absoluteTitle: true,
  image: { url: "/practices/lila.webp", alt: "Игровое поле Лилы с фишкой", width: 1200, height: 675 },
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
          <h1 className="display"><span className="lila-home-title-line">Игра Лила онлайн</span>{" "}<span className="lila-home-title-line">— путь по <span className="lila-home-keep">72 клеткам</span></span></h1>
          <p className="lead">Трансформационная игра Лила — практика самопознания. Выберите личный вопрос, бросайте кубик и исследуйте 72 клетки в своём темпе. Это размышление, а не предсказание.</p>
          <p className="row">
            <Link className="button" href={LILA_GAME_PATH}>Играть бесплатно <Icon name="arrow-right" /></Link>
            <a className="button button--ghost" href="#try">Попробовать бросок</a>
          </p>
          <ul className="lila-home-benefits" aria-label="Условия бесплатной игры">
            <li><Icon name="check" /> Можно играть одному</li>
            <li><Icon name="check" /> Без регистрации</li>
            <li><Icon name="check" /> Партия хранится в браузере</li>
          </ul>
          <p className="muted"><a href="#how">Как это устроено</a> · <a href="#field">Посмотреть поле</a> · <a href="#cells">72 клетки</a>{guided && <> · <a href="#guide-demo">Как помогает проводник</a></>}</p>
        </div>
        <Image className="lila-hero__art" src="/practices/lila.webp" alt="" width={1200} height={675} unoptimized priority />
      </div>

      <section className="card stack lila-home-section lila-home-trial" id="try" aria-labelledby="try-title">
        <h2 id="try-title">Попробуйте первый бросок</h2>
        <p>В игру входят с шестёркой. Бросьте кубик, чтобы почувствовать начало пути: проба ничего не сохраняет.</p>
        <LilaTryDice />
        {guided && (
          <details className="lila-home-details">
            <summary>Чем отличается ход с проводником?</summary>
            <p><strong>Без проводника.</strong> На клетке «Зависть» вы читаете её значение и размышляете, с кем себя сравниваете.</p>
            <p><strong>С проводником.</strong> Если ваш вопрос о смене работы, ИИ может спросить «Что вам хочется перенять у коллеги — его должность или возможность самому планировать день?»</p>
            <a className="text-link" href="#guide-demo">Посмотреть ход и итог партии →</a>
          </details>
        )}
      </section>

      <section className="lila-home-section stack" aria-labelledby="intent-title">
        <h2 id="intent-title">С каким вопросом начать?</h2>
        <p className="lila-home-lead">Не нужно искать правильное намерение. Начните с того, что сейчас занимает ваши мысли.</p>
        <div className="lila-home-intents">
          {[
            { cell: 17, title: "Отношения", question: "Что я хочу прояснить в отношениях?" },
            { cell: 20, title: "Работа и деньги", question: "Что поможет мне действовать увереннее?" },
            { cell: 15, title: "Выбор", question: "Что для меня важно в этой ситуации?" },
            { cell: 10, title: "Самопознание", question: "Чему я хочу уделить больше внимания?" },
          ].map(({ cell, title, question }) => {
            const art = LILA_CELLS.find((item) => item.number === cell);
            return <article className="lila-home-intent" key={title}>
              {art && <CellArt cell={art} size="card" available={images} decorative />}
              <div><h3>{title}</h3><p>«{question}»</p></div>
            </article>;
          })}
        </div>
        <Link className="text-link" href="/blog/kak-sformulirovat-namerenie-dlya-lily">Посмотреть примеры намерений <Icon name="arrow-right" /></Link>
      </section>

      <section className="lila-home-section stack" id="how" aria-labelledby="how-title">
        <h2 id="how-title">Как играть в Лилу онлайн</h2>
        <ol className="lila-home-steps">
          <li><Icon name="message-circle" size={24} /><h3>Выберите намерение</h3><p>Один личный вопрос, к которому вы готовы возвращаться.</p></li>
          <li><Icon name="dice-6" size={24} /><h3>Бросайте кубик</h3><p>Чтобы начать, нужна шестёрка. Затем фишка движется по полю.</p></li>
          <li><Icon name="list" size={24} /><h3>Исследуйте клетку</h3><p>Читайте короткий текст и вопрос для размышления. Записать мысль можно, но не обязательно.</p></li>
          <li><Icon name="arrow-up-right" size={24} /><h3>Проходите свой путь</h3><p>Стрелы поднимают, змеи возвращают к теме. Цель — клетка 68: точным броском или по стреле с клетки 54.</p></li>
        </ol>
        <p>Подробно разобрали <Link href="/blog/kak-igrat-v-lilu-onlain">правила игры Лила онлайн</Link>: вход на поле, змеи и стрелы, повторные визиты и завершение партии.</p>
        <details className="lila-home-details"><summary>Чем Лила не является <Icon name="chevron-down" /></summary>
          <ul><li>Не гадание: клетки не говорят, что произойдёт, а задают вопросы для размышления.</li><li>Не чат: порядок игры задают поле и кубик, а вы сами решаете, что записать.</li><li>Не замена психолога или врача: игра помогает собрать мысли, но не лечит и не ставит оценок.</li></ul>
        </details>
      </section>

      <section className="lila-home-section stack" aria-labelledby="field">
        <h2 id="field">Поле игры Лила</h2>
        <div className="lila-home-field">
          <div className="lila-home-board"><Board current={1} variant="full" /><Board current={1} variant="compact" /></div>
          <div className="lila-home-field-copy stack">
            <h3>72 клетки — один личный вопрос</h3>
            <p>На каждой клетке есть своя тема, вопрос и возможность записать наблюдение.</p>
            <div className="lila-home-field-key"><span className="lila-home-key-arrow"><Icon name="arrow-up-right" size={22} /></span><div><strong>Стрелы</strong><p>Переносят на другое место поля.</p></div></div>
            <div className="lila-home-field-key"><span className="lila-home-key-snake"><Icon name="arrow-right" size={22} /></span><div><strong>Змеи</strong><p>Возвращают к теме для размышления.</p></div></div>
            <div className="lila-home-field-key"><span className="lila-home-key-goal">68</span><div><strong>Цель игры</strong><p>Космическое Сознание — клетка 68.</p></div></div>
            <p className="row"><Link className="button button--lavender" href={LILA_GAME_PATH}>Играть бесплатно</Link><a className="text-link" href="#cells">Значения клеток</a></p>
            <Link className="text-link" href="/blog/zmei-i-strely-lily">Все змеи и стрелы Лилы <Icon name="arrow-right" /></Link>
          </div>
        </div>
      </section>

      {guided && <section className="lila-home-section stack" aria-labelledby="modes-title">
        <h2 id="modes-title">Два способа играть</h2>
        <div className="lila-modes lila-home-modes">
          <article className="lila-home-mode stack">
            <div className="lila-home-mode-head"><h3>Без проводника</h3><p className="lila-home-price">Бесплатно</p></div>
            <p>Самостоятельная игра в вашем темпе. Можно начать без регистрации.</p>
            <ul className="lila-home-feature-list">{["Поле, кубик и тексты всех 72 клеток", "Вопросы для размышления и три вопроса для повторных визитов", "Ваши записи и история партии", "Картинка «Мой путь»"].map((item) => <li key={item}><Icon name="check" />{item}</li>)}</ul>
            <p className="muted">Гостевая партия хранится в браузере; через VK ID её можно сохранить в портрете.</p>
            <Link className="button button--ghost" href={LILA_GAME_PATH}>Играть бесплатно</Link>
          </article>
          <article className="lila-home-mode lila-home-mode--guided stack">
            <div className="lila-home-mode-head"><h3>С проводником</h3><p className="lila-home-price">{formatRubles(LILA_SESSION_PRICE_KOPECKS)} <small>за одну новую партию</small></p></div>
            <p>Те же правила поля, но ИИ связывает ваши ходы с намерением.</p>
            <ul className="lila-home-feature-list">{["Всё из бесплатной игры", "Комментарий ИИ к каждому ходу с учётом вашего вопроса", "Итог из четырёх глав после завершения", "PDF с итогом"].map((item) => <li key={item}><Icon name="check" />{item}</li>)}</ul>
            <p className="muted">Вход через VK ID, разовая оплата до начала. Намерение и записи передаются GigaChat для подготовки текста.</p>
            <GuidedLink source="landing">Играть с проводником · {formatRubles(LILA_SESSION_PRICE_KOPECKS)}</GuidedLink>
            <p className="muted">Сначала формулируете вопрос, оплата — на следующем шаге.</p>
            <Link className="text-link" href="/lila/primer">Посмотреть пример итога и PDF <Icon name="arrow-right" /></Link>
          </article>
        </div>
        <details className="lila-home-details lila-home-comparison">
          <summary>Что вы получите в каждом режиме <Icon name="chevron-down" /></summary>
          <div className="lila-modes-table-wrap">
            <table className="lila-modes-table" role="table">
              <caption>Что вы получите в каждом режиме</caption>
              <thead><tr><th scope="col">Что</th><th scope="col">Без проводника</th><th scope="col">С проводником</th></tr></thead>
              <tbody>{LILA_MODE_ROWS.map((row) => <tr key={row.what}><th scope="row">{row.what}</th><td data-label="Без проводника">{row.free}</td><td data-label="С проводником">{row.guided}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
        <p className="muted">В обоих режимах одинаковые правила поля. Проводник предлагает гипотезы для размышления и не предсказывает исход вашего вопроса.</p>
      </section>}

      {guided && <section className="lila-home-section stack" id="guide-demo" aria-labelledby="demo-title">
        <h2 id="demo-title">Как отвечает проводник</h2>
        <p className="lila-home-lead">Пример, а не настоящая партия: вопрос, ход и запись придуманы, абзац составлен вручную по тем же правилам, что получает ИИ.</p>
        <div className="lila-home-demo">
          <div className="lila-home-demo-path">
            <h3>От вопроса к наблюдению</h3>
            <p className="lila-home-demo-intention">«{DEMO_INTENTION}»</p>
            <div className="lila-home-demo-cells">
              {[12, 8].map((number) => {
                const cell = LILA_CELLS.find((item) => item.number === number);
                return cell && <div key={number} className="lila-home-demo-cell"><CellArt cell={cell} size="card" available={images} decorative /><span>{cell.number} · {cell.name}</span></div>;
              })}
            </div>
            <p>Кубик — 6. Клетка 12 «Зависть», змея ведёт на клетку 8 «Алчность».</p>
            <p className="lila-home-note"><small>Запись игрока</small>«Вижу, как сравнение отвлекает от моего плана.»</p>
          </div>
          <div className="lila-home-guide"><small>Проводник · пример</small><p>{DEMO_GUIDE}</p><p className="muted">В вашей партии формулировки будут другими.</p></div>
        </div>
        <div className="lila-home-report">
          <div className="lila-home-report-art" aria-hidden="true">
            <div className="lila-home-report-book"><Image src="/practices/lila.webp" alt="" width={1200} height={675} unoptimized /><div><small>Твой оракул</small><strong>Мой путь</strong><span>Итог игры Лила</span></div></div>
            <div className="lila-home-report-page"><small>Пример итога</small><strong>Четыре главы</strong>{LILA_CONCLUSION_CHAPTERS.map((id) => <span key={id}>{LILA_CONCLUSION_TITLES[id]}</span>)}</div>
          </div>
          <div className="stack lila-home-report-copy">
            <h3>Ваш итог после партии</h3>
            <p>Четыре главы: намерение и путь, повторяющиеся темы, ваши наблюдения, вывод и шаг на неделю. Итог можно читать на сайте и скачать в PDF.</p>
            <p className="muted">Иллюстрация итога. Настоящий демонстрационный разбор по вымышленной партии доступен по ссылке.</p>
            <p className="row"><Link className="button button--lavender" href="/lila/primer">Посмотреть пример итога и PDF</Link><a className="text-link" href="/examples/lila.pdf" download>Скачать пример PDF</a></p>
          </div>
        </div>
        <details className="lila-home-details"><summary>Сколько длится партия и можно ли продолжить позже? <Icon name="chevron-down" /></summary>
          <p>Времени не ограничено, темп задаёте вы. Завершить партию и получить итог можно с десятого хода; всего в партии — не больше 120 ходов.</p>
          <p>Партию можно прервать и продолжить позже: партия с проводником хранится в вашем портрете и при следующем входе в игру откроется с того же хода.</p>
        </details>
      </section>}

      <section className="card stack lila-home-section lila-home-catalog" aria-labelledby="cells">
        <h2 id="cells">72 клетки</h2>
        <p>Узнайте значения всех 72 клеток Лилы. Найдите клетку по номеру или названию: на каждой странице — значение, вопросы для размышления, пример из жизни и положение на поле. Разобраться в общей карте поможет <Link className="text-link" href="/blog/kletki-lily-znachenie">справочник всех 72 клеток Лилы</Link>.</p>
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

      <section className="lila-home-closing stack" aria-labelledby="closing-title">
        <h2 id="closing-title">Начните со своего вопроса</h2>
        <p>Бесплатная самостоятельная игра доступна без регистрации. Выберите намерение и сделайте первый бросок.</p>
        <Link className="button button--lavender" href={LILA_GAME_PATH}>Играть бесплатно <Icon name="arrow-right" /></Link>
      </section>
      <p className="muted">{DISCLAIMER}</p>
    </Scene>
  );
}
