import { pdfAssetsDir } from "@/server/pdf-assets";
import { DEMO_DATE, DEMO_MATRIX, DEMO_REPORT } from "@/server/product-demos";
import { buildReportPdf } from "@/server/report-pdf";

// Build once from the same example as the HTML. Never read a purchase or a user session.
export const dynamic = "force-static";

export async function GET() {
  const bytes = await buildReportPdf({
    matrix: DEMO_MATRIX,
    birthDate: DEMO_DATE,
    chapters: DEMO_REPORT,
    assetsDir: pdfAssetsDir(),
    demo: true,
  });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="matrix.pdf"',
      "X-Robots-Tag": "noindex",
    },
  });
}
