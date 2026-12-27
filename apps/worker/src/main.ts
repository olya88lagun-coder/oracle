import { LILA_QUEUES, QUEUES, RECEIPTS_QUEUE, type ConclusionJob, type GenerateNatalReportJob, type GenerateReportJob, type GenerateThreadReportJob, type GuideMoveJob, type ReceiptsReminderJob } from "@oracle/core";
import { createDb } from "@oracle/db";
import { PgBoss } from "pg-boss";
import { createWriter, createSharedLimiter } from "./ai";
import { readWorkerEnv } from "./env";
import { runGenerate } from "./generate";
import { runGenerateNatal } from "./generate-natal";
import { runGenerateThread } from "./generate-thread";
import { runConclusion, runGuideMove } from "./lila";
import { log } from "./log";
import { runReceiptsReminder } from "./receipts";
import { dryRunSender, type Sender } from "./senders";
import { createVkSender } from "./vk";

const SHUTDOWN_TIMEOUT_MS = 20_000;

const env = readWorkerEnv();
const db = createDb(env.DATABASE_URL, { maxConnections: env.poolMax });
// Один ограничитель на все очереди: запросов к модели одновременно не больше AI_CONCURRENCY
const limit = createSharedLimiter(env.aiConcurrency);
const writer = limit(createWriter(env.ai, fetch));
const paidWriter = limit(createWriter(env.ai, fetch, true));

// Без токена и без режима «в холостую» напоминание о чеках только пишет в лог, что оно не настроено
const { receipts } = env;
const sender: Sender | null = receipts.dryRun ? dryRunSender(log) : receipts.vkGroupToken ? createVkSender({ token: receipts.vkGroupToken, fetchFn: fetch }) : null;

const boss = new PgBoss({ connectionString: env.DATABASE_URL, max: env.poolMax });
boss.on("error", (error) => log("error", "pg-boss error", { error: String(error) }));
await boss.start();
await boss.createQueue(QUEUES.generateReport);
await boss.createQueue(QUEUES.generateNatalReport);
await boss.createQueue(QUEUES.generateThreadReport);
await boss.createQueue(LILA_QUEUES.guideMove);
await boss.createQueue(LILA_QUEUES.conclusion);
await boss.createQueue(RECEIPTS_QUEUE);

await boss.work<GenerateReportJob>(QUEUES.generateReport, async ([job]) => {
  if (!job) return;
  try {
    await runGenerate(job.data, { db, writer: paidWriter, log, concurrency: env.aiConcurrency });
  } catch (error) {
    // pg-boss пометит задачу для повтора, но в лог контейнера без этого ничего не попадёт.
    // У ошибок Drizzle в тексте только запрос, а причина (ECONNRESET, нарушение ограничения) лежит в cause
    log("warn", "generate job failed", { purchaseId: job.data.purchaseId, error: String(error), cause: error instanceof Error ? String(error.cause) : undefined });
    throw error;
  }
});

await boss.work<GenerateNatalReportJob>(QUEUES.generateNatalReport, async ([job]) => {
  if (!job) return;
  try {
    await runGenerateNatal(job.data, { db, writer: paidWriter, log, concurrency: env.aiConcurrency });
  } catch (error) {
    log("warn", "natal generate job failed", { purchaseId: job.data.purchaseId, error: String(error), cause: error instanceof Error ? String(error.cause) : undefined });
    throw error;
  }
});

await boss.work<GenerateThreadReportJob>(QUEUES.generateThreadReport, async ([job]) => {
  if (!job) return;
  try {
    await runGenerateThread(job.data, { db, log });
  } catch (error) {
    // В тексте ошибки сборщика только номера глав и ключи, личных данных нет
    log("warn", "thread generate job failed", { purchaseId: job.data.purchaseId, error: String(error), cause: error instanceof Error ? String(error.cause) : undefined });
    throw error;
  }
});

await boss.work<GuideMoveJob>(LILA_QUEUES.guideMove, async ([job]) => {
  if (!job) return;
  try {
    await runGuideMove(job.data, { db, writer, log });
  } catch (error) {
    log("warn", "guide job failed", { gameId: job.data.gameId, n: job.data.n, error: String(error) });
    throw error;
  }
});

await boss.work<ConclusionJob>(LILA_QUEUES.conclusion, async ([job]) => {
  if (!job) return;
  try {
    await runConclusion(job.data, { db, writer, log });
  } catch (error) {
    log("warn", "conclusion job failed", { gameId: job.data.gameId, error: String(error) });
    throw error;
  }
});

await boss.work<ReceiptsReminderJob>(RECEIPTS_QUEUE, async ([job]) => {
  if (!job) return;
  try {
    await runReceiptsReminder(job.data, { db, send: sender, ownerVkId: receipts.ownerVkId, appUrl: receipts.appUrl, log });
  } catch (error) {
    log("warn", "receipts reminder failed", { bucket: job.data.bucket, error: String(error), cause: error instanceof Error ? String(error.cause) : undefined });
    throw error;
  }
});

log("info", "worker started", { ai: env.ai.provider });

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  log("info", "worker stopping", { signal });
  await boss.stop({ graceful: true, timeout: SHUTDOWN_TIMEOUT_MS });
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
