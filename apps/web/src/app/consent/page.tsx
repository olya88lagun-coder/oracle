import type { Metadata } from "next";
import Link from "next/link";
import { DocumentPage, type DocumentSection } from "@/components/document/DocumentPage";
import { DATA_STORAGE, DISCLAIMER, LEGAL_DATES, LEGAL_VERSIONS, LOGIN_CONSENT_RECIPIENTS, OPERATOR } from "@/lib/legal";
import { publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = publicMetadata({
  title: "Согласие на обработку персональных данных",
  description: "Текст согласия на обработку персональных данных, которое даётся при входе на сайт «Твой оракул».",
  path: "/consent",
  image: SITE_PREVIEW_IMAGE,
  robots: { index: false, follow: true },
});

export default function ConsentPage() {
  const host = new URL(SITE_URL).host;
  const sections: DocumentSection[] = [
    { title: "Какие данные", body: <p>Идентификатор и имя в VK ID; дата рождения, а для натальной карты — время и место рождения, если я сохраню их в портрете; если я играю в «Лилу» после входа — намерение, ходы партии и записи мыслей; дата и время согласия.</p> },
    { title: "Зачем", body: <p>Чтобы входить на сайт, хранить мои дату, время и место рождения и показывать мне расчёты символических практик в портрете, а также сохранять мои партии и записи в «Лиле».</p> },
    {
      title: "Что с ними делают",
      body: (
        <>
          <p>
            Сбор, запись, систематизация, хранение, уточнение, использование, удаление. Данные хранятся {DATA_STORAGE}.{" "}
            {LOGIN_CONSENT_RECIPIENTS.length === 0
              ? "Для работы сайта данные третьим лицам не передаются, кроме случаев, предусмотренных законом."
              : "Для работы сайта данные передаются:"}
          </p>
          {LOGIN_CONSENT_RECIPIENTS.length > 0 && (
            <ul>
              {LOGIN_CONSENT_RECIPIENTS.map((recipient) => (
                <li key={recipient.name}>
                  {recipient.name} — {recipient.what}; {recipient.why}.
                </li>
              ))}
            </ul>
          )}
          {LOGIN_CONSENT_RECIPIENTS.length > 0 && <p>Другим лицам данные не передаются, кроме случаев, предусмотренных законом.</p>}
          <p>Данные для оплаты и подготовки платных разборов передаются только если я покупаю разбор или платную партию, на основании оферты; кому и что передаётся — в разделе 6 политики. Яндекс.Метрика и пиксель VK Рекламы описаны в политике: они подключаются при открытии страницы.</p>
        </>
      ),
    },
    {
      title: "Срок и отзыв",
      body: (
        <p>
          Согласие действует до отзыва. Отозвать его и удалить данные можно на странице <Link href="/portret/delete">«Удалить мои данные»</Link>{" "}
          или письмом на <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a> — по письму данные удаляются в течение 30 дней.
        </p>
      ),
    },
  ];
  return (
    <DocumentPage
      current="/consent"
      title="Согласие на обработку персональных данных"
      version={
        <>
          Редакция {LEGAL_VERSIONS.consent} от {LEGAL_DATES.consent}
        </>
      }
      intro={
        <p>
          Отмечая согласие на сайте {host}, я свободно, своей волей и в своём интересе даю {OPERATOR.name} (ИНН {OPERATOR.inn}, далее —
          оператор) согласие на обработку моих персональных данных на условиях ниже и <Link href="/privacy">политики обработки персональных данных</Link>.
        </p>
      }
      sections={sections}
      footnote={<p className="muted">{DISCLAIMER}</p>}
    />
  );
}
