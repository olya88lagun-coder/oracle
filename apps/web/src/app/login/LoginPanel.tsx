"use client";

import { reachGoalThenNavigate } from "@/lib/analytics";
import { startPaidVk } from "@/lib/paid-funnel";
import Link from "next/link";
import { useState } from "react";

export function LoginPanel({ next }: { next: string }) {
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Согласие фиксируется на сервере до перехода в VK ID: VK не возвращает наши параметры обратно
  async function signIn() {
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/consent", { method: "POST" });
      if (!response.ok) throw new Error(`consent ${response.status}`);
      const url = next === "/portret" ? "/api/auth/vk/start" : `/api/auth/vk/start?next=${encodeURIComponent(next)}`;
      const params = startPaidVk(next);
      if (params) return reachGoalThenNavigate("paid_vk_redirect", params, url, (target) => window.location.assign(target));
      window.location.assign(url);
    } catch {
      setError("Не получилось сохранить согласие. Проверьте интернет и попробуйте ещё раз.");
      setSending(false);
    }
  }

  return (
    <div className="stack">
      <label className="choice">
        <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
        <span>
          Соглашаюсь на <Link href="/consent">обработку персональных данных</Link> в соответствии с <Link href="/privacy">политикой</Link>
        </span>
      </label>
      <button type="button" className="button button--lavender button--block" disabled={!agreed || sending} onClick={signIn}>
        {sending ? "Переходим в VK ID…" : "Войти через VK ID"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
