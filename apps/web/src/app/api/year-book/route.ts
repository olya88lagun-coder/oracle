import { YEAR_BOOK_PRODUCT } from "@oracle/core";
import { currentUser } from "@/server/viewer";
import { isOwnerUser } from "@/server/owner";
import { salesEnabled } from "@/server/payments-deps";
import { calendar, previewMonth } from "@/server/year-calendar";

// Общая страница месяца. Для бесплатного чтения серверу не нужна дата рождения.
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  if (!salesEnabled(YEAR_BOOK_PRODUCT)) return Response.json({ enabled: false }, { headers });
  const user = await currentUser();
  const month = previewMonth(new Date());
  return Response.json({
    enabled: true, signedIn: Boolean(user), owner: user ? await isOwnerUser(user.id) : false,
    month, draft: calendar[month - 1],
  }, { headers });
}
