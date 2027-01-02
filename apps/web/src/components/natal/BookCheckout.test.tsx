import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { computeNatalChart } from "@oracle/core/natal";
import { savedProfileToInput } from "@/lib/natal-save";
import { NatalLoginSummary } from "@/app/login/NatalLoginSummary";
import { ReportBook } from "@/components/report/ReportBook";
import { BookExampleProvider, exampleChapter } from "./BookExample";
import { NatalReportOffer } from "./NatalReportOffer";

const place = { name: "Москва", latitude: 55.75, longitude: 37.62, zone: "Europe/Moscow" };
const input = savedProfileToInput({ date: "1990-08-07", time: "12:25", place });
const chart = computeNatalChart({ instant: new Date("1990-08-07T08:25:00Z"), latitude: place.latitude, longitude: place.longitude, timeKnown: true });
const pages = [
  { id: "core", title: "Ядро", paragraphs: ["Начало примера"] },
  { id: "mind", title: "Мышление и общение", paragraphs: ["Текст второй главы"] },
];

const offer = (kind: "guest" | "buy", free = false) => renderToStaticMarkup(
  <BookExampleProvider pages={pages}>
    <NatalReportOffer state={{ kind }} free={free} input={input} chart={chart} choice={null}
      onEdit={() => {}} selection={["mind", () => {}]} solar={{ year: 2027, place: input.city, chapter: 5 }} />
  </BookExampleProvider>,
);

describe("оформление Натальной книги", () => {
  test("в гостевом режиме первый шаг — вход, данные карты не попадают в ссылки", () => {
    const html = offer("guest");
    expect(html).toContain('aria-current="step"><span aria-hidden="true">1</span>Вход');
    expect(html).toContain("07.08.1990 · 12:25 · Москва");
    expect(html).toContain("/natal/solntse-vo-lve.webp");
    expect(html).toContain("Глава 2 «Мышление и общение»");
    expect(html).toContain("Изменить данные рождения");
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain("Текст второй главы");
    expect(html).not.toContain('type="email"');
    expect(html.match(/href="[^"]+"/g)?.join(" ")).not.toMatch(/1990|12:25|Москва|mind/);
  });

  test("после входа можно проверить данные и указать почту, для владелицы нет оплаты", () => {
    const paid = offer("buy");
    expect(paid).toContain('aria-current="step"><span aria-hidden="true">2</span>Проверка данных');
    expect(paid).toContain("Глава 2 «Мышление и общение»");
    expect(paid).toMatch(/autocomplete="email"/i);
    expect(paid).toContain("ЮKassa");
    const free = offer("buy", true);
    expect(free).not.toMatch(/Этапы оформления|490 ₽|E-mail для чека|ЮKassa/);
    expect(free).toContain("Получить разбор бесплатно");
  });

  test("прямой вход без данных в этой вкладке не показывает Рыб или чью-либо дату", () => {
    const html = renderToStaticMarkup(<NatalLoginSummary />);
    expect(html).not.toMatch(/solntse-v-rybah|1990|Ваша глава/);
    expect(html).toContain("деньги не списываются");
  });

  test("выбор читателя важнее рекомендации, просмотр открывает нужную главу", () => {
    expect(exampleChapter("mind", "work")).toBe("mind");
    expect(exampleChapter(null, "work")).toBe("work");
    const render = (initialPage?: number) => renderToStaticMarkup(
      <ReportBook pages={pages} initialPage={initialPage} cover={{ title: "Обложка", subtitle: "Пример", image: "/natal/solntse-v-rybah.webp" }} />,
    );
    expect(render(2)).toContain("Текст второй главы");
    expect(render(2)).not.toContain("Начало примера");
    expect(render()).toContain("Обложка");
    expect(render(999)).toContain("Обложка");
  });
});
