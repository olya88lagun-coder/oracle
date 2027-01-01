import type { Metadata } from "next";
import Link from "next/link";
import { LILA_SESSION_PRICE_KOPECKS, MATRIX_REPORT_PRICE_KOPECKS, NATAL_REPORT_PRICE_KOPECKS, THREAD_REPORT_PRICE_KOPECKS, YEAR_BOOK_PRICE_KOPECKS } from "@oracle/core";
import { DocumentPage, type DocumentSection } from "@/components/document/DocumentPage";
import { DISCLAIMER, formatRubles, OPERATOR, REFUND_DAYS } from "@/lib/legal";
import { breadcrumbJsonLd, publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";

export const metadata: Metadata = publicMetadata({
  title: "Контакты",
  description: "Кто стоит за сайтом «Твой оракул» и как связаться: исполнитель, ИНН, почта, платные услуги и цены.",
  path: "/contacts",
  image: SITE_PREVIEW_IMAGE,
});

export default function ContactsPage() {
  const sections: DocumentSection[] = [
    {
      title: "Исполнитель",
      className: "contact-primary",
      body: (
        <>
          <p>{OPERATOR.name}, самозанятая (плательщик налога на профессиональный доход). ИНН {OPERATOR.inn}.</p>
          <p className="contact-mail">
            <span className="contact-caption">Почта: </span>
            <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>.<span className="contact-response"> Отвечаем в течение двух рабочих дней.</span>
          </p>
        </>
      ),
    },
    {
      title: "Что это за сайт",
      body: (
        <p>
          «Твой оракул» — пространство символических практик для самопознания: матрица судьбы, совместимость, Лила, таро, натальная карта, нумерология и лунный
          календарь. Все практики открыты; дату рождения можно сохранить в <Link href="/portret">портрете</Link>, чтобы не вводить её заново.
        </p>
      ),
    },
    {
      title: "Услуги и оплата",
      className: "contact-services",
      body: (
        <>
          <p>
            «Разбор матрицы судьбы» — персональный текстовый разбор матрицы по дате рождения: семь глав о личности и центре, задаче, отношениях,
            деньгах и деле, роде, предназначениях и итоговый сценарий. Стоимость — {formatRubles(MATRIX_REPORT_PRICE_KOPECKS)}.
          </p>
          <p>
            Разбор покупается на странице <Link href="/matrica-sudby">матрицы судьбы</Link> после входа через VK ID. Оплата — на странице ЮKassa способами,
            которые она предлагает. Разбор готов в течение нескольких минут после оплаты и хранится в «Моём портрете». Чек «Мой налог» приходит на e-mail,
            указанный при покупке. Условия, порядок оказания и возвраты — в <Link href="/oferta">оферте</Link>.
          </p>
          <p>
            «Разбор натальной карты» — персональный текстовый разбор карты по дате, времени и месту рождения: девять глав о ядре карты, мышлении, любви,
            действии, деле и деньгах, росте, глубоких слоях, главных аспектах и итоговый сценарий. Стоимость — {formatRubles(NATAL_REPORT_PRICE_KOPECKS)}.
            Разбор покупается на странице <Link href="/natalnaya-karta">натальной карты</Link> после расчёта и входа через VK ID; нужно знать время
            рождения. Оплата и чек — как для разбора матрицы.
          </p>
          <p>
            «Мой 2027» — персональная электронная книга на календарный 2027 год. В книге — разбор аркана года, позиций Матрицы и личного года,
            двенадцать месяцев с практиками для отношений, работы и себя. Разовая цена — {formatRubles(YEAR_BOOK_PRICE_KOPECKS)} за одну дату.
            Купить книгу можно после расчёта на странице <Link href="/arkan-2027">аркана года</Link> и входа через VK ID. Оплата и чек — как для разбора матрицы.
          </p>
          <p>
            «Разбор нити» — персональный текстовый разбор по дате рождения: шесть глав — где вы сейчас и двенадцать личных месяцев, семь лет вперёд,
            прошлые годы, четыре периода жизни, ваш ритм, три правила и вопрос на год. Стоимость — {formatRubles(THREAD_REPORT_PRICE_KOPECKS)}. Разбор
            покупается на странице <Link href="/numerologiya/grafik-sudby">нити судьбы</Link> после расчёта и входа через VK ID. Текст собирается из
            готовых описаний и не является предсказанием или консультацией. Оплата и чек — как для разбора матрицы.
          </p>
          <p>
            «Сессия Лилы с проводником» — одна партия игры «Лила» с короткими абзацами проводника на ходах и итоговым выводом с файлом PDF. Стоимость —{" "}
            {formatRubles(LILA_SESSION_PRICE_KOPECKS)} за партию. Оплата — до начала партии, на странице <Link href="/lila/igra">игры</Link>, после входа
            через VK ID; чек и условия возврата — как для разбора, подробности в <Link href="/oferta">оферте</Link>.
          </p>
          <p>
            Деньги за любую услугу можно вернуть в течение {REFUND_DAYS} дней со дня оплаты, в том числе после того, как разбор или партия показаны:
            напишите на <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a> с e-mail, указанным при покупке. Подробности — в{" "}
            <Link href="/oferta">оферте</Link>.
          </p>
        </>
      ),
    },
  ];
  return <DocumentPage current="/contacts" title="Контакты" sections={sections} footnote={<p className="muted">{DISCLAIMER}</p>} wide jsonLd={breadcrumbJsonLd([{ name: "Контакты", path: "/contacts" }])} />;
}
