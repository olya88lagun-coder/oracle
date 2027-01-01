import { LILA_SESSION_PRODUCT, MATRIX_REPORT_PRODUCT, NATAL_REPORT_PRODUCT, THREAD_REPORT_PRODUCT, YEAR_BOOK_PRODUCT, type Product } from "@oracle/core";
import { getPurchase } from "@oracle/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/server/db";
import { loginDeps } from "@/server/deps";
import { isSameOrigin, SESSION_COOKIE } from "@/server/http";
import { getCurrentUser } from "@/server/login-service";
import { paymentsDeps, salesEnabled } from "@/server/payments-deps";
import { retryPurchase, startLilaPurchase, startNatalPurchase, startPurchase, startThreadPurchase, startYearPurchase, type StartPurchaseError } from "@/server/payments-service";
import { clientKeyFromHeaders, purchaseLimiter } from "@/server/rate-limit";

const STATUS: Record<StartPurchaseError, number> = {
  invalid_email: 400,
  invalid_intention: 400,
  invalid_birth: 400,
  not_found: 404,
  no_birth_date: 409,
  matrix_date_changed: 409,
  already_paid: 409,
  active_game: 409,
  payment_failed: 502,
};

// Тело: { email } — новая покупка даты из портрета, { retry: id } — «Попробовать снова» после отмены;
// { product: "lila_session", email, intention } — сессия Лилы с проводником (для повтора — { retry, product });
// { product: "natal_report", email, birth } — натальный разбор по данным рождения из тела запроса;
// { product: "thread_report", email, birth: "ГГГГ-ММ-ДД" } — «Разбор нити» по дате из тела запроса
export async function POST(request: NextRequest) {
  // Продукт определяет, какой переключатель проверять, поэтому тело читается до проверки флага
  const body: unknown = await request.json().catch(() => null);
  const { expectedBirthDate, email, retry, product, intention, birth, source } =
    typeof body === "object" && body !== null ? (body as { expectedBirthDate?: unknown; email?: unknown; retry?: unknown; product?: unknown; intention?: unknown; birth?: unknown; source?: unknown }) : {};
  // При повторной попытке продукт берётся из самой покупки, а не из тела запроса: иначе выключенный продукт можно купить через чужой переключатель
  const retried = typeof retry === "string" ? await getPurchase(getDb(), retry) : null;
  const requested = retried?.product ?? product;
  // Старые клиенты Матрицы не передают product, но неизвестный явный продукт нельзя превращать в другой заказ.
  if (requested !== undefined && requested !== MATRIX_REPORT_PRODUCT && requested !== NATAL_REPORT_PRODUCT && requested !== THREAD_REPORT_PRODUCT && requested !== YEAR_BOOK_PRODUCT && requested !== LILA_SESSION_PRODUCT) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  const lila = requested === LILA_SESSION_PRODUCT;
  const sold: Product = lila ? LILA_SESSION_PRODUCT : requested === NATAL_REPORT_PRODUCT || requested === THREAD_REPORT_PRODUCT || requested === YEAR_BOOK_PRODUCT ? requested : MATRIX_REPORT_PRODUCT;
  const deps = paymentsDeps();
  if (!salesEnabled(sold) || !deps) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  const login = loginDeps();
  if (!isSameOrigin(request, login.env.APP_URL)) return NextResponse.json({ ok: false, error: "bad_origin" }, { status: 403 });
  if (!purchaseLimiter.allow(clientKeyFromHeaders(request.headers))) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  const user = await getCurrentUser(login, request.cookies.get(SESSION_COOKIE)?.value ?? null);
  if (!user) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const outcome =
    retry !== undefined
      ? await retryPurchase(deps, { userId: user.id, purchaseId: retry })
      : lila
        ? await startLilaPurchase(deps, { userId: user.id, email, intention })
        : sold === NATAL_REPORT_PRODUCT
          ? await startNatalPurchase(deps, { userId: user.id, email, birth, source })
          : sold === THREAD_REPORT_PRODUCT
            ? await startThreadPurchase(deps, { userId: user.id, email, birth })
            : sold === YEAR_BOOK_PRODUCT
              ? await startYearPurchase(deps, { userId: user.id, email, birth })
              : await startPurchase(deps, { userId: user.id, email, expectedBirthDate });
  if (!outcome.ok) return NextResponse.json(outcome, { status: STATUS[outcome.error] });
  return NextResponse.json(outcome);
}
