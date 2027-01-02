import { computeNatalChart } from "@oracle/core/natal";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import type { NatalInput } from "@/lib/natal-input";
import { OFFER_NO_TIME } from "@/lib/natal-copy";
import { BelowWheel } from "./NatalWheelExplorer";
import { NatalResult } from "./NatalResult";
import { NatalInvitation } from "./NatalSales";
import { NatalReportOffer } from "./NatalReportOffer";

const MOMENT = { instant: new Date("1990-03-07T09:00:00Z"), latitude: 55.7558, longitude: 37.6173 };
const chart = computeNatalChart({ ...MOMENT, timeKnown: true });
const noTime = computeNatalChart({ ...MOMENT, timeKnown: false });
const input = { date: "1990-03-07", time: "12:00", city: { name: "Москва", latitude: 55.7558, longitude: 37.6173, zone: "Europe/Moscow" } } as unknown as NatalInput;
const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const render = (state: Parameters<typeof NatalReportOffer>[0]["state"], options: { free?: boolean; withChart?: typeof chart } = {}) =>
  renderToStaticMarkup(<NatalReportOffer state={state} chart={options.withChart ?? chart} input={input} choice={null} free={options.free} />);

describe("NatalReportOffer", () => {
  test("the offer picks up the Moon story only when a book is available", () => {
    const question = "Как попросить о той заботе";
    const guest = render({ kind: "guest" });
    expect(guest).toMatch(/<strong[^>]*>Как попросить о той заботе[^<]+<\/strong>/);
    expect(text(guest)).toContain(question);
    const changed = { ...chart, points: chart.points.map(p => p.id === "moon" ? { ...p, sign: "pisces" as const } : p) };
    const other = text(render({ kind: "guest" }, { withChart: changed }));
    expect(other).not.toContain(question);
    expect(other).toContain("отголосок чужого настроения");
    expect(text(render({ kind: "no_time" }, { withChart: noTime }))).not.toContain("В первой главе сопоставим");
  });

  test("shows the title with the price and the nine chapters with the person's positions", () => {
    const markup = render({ kind: "guest" });
    expect(text(markup)).toContain("Разбор натальной карты — 490 ₽");
    expect(markup.match(/class="report-toc__title"/g)).toHaveLength(9);
    expect(text(markup)).toMatch(/Любовь и ценности Венера (в|во) [А-Яа-я]+, \d+ дом/);
    expect(text(markup)).toContain("Ваш сценарий");
  });

  test("says that the text is prepared with AI from the ready descriptions, except where the offer cannot be bought", () => {
    expect(text(render({ kind: "buy" }))).toContain("Текст готовится автоматически с помощью ИИ");
    expect(text(render({ kind: "no_time" }, { withChart: noTime }))).not.toContain("с помощью ИИ");
  });

  test("shows the calculated cover and illustrated contents before purchase", () => {
    for (const kind of ["guest", "buy"] as const) {
      const html = render({ kind });
      expect(html.split('class="lead"')[1]?.split("</div>")[0]).toContain("/natal/solntse-v-rybah.webp");
      expect(html).toContain("/images/natal/report-scenario.webp");
    }
    expect(render({ kind: "no_time" }, { withChart: noTime })).not.toContain("background-image");
  });

  test("a guest is led to the login and back to the calculator", () => {
    const markup = render({ kind: "guest" });
    expect(text(markup)).toContain("Войти и купить разбор — 490 ₽");
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noopener"');
    expect(markup).toContain('href="/login?next=%2Fnatalnaya-karta&amp;book=natal"');
    expect(markup).not.toContain("<form");
  });

  test("a signed-in person gets the e-mail field and the buy button with the price", () => {
    const markup = render({ kind: "buy" });
    expect(markup).toContain("E-mail для чека");
    expect(text(markup)).toContain("Купить разбор — 490 ₽");
    expect(markup).toContain('href="/oferta"');
  });

  test("says plainly that it is a one-off payment without a subscription or auto-renewal", () => {
    for (const kind of ["guest", "buy"] as const) expect(text(render({ kind }))).toContain("Разовая оплата за разбор одной карты, без подписки и автопродления.");
  });

  test("promises the refund period from the core constant, and only where a purchase is possible", () => {
    const line = "Если разбор не подойдёт, напишите нам в течение 14 дней со дня оплаты — вернём деньги.";
    expect(text(render({ kind: "guest" }))).toContain(line);
    expect(text(render({ kind: "buy" }))).toContain(line);
    expect(text(render({ kind: "buy" }, { free: true }))).not.toContain("вернём деньги");
    expect(text(render({ kind: "no_time" }, { withChart: noTime }))).not.toContain("вернём деньги");
  });

  test("the owner gets a free button and no e-mail field", () => {
    const markup = render({ kind: "buy" }, { free: true });
    expect(text(markup)).toContain("Получить разбор бесплатно");
    expect(markup).not.toContain("E-mail для чека");
  });

  test("links to the example report wherever a purchase is possible, so it can be judged before buying", () => {
    for (const kind of ["guest", "buy"] as const) expect(render({ kind })).toContain('href="/natalnaya-karta/primer"');
    expect(render({ kind: "buy" }, { free: true })).toContain('href="/natalnaya-karta/primer"');
    expect(render({ kind: "no_time" }, { withChart: noTime })).not.toContain("/primer");
  });

  test("without the birth time there are no buttons and no chapter list, only the explanation", () => {
    const markup = render({ kind: "no_time" }, { withChart: noTime });
    expect(text(markup)).toContain(OFFER_NO_TIME);
    expect(markup).not.toContain("<form");
    expect(markup).not.toContain("<a ");
    expect(markup).not.toContain("report-toc");
  });
});

describe("NatalReportOffer topic question", () => {
  const markup = render({ kind: "guest" });

  test("asks what matters most with seven unpressed topic buttons, and marks nothing before a choice", () => {
    expect(text(markup)).toContain("Что для вас сейчас важнее всего?");
    const buttons = markup.match(/<button[^>]*natal-offer__topic"[^>]*>/g) ?? [];
    expect(buttons).toHaveLength(7);
    expect(text(markup)).toContain("Мышление и общение");
    expect(buttons.every((button) => button.includes('aria-pressed="false"') && button.includes('type="button"'))).toBe(true);
    expect(markup).not.toContain("natal-offer__chapter--picked");
    expect(markup).not.toContain("Ваша тема");
  });

  test("is a labelled group and adds no heading, form or role=status", () => {
    expect(markup).toContain('role="group" aria-label="Тема, которая вам сейчас ближе"');
    expect(markup.match(/<h3/g)).toHaveLength(1);
    expect(markup).not.toContain('role="status"');
  });

  test("shows the topics also to a signed-in person, and not without the birth time", () => {
    expect(render({ kind: "buy" })).toContain("natal-offer__topic-buttons");
    expect(render({ kind: "no_time" }, { withChart: noTime })).not.toContain("natal-offer__topic");
  });
});

describe("natal invitation", () => {
  test("guided result shows one compact book invitation after the free portrait and before the wheel", () => {
    const html = renderToStaticMarkup(
      <BelowWheel.Provider value={<NatalInvitation anchor="offer" chart={chart} free={false} />}>
        <NatalResult guided chart={chart} birth={{ date: input.date, time: input.time, city: input.city.name }} offer={<NatalReportOffer anchor="offer" state={{ kind: "guest" }} chart={chart} input={input} choice={null} />} />
      </BelowWheel.Provider>,
    );
    expect(html.indexOf("sky-portrait")).toBeLessThan(html.indexOf("От карты — к вашей книге"));
    expect(html.indexOf("От карты — к вашей книге")).toBeLessThan(html.indexOf("natal-wheel-explorer"));
    expect(html.match(/От карты — к вашей книге/g)).toHaveLength(1);
    expect(text(html)).toContain("490 ₽ · разовая покупка");
    expect(html).toContain('href="/natalnaya-karta/primer"');
    expect(text(html)).toContain("Вход через VK не списывает деньги");
  });
  test("uses the calculated house and points to checkout on this page", () => {
    const html = renderToStaticMarkup(
      <BelowWheel.Provider value={<NatalInvitation anchor="offer" chart={chart} free={false} />}>
        <NatalResult
          chart={chart}
          birth={{ date: input.date, time: input.time, city: input.city.name }}
          offer={<NatalReportOffer anchor="offer" state={{ kind: "guest" }} chart={chart} input={input} choice={null} />}
        />
      </BelowWheel.Provider>,
    );
    expect(html.indexOf('href="#offer"')).toBeGreaterThan(html.indexOf("natal-wheel-explorer"));
    expect(html.indexOf('href="#offer"')).toBeLessThan(html.indexOf("natal-positions"));
    const house = chart.points.find((point) => point.id === "sun")!.house;
    expect(text(html)).toContain(`Солнце в Рыбах · ${house} дом`);
    expect(html).toContain('href="#offer"');
    expect(html).toContain('id="offer"');
    expect(html.match(/Войти и купить разбор/g)).toHaveLength(1);
  });

  test("each Sun sign has its own linked book cover", () => {
    const paths = new Set<string>();
    for (let month = 0; month < 12; month++) {
      const sample = computeNatalChart({ ...MOMENT, instant: new Date(Date.UTC(1990, month, 7, 12)), timeKnown: true });
      const html = renderToStaticMarkup(<NatalInvitation anchor="offer" chart={sample} free={false} />);
      const path = html.match(/\/natal\/solntse-[a-z-]+\.webp/)?.[0];
      expect(path).toBeDefined();
      expect(html).toContain('href="#offer"');
      if (month === 2) expect(path).toBe("/natal/solntse-v-rybah.webp");
      if (month === 7) expect(path).toBe("/natal/solntse-vo-lve.webp");
      if (path) paths.add(path);
    }
    expect(paths.size).toBe(12);
  });

  test("does not promise a purchase without a time or charge the owner", () => {
    const hint = renderToStaticMarkup(<NatalInvitation anchor="offer" chart={noTime} free={false} />);
    expect(hint).toContain("укажите время рождения");
    expect(hint).not.toContain("href=");
    expect(renderToStaticMarkup(<NatalInvitation anchor="offer" chart={chart} free />)).not.toContain("₽");
    expect(render({ kind: "buy" }, { free: true })).not.toContain("490 ₽");
  });
});

test("a preview selection highlights only the matching chapter, without changing the order or price", () => {
  const html = renderToStaticMarkup(
    <NatalReportOffer state={{ kind: "guest" }} chart={chart} input={input} choice={null} selection={["mind", () => {}]} />,
  );
  expect(html.match(/natal-offer__chapter--picked/g)).toHaveLength(1);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(text(html)).toContain("Отмечено в оглавлении: глава 2 «Мышление и общение»");
  expect(text(html)).toMatch(/1 Ядро .*2 Мышление и общение .*3 Любовь и ценности/);
  expect(text(html)).toContain("490 ₽");
});
