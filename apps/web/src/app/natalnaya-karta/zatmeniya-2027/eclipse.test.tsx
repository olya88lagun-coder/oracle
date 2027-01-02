import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { savedProfileToInput } from "@/lib/natal-save";
import { houseExcerpts } from "@/components/natal/houseExcerpts";
import { hasEclipseBook, rememberBook, takeBook } from "@/components/natal/bookReturn";
import { EVENTS, nearestEvent } from "./calendar";
import { calculate, recommend } from "./reading";
import { EclipseExperience } from "./EclipseExperience";
import { EclipseResult } from "./EclipseResult";

const input = savedProfileToInput({
  date: "1990-03-07", time: "12:25",
  place: { name: "Москва", latitude: 55.7558, longitude: 37.6173, zone: "Europe/Moscow" },
});

const props = { signedIn: false, enabled: true, free: false, excerpts: [], passages: houseExcerpts, select() {}, back() {}, open() {} };

describe("eclipse calendar and book", () => {
  test("renders Moscow dates and FAQs on the server, without exposing the saved profile", () => {
    const first = nearestEvent(Date.parse("2027-02-06T16:01Z"));
    expect(first.date).toBe("21 февраля");
    const html = renderToStaticMarkup(<EclipseExperience {...props} first={first} saved={{ ...input, place: input.city }} />);
    for (const event of EVENTS) expect(html).toContain(event.max);
    expect(html).toContain("коридор затмений");
    expect(html).not.toContain(input.date);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(nearestEvent(Date.parse("2027-12-01")).id).toBe("17-avgusta");
  });

  test("projects all five phases onto one birth chart and chooses real chapters", async () => {
    const r = await calculate(input, null);
    if (r.kind !== "ready") throw Error("missing chart");
    expect(r.hits.map(h => h.house)).toEqual([8,3,7,2,9]);
    expect(r.hits[0]?.label).toBe("Водолей · 17°38′");
    expect(recommend(r.chart,8)).toMatchObject({ number:3, topic:"love" });
    expect(recommend(r.chart,3)).toMatchObject({ number:2, topic:"mind" });
    expect(recommend(r.chart,7).number).toBe(3);
    expect(recommend(r.chart,9).number).toBe(2);
    for (const n of [2,6,10]) expect(recommend(r.chart,n).topic).toBe("work");

    const page = (demo: boolean, enabled: boolean, book: boolean, signedIn = false, free = false) =>
      renderToStaticMarkup(<EclipseResult {...props} {...{demo,enabled,book,signedIn,free}} reading={r} event={EVENTS[0]} />);
    expect(page(false,true,false)).toContain("Заглянуть в главу «Любовь и ценности»");
    expect(page(false,true,false)).toContain("Почему о деньгах бывает сложнее говорить, чем о чувствах?");
    expect(page(false,true,false)).toContain("общие расходы или серьёзные планы");
    expect(page(false,true,true)).toContain("О каких тратах вам важно договориться заранее?");
    expect(page(false,true,false,true,true)).not.toContain("490 ₽");
    const thirdHouse = renderToStaticMarkup(<EclipseResult {...props} reading={r} event={EVENTS[1]!} demo={false} book={false} />);
    expect(thirdHouse).toContain("Заглянуть в главу «Мышление и общение»");
    expect(thirdHouse).not.toContain("Посмотрите оглавление");
    expect(page(false,false,false)).not.toContain("Заглянуть");
    expect(page(true,true,true)).not.toContain("/login?");
    expect(page(true,true,true,true)).not.toContain('type="email"');
    expect(page(false,true,true)).toContain("book=natal");
    expect(page(false,true,true)).toContain('id="eclipse-order-chapters"');
    expect(page(false,true,true,true)).toContain("Затмение · 6 февраля");
    expect(page(false,true,true,true)).toContain('type="email"');
    expect(page(false,true,true,true,true)).not.toContain('type="email"');
  });

  test("no house or sales offer without a time, even for a signed-in visitor", async () => {
    const r = await calculate({...input,time:null}, null);
    if (r.kind !== "ready") throw Error("missing chart");
    expect(r.hits.every(h => h.house === null)).toBe(true);
    const html = renderToStaticMarkup(<EclipseResult {...props} signedIn event={EVENTS[0]} reading={r} demo={false} book={false} />);
    expect(html).toContain("Уточнить время");
    expect(html).not.toMatch(/Натальная книга|Заглянуть|book=natal/);
  });

  test("handles local time discontinuities before computing houses", async () => {
    const berlin = {...input, city:{...input.city, zone:"Europe/Berlin"}, time:"02:30"};
    expect((await calculate({...berlin,date:"2020-03-29"}, null)).kind).toBe("gap");
    const fall = {...berlin,date:"2020-10-25"};
    expect((await calculate(fall, null)).kind).toBe("needs-choice");
    expect((await calculate(fall, "second")).kind).toBe("ready");
  });

  test("VK return keeps the event and topic exactly once, without saving to the portrait", () => {
    const data = new Map<string,string>();
    const storage = { getItem:(k:string) => data.get(k) ?? null, setItem:(k:string,v:string) => { data.set(k,v); }, removeItem:(k:string) => {data.delete(k);} };
    const order = {input, topic:"work", choice:null, eclipseId:EVENTS[3].id} as const;
    expect(rememberBook(storage,order)).toBe(true);
    expect(hasEclipseBook(storage)).toBe(true);
    expect(takeBook(storage)).toMatchObject(order);
    expect(takeBook(storage)).toBeNull();
    expect(data.size).toBe(0);
  });
});
