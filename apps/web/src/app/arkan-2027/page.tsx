import type { Metadata } from "next";
import Link from "next/link";
import { preload } from "react-dom";
import { YearArcanaCatalog } from "@/components/year-arcana/YearArcanaCatalog";
import { YearCalculator } from "@/components/year-arcana/YearCalculator";
import { MATRIX_PATH } from "@/lib/arcana-paths";
import { PERSONAL_YEAR_PATH } from "@/lib/numerology";
import { jsonLdScript, publicMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { YEAR_FAQ, YEAR_PATH } from "@/lib/year-arcana";
import "./year.css";

export const metadata: Metadata = publicMetadata({
  title: "Аркан на 2027 год: рассчитать по дате рождения",
  description: "Какой аркан на 2027 год у вас? Рассчитайте личный аркан по дате рождения и центру Матрицы судьбы: значение, три совета и карточка. Бесплатно, без регистрации.",
  path: YEAR_PATH,
  image: { url: "/images/matrix/matrix-stone.webp", alt: "Мой аркан 2027 — Твой оракул", width: 1536, height: 1024 },
});

export default function YearPage() {
  // Картинка круга лежит в CSS-фоне и без подсказки находится поздно, а это вход рекламы
  preload("/images/matrix/matrix-stone-1000.webp", { as: "image", fetchPriority: "high" });
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebApplication", name: "Мой аркан 2027 года", url: `${SITE_URL}${YEAR_PATH}`, applicationCategory: "LifestyleApplication", operatingSystem: "Web", inLanguage: "ru", offers: { "@type": "Offer", price: "0", priceCurrency: "RUB" } },
      { "@type": "FAQPage", mainEntity: YEAR_FAQ.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })) },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Твой оракул", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Мой аркан 2027 года", item: `${SITE_URL}${YEAR_PATH}` },
      ] },
    ],
  };
  return <main className="year-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />
    <nav aria-label="Хлебные крошки" className="year-breadcrumb"><Link href="/">Главная</Link><span aria-hidden="true">/</span><span>Аркан 2027</span></nav>
    <YearCalculator />
    <section className="year-guide" aria-labelledby="year-guide-title">
      <div className="stack"><p className="eyebrow">Как пользоваться результатом</p><h2 id="year-guide-title">Как понять свой аркан на примере</h2><p>Допустим, у вас выпали «Влюблённые». Одна из тем этого аркана — выбор. Вспомните, когда в последний раз сказали «как тебе удобно», хотя уже знали, чего хотите сами.</p><p>В следующий раз попробуйте назвать свой вариант. «Мне удобнее в субботу утром. А тебе?» Посмотрите, изменится ли разговор.</p><p>Аркан года — это образ, не прогноз событий. Названия «Смерть», «Башня» и «Дьявол» не означают, что с вами случится несчастье.</p></div>
      <div className="year-method stack"><h3>Как мы считаем</h3><p>К дню и месяцу рождения прибавляем 11 — сумму цифр 2027 года. Затем прибавляем центр Матрицы. После каждого шага, пока число больше 22, складываем его цифры.</p><p>Для даты 14.03.1992 центр равен 13. Сначала считаем 14 + 3 + 11 = 28 → 10. Затем 13 + 10 = 23 → <strong>5, Иерофант</strong>.</p><p>В разных школах формулы отличаются. Мы используем тот же способ сложения, что и в <Link href={MATRIX_PATH}>нашей Матрице судьбы</Link>.</p><Link className="touch-link" href={PERSONAL_YEAR_PATH}>Личный год 2027 по нумерологии</Link><Link className="touch-link" href="/metodika">О текстах и методике сайта</Link></div>
    </section>
    <YearArcanaCatalog />
    <section className="year-faq" aria-labelledby="year-faq-title"><p className="eyebrow">О расчёте и книге</p><h2 id="year-faq-title">Вопросы об аркане года</h2>{YEAR_FAQ.map((item) => <details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</section>
    <p className="muted year-footnote">Практика для самопознания. Решения о здоровье, деньгах и отношениях опирайте на факты и свою ситуацию.</p>
  </main>;
}
