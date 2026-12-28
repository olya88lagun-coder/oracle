import { createDeepSeekWriter, createGigaChatWriter, type ReportWriter } from "@oracle/ai";
import type { AiConfig } from "./env";

// Без провайдера разборы собираются из блоков — так работают локальная разработка и сквозные тесты
export function createWriter(config: AiConfig, fetchFn: typeof fetch, paid = false): ReportWriter | null {
  if (paid && config.paidDeepSeek) return createDeepSeekWriter({ ...config.paidDeepSeek, fetchFn });
  if (config.provider === "gigachat") return createGigaChatWriter({ authKey: config.authKey, scope: config.scope, model: paid ? config.paidModel ?? "GigaChat-2-Max" : config.model, maxTokens: paid ? 5000 : undefined, fetchFn });
  return null;
}

// Бесплатный тариф GigaChat принимает один запрос за раз, а очередей несколько (разборы, абзацы, итоги): общий ограничитель на writer
export function limitConcurrency(writer: ReportWriter | null, limit: number): ReportWriter | null {
  return createSharedLimiter(limit)(writer);
}

export function createSharedLimiter(limit: number) {
  let running = 0;
  const waiting: (() => void)[] = [];
  const acquire = (): Promise<void> => {
    if (running < limit) {
      running += 1;
      return Promise.resolve();
    }
    return new Promise<void>((resolve) =>
      waiting.push(() => {
        running += 1;
        resolve();
      }),
    );
  };
  const release = () => {
    running -= 1;
    waiting.shift()?.();
  };
  return (writer: ReportWriter | null): ReportWriter | null => {
  if (!writer) return null;
  const runExclusive = async <T>(task: (active: ReportWriter) => Promise<T>): Promise<T> => {
    await acquire();
    try {
      return await task(writer);
    } finally {
      release();
    }
  };
  return {
    name: writer.name,
    model: writer.model,
    runExclusive,
    complete(prompt, signal) {
      return runExclusive((active) => {
        signal.throwIfAborted();
        return active.complete(prompt, signal);
      });
    },
  };
  };
}
