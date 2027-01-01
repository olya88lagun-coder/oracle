import { MATRIX_PATH } from "./arcana-paths";
import { THREAD_PATH } from "./life-thread";
import { LILA_GAME_PATH, LILA_GUIDED_PATH } from "./lila-paths";
import { NATAL_PATH } from "./natal-paths";

// Куда можно вернуть человека после входа. Только точные внутренние пути — иначе вход стал бы открытым редиректом
export const SAFE_NEXT_PATHS = ["/portret", MATRIX_PATH, LILA_GAME_PATH, LILA_GUIDED_PATH, NATAL_PATH, THREAD_PATH, "/arkan-2027"] as const;
export const DEFAULT_NEXT_PATH = "/portret";

export function safeNextPath(value: unknown): string {
  return typeof value === "string" && (SAFE_NEXT_PATHS as readonly string[]).includes(value) ? value : DEFAULT_NEXT_PATH;
}

export function loginHref(next: string): string {
  const safe = safeNextPath(next);
  return safe === DEFAULT_NEXT_PATH ? "/login" : `/login?next=${encodeURIComponent(safe)}`;
}
