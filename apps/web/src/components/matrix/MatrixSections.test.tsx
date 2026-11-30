import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { MatrixPreview } from "./MatrixSections";

describe("MatrixPreview", () => {
  test("keeps the explanatory cards available behind one compact disclosure", () => {
    const markup = renderToStaticMarkup(<MatrixPreview />);

    expect(markup).toMatch(/^<details class="[^"]*matrix-preview-disclosure/);
    expect(markup).not.toContain("<details open");
    expect(markup).toContain("<summary");
    expect(markup).toContain("Как устроена матрица");
    expect(markup).toContain("Три точки.");
    expect(markup).toContain("Личность");
    expect(markup).toContain("Центр");
    expect(markup).toContain("Задача");
  });
});
