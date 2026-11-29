import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { PortraitGames, PortraitReports, type PortraitReport } from "./PortraitHistory";

describe("portrait history content", () => {
  test("renders separate purchase links, birth date and receipt date; initially limits the list", () => {
    const reports: PortraitReport[] = Array.from({ length: 8 }, (_, index) => ({ id: `purchase-${index}`, product: "natal_report", birthDate: "1990-03-07", ready: index !== 0, paidAt: "2026-11-29T12:00:00.000Z" }));
    const markup = renderToStaticMarkup(<PortraitReports reports={reports} />);
    expect(markup).toContain('/portret/razbor/purchase-0');
    expect(markup).toContain('/portret/razbor/purchase-5');
    expect(markup).not.toContain('/portret/razbor/purchase-6');
    expect(markup).toContain("Покупка от 29 ноября 2026");
    expect(markup).toContain("Дата рождения: 07.03.1990");
    expect(markup).toContain("Готовится");
    expect(markup).toContain("Показать ещё");
  });

  test("empty histories explain where records will appear and provide a real starting action", () => {
    expect(renderToStaticMarkup(<PortraitReports reports={[]} />)).toContain('href="/matrica-sudby"');
    expect(renderToStaticMarkup(<PortraitGames games={[]} />)).toContain("Сохранённые партии и записи появятся здесь.");
  });

  test("escapes intentions and puts the active game before a completed one", () => {
    const markup = renderToStaticMarkup(<PortraitGames games={[
      { id: "done", intention: "Завершённый вопрос", status: "finished", mode: "free", movesCount: 8 },
      { id: "active", intention: "<script>long</script>", status: "active", mode: "free", movesCount: 2 },
    ]} />);
    expect(markup).toContain("&lt;script&gt;long&lt;/script&gt;");
    expect(markup).not.toContain("<script>");
    expect(markup.indexOf("&lt;script&gt;")).toBeLessThan(markup.indexOf("Завершённый вопрос"));
    expect(markup).toContain("Продолжить партию");
  });
});
