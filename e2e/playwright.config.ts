import { defineConfig, devices } from "@playwright/test";

// Только локальное приложение: dev-вход работает лишь с DEV_LOGIN=1 и не в production.
// Браузер — установленный Chrome: CDN со сборками Playwright с машины разработчика недоступен
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: ".",
  outputDir: "test-results",
  timeout: 90_000,
  retries: 0,
  // next dev компилирует страницу при первом заходе — переход бывает дольше 5 секунд по умолчанию
  expect: { timeout: 15_000 },
  use: {
    baseURL: BASE_URL,
    // next dev --experimental-https uses a local certificate only in the HTTPS QA environment.
    ignoreHTTPSErrors: BASE_URL.startsWith("https://"),
    locale: "ru-RU",
    trace: "retain-on-failure",
    // Сообщение о cookie закрывает низ экрана — в сценариях оно уже закрыто; отдельный сценарий открывает его сам
    storageState: { cookies: [], origins: [{ origin: BASE_URL, localStorage: [{ name: "oracle-cookie-consent", value: "necessary" }] }] },
  },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL ?? "chrome" } }],
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
});
