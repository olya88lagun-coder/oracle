import { calculateCompatibility, KEY_POINTS } from "@oracle/core";
import { arcanumByNumber } from "@oracle/content";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { CompatPairMap } from "./CompatPairMap";

describe("CompatPairMap", () => {
  test("shows the six personal points and the calculated pair arcanum", () => {
    const compat = calculateCompatibility({ year: 1988, month: 11, day: 18 }, { year: 2000, month: 1, day: 1 });
    const html = renderToStaticMarkup(<CompatPairMap compat={compat} />);
    expect(html.match(/data-arcanum="/g)).toHaveLength(7);
    for (const [person, index] of [["you", 0], ["partner", 1]] as const) {
      for (const point of KEY_POINTS) {
        const value = compat.people[index][point];
        expect(html).toMatch(new RegExp(`data-person="${person}" data-point="${point}"[^>]*>(?:(?!data-person=).)*?data-arcanum="${value}"`));
        expect(html).toContain(arcanumByNumber(value).name);
      }
    }
    expect(html).toContain(`class="compat-map__pair-node" data-arcanum="${compat.pair}"`);
    expect(html).toContain(arcanumByNumber(compat.pair).name);
    expect(html).not.toMatch(/1988|2000-01-01/);
  });

  test("marks matching personality and task without adding new arcana", () => {
    const date = { year: 1990, month: 3, day: 7 };
    const compat = calculateCompatibility(date, date);
    const html = renderToStaticMarkup(<CompatPairMap compat={compat} />);
    expect(html.match(/class="compat-map__match"/g)).toHaveLength(2);
    expect(html.match(/data-arcanum="/g)).toHaveLength(7);
  });
});
