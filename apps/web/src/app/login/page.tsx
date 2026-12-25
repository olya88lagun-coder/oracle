import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { NATAL_REPORT_PRICE_KOPECKS } from "@oracle/core";
import { NATAL_PATH } from "@/lib/natal-paths";
import { Scene } from "@/components/Scene";
import { loginErrorMessage } from "@/lib/login-errors";
import { safeNextPath } from "@/lib/next-path";
import { currentUser } from "@/server/viewer";
import { LoginPanel } from "./LoginPanel";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; book?: string }> }) {
  const [{ error, next, book }, user] = await Promise.all([searchParams, currentUser()]);
  const returnTo = safeNextPath(next);
  if (user) redirect(returnTo);
  const natal = returnTo === NATAL_PATH && book === "natal";
  const message = loginErrorMessage(error ?? null);
  return (
    <Scene compact>
      <div className="card login-card stack">
        {natal ? (
          <>
            <p className="eyebrow eyebrow--line">Персональная книга</p>
            <h1 className="display">Разбор натальной карты</h1>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span aria-hidden="true" style={{ flex: "0 0 64px", height: 84, borderRadius: 6, border: "1px solid var(--accent-line)", background: 'var(--bg) url("/natal/solntse-v-rybah.webp") center / contain no-repeat' }} />
              <p><strong>{NATAL_REPORT_PRICE_KOPECKS / 100} ₽ · без подписки</strong><br />9 глав, PDF и дневник на неделю</p>
            </div>
            <p className="lead">Войдите, чтобы продолжить оформление. Перед оплатой вы сможете проверить данные карты. Книга сохранится в «Моём портрете».</p>
            <p>Какие данные получает сайт, написано в <Link href="/privacy">политике</Link>.</p>
          </>
        ) : (
          <>
            <p className="eyebrow eyebrow--line">Мой портрет</p>
            <h1 className="display">Вход</h1>
            <p className="lead">Войдите, чтобы сохранить дату рождения, партии Лилы и купленные разборы и возвращаться к ним. Вход нужен и для покупки: разбор привязывается к вашему профилю. Какие данные получает сайт, написано в <Link href="/privacy">политике</Link>.</p>
          </>
        )}
        {message && (
          <p className="error" role="alert">
            {message}
          </p>
        )}
        <LoginPanel next={returnTo} />
      </div>
    </Scene>
  );
}
