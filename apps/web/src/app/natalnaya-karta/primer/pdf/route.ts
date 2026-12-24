import { pdfAssetsDir } from "@/server/pdf-assets";
import { DEMO_NATAL_DATE, DEMO_NATAL_PLACE, DEMO_NATAL_REPORT, DEMO_NATAL_CHART_DATA } from "@/server/product-demos";
import { buildNatalReportPdf } from "@/server/natal-report-pdf";

// Build once from the same example as the HTML. Never read a purchase or a user session.
export const dynamic = "force-static";

export async function GET() {
  const bytes = await buildNatalReportPdf({
    date: DEMO_NATAL_DATE,
    placeName: DEMO_NATAL_PLACE,
    chartData: DEMO_NATAL_CHART_DATA,
    chapters: DEMO_NATAL_REPORT,
    assetsDir: pdfAssetsDir(),
    demo: true,
  });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="natal.pdf"',
      "X-Robots-Tag": "noindex",
    },
  });
}
