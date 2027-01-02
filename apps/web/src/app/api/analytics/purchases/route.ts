import { natalSource } from "@oracle/core";
import { claimPurchaseAnalytics } from "@oracle/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/server/db";
import { loginDeps } from "@/server/deps";
import { getEnv } from "@/server/env";
import { isSameOrigin, SESSION_COOKIE } from "@/server/http";
import { getCurrentUser } from "@/server/login-service";

const HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request, getEnv().APP_URL)) return NextResponse.json({ ok: false, error: "bad_origin" }, { status: 403, headers: HEADERS });
    const user = await getCurrentUser(loginDeps(), request.cookies.get(SESSION_COOKIE)?.value ?? null);
    // Guests have no purchases to claim. No event is returned without a valid session.
    if (!user) return NextResponse.json({ ok: true, events: [] }, { headers: HEADERS });

    // Identity comes only from the session; database claims already exclude ineligible purchases.
    const claimed = await claimPurchaseAnalytics(getDb(), user.id);
    const events = claimed.map(({ transactionId, product, amountKopecks, source: origin }) => {
      const source = natalSource(product, origin);
      return { transactionId, product, amountKopecks, ...(source ? { source } : {}) };
    });
    return NextResponse.json({ ok: true, events }, { headers: HEADERS });
  } catch {
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500, headers: HEADERS });
  }
}
