import { calculateLifeThread } from "@oracle/core";
import { buildThreadReport } from "@oracle/content/thread-report";
import { numerologyText } from "@oracle/content/numerology";
import { threadReportReady } from "@/lib/numerology-pages";
import { DEMO_THREAD_BIRTH, DEMO_TODAY } from "@/lib/thread-demo";
import { pdfAssetsDir } from "@/server/pdf-assets";
import { buildThreadReportPdf } from "@/server/thread-report-pdf";

// Same deterministic inputs and accepted content as the HTML example, without
// a customer session or order. Rebuilt with the site rather than a stale asset.
export const dynamic = "force-static";

export async function GET() {
  if (!threadReportReady()) return new Response(null, { status: 404 });
  const thread = calculateLifeThread(DEMO_THREAD_BIRTH, DEMO_TODAY);
  if (!thread) return new Response(null, { status: 404 });
  const chapters = buildThreadReport(thread, numerologyText);
  const bytes = await buildThreadReportPdf({
    chapters, birthDate: DEMO_THREAD_BIRTH, today: DEMO_TODAY, assetsDir: pdfAssetsDir(), demo: true,
  });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="thread.pdf"',
      "X-Robots-Tag": "noindex",
    },
  });
}
