"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { canLoadCounter, COOKIE_SETTINGS_EVENT, hitUrl, LOGIN_MARK, METRIKA_ID, reachGoal, readChoice, sanitizeReferrer, saveChoice, VK_PIXEL_ID } from "@/lib/analytics";
import { markAnalyticsReady, setAnalyticsConsent } from "@/lib/analytics-runtime";
import { exampleProduct, paidParams, takePaidReturn } from "@/lib/paid-funnel";

type YmWindow = Window & { ym?: ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number }; dataLayer?: unknown[] };

function loadMetrika(counterId: number): void {
  const w = window as YmWindow;
  w.dataLayer ??= [];
  if (w.ym) {
    w.ym(counterId, "getClientID", markAnalyticsReady);
    return;
  }
  // Стандартная очередь Метрики: вызовы до загрузки tag.js сохраняются и выполняются после
  const ym = ((...args: unknown[]) => {
    (ym.a ??= []).push(args);
  }) as NonNullable<YmWindow["ym"]>;
  ym.l = Date.now();
  w.ym = ym;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://mc.yandex.ru/metrika/tag.js";
  document.head.appendChild(script);
  // defer: просмотры отправляем сами, с очищенным адресом
  ym(counterId, "init", { defer: true, clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false, ecommerce: "dataLayer" });
  ym(counterId, "getClientID", markAnalyticsReady);
}

function sendHit(counterId: number, pathname: string): void {
  const ym = (window as YmWindow).ym;
  if (!ym) return;
  const origin = window.location.origin;
  ym(counterId, "hit", hitUrl(origin, pathname, window.location.search), { referer: sanitizeReferrer(document.referrer, origin) });
}

type TmrWindow = Window & { _tmr?: unknown[] };

// Стандартная очередь пикселя VK Рекламы: события до загрузки code.js сохраняются в _tmr
function loadVkPixel(): void {
  (window as TmrWindow)._tmr ??= [];
  if (document.getElementById("tmr-code")) return;
  const script = document.createElement("script");
  script.id = "tmr-code";
  script.async = true;
  script.src = "https://top-fwz1.mail.ru/js/code.js";
  document.head.appendChild(script);
}

function sendVkHit(pixelId: number, pathname: string): void {
  (window as TmrWindow)._tmr?.push({ id: String(pixelId), type: "pageView", url: hitUrl(window.location.origin, pathname, window.location.search), start: Date.now() });
}

function takeLoginMark(): void {
  const url = new URL(window.location.href);
  if (url.searchParams.get(LOGIN_MARK.param) !== LOGIN_MARK.value) return;
  const params = takePaidReturn(url.pathname);
  reachGoal("login", params ?? undefined);
  if (params) reachGoal("paid_login_return", params);
  url.searchParams.delete(LOGIN_MARK.param);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

export function Analytics() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const loaded = useRef(false);
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    setOpen(readChoice(window.localStorage) === null);
    const reopen = () => setOpen(true);
    window.addEventListener(COOKIE_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, reopen);
  }, []);

  // Счётчик не ждёт баннер: на боевом домене он грузится сразу. Старый выбор «necessary» его больше не выключает.
  useEffect(() => {
    const allowed = canLoadCounter(window.location);
    setAnalyticsConsent(allowed);
    if (!allowed || METRIKA_ID === null) return;
    loadMetrika(METRIKA_ID);
    if (VK_PIXEL_ID !== null) loadVkPixel();
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (loaded.current && METRIKA_ID !== null) {
      sendHit(METRIKA_ID, pathname);
      const example = exampleProduct(pathname);
      if (example && previousPath.current !== pathname) reachGoal("paid_example_open", paidParams(example));
      previousPath.current = pathname;
      if (VK_PIXEL_ID !== null) sendVkHit(VK_PIXEL_ID, pathname);
    }
    takeLoginMark();
  }, [pathname]);

  // Пока баннер открыт, он не должен закрывать кнопки внизу страницы: запас снизу — по его настоящей высоте
  const bannerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const body = document.body;
    body.classList.toggle("has-cookie-banner", open);
    const banner = bannerRef.current;
    if (!open || !banner) return;
    const observer = new ResizeObserver(() => body.style.setProperty("--cookie-banner-height", `${banner.offsetHeight}px`));
    observer.observe(banner);
    return () => {
      observer.disconnect();
      body.style.removeProperty("--cookie-banner-height");
    };
  }, [open]);

  function acknowledge() {
    saveChoice(window.localStorage, "all");
    setOpen(false);
  }

  if (!open) return null;
  return (
    <div ref={bannerRef} className="cookie-banner" role="dialog" aria-label="Cookie">
      <p>
        Мы используем cookie и Яндекс Метрику для аналитики. <Link href="/privacy">Подробнее</Link>
      </p>
      <div className="cookie-banner__actions">
        <button type="button" className="button" onClick={acknowledge}>
          Понятно
        </button>
      </div>
    </div>
  );
}
