import { describe, expect, test } from "vitest";
import { LEGACY_REDIRECTS } from "./legacy-redirects";
import { PUBLIC_PATHS } from "./seo";

describe("legacy SEO redirects", () => {
  test("redirects the old Chariot URL to its canonical page permanently", () => {
    expect(LEGACY_REDIRECTS).toContainEqual({
      source: "/matrica-sudby/7-kolesnica",
      destination: "/matrica-sudby/arkan-7-kolesnica",
      statusCode: 301,
    });
    expect(PUBLIC_PATHS).toContain("/matrica-sudby/arkan-7-kolesnica");
    expect(PUBLIC_PATHS).not.toContain("/matrica-sudby/7-kolesnica");
  });
});
