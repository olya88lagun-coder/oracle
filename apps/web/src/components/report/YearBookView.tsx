import { arcanumByNumber } from "@oracle/content";
import type { YearPage } from "@oracle/db";
import Image from "next/image";
import { arcanumImage } from "@/lib/arcana-paths";
import { formatIsoDate } from "@/lib/report-offer";
import { seasonImage, topics } from "@/lib/year-page";
import { ReportPdfLink } from "./ReportPdfLink";
import "./year-reader.css";

export function YearBookView({ pages, birth, purchaseId, legacy, revised }: { legacy?: boolean; revised?: boolean; pages: YearPage[]; birth: string; purchaseId: string }) {
  const months = pages.filter(p => p.month);
  return <article className="yb-reader">
    <header className="yb-jacket">
      <p>Твой оракул</p><h1>Мой 2027</h1><p>{pages[0]?.kicker}</p>
      <span>Для даты рождения {formatIsoDate(birth)}</span>
    </header>
    <nav id="contents" aria-label="Оглавление книги">
      <ReportPdfLink purchaseId={purchaseId} product="year_book_2027" revised={revised} />
      {legacy && <p>{revised ? "Вторая редакция. " : "В книге появились новые примеры и задания. "}
        <a className="touch-link" href={`/portret/razbor/${purchaseId}${revised ? "" : "?edition=2"}`}>{revised ? "Вернуться к первой редакции" : "Открыть новую редакцию бесплатно"}</a>
      </p>}
      <h2>Календарь</h2>
      <div>{months.map(p => <a href={"#" + p.id} key={p.id}>{p.kicker}</a>)}</div>
      <details><summary>Все главы и практики</summary>
        {pages.filter(p => !p.month).map(p => <a key={p.id} href={"#" + p.id}>{p.title}</a>)}
      </details>
    </nav>
    {pages.map((p, index) => <section key={p.id} id={p.id} className="yb-leaf">
      {p.month ? <Image className="yb-land" width={920} height={222} src={"/year-book/" + seasonImage(p.month)} alt="" unoptimized /> :
        p.card ? <Image className="yb-seal" width={116} height={116} src={arcanumImage(arcanumByNumber(p.card), "card")} alt="" /> : null}
      <div className="yb-text">
        <span>{p.kicker}</span>
        <h2>{p.title}</h2>
        {p.paragraphs.map((line,i) => <p key={i} className={p.month && i === 1 ? "yb-key" : undefined}>
          {p.month && i >= 2 && i <= 4 ? <strong>{topics[i - 2]}. </strong> : null}{line}
        </p>)}
        {p.question && <blockquote>{p.question}</blockquote>}
        <footer><a href="#contents">К оглавлению</a><span>{index + 2} / {pages.length + 1}</span></footer>
      </div>
    </section>)}
    <ReportPdfLink purchaseId={purchaseId} product="year_book_2027" revised={revised} />
  </article>;
}
