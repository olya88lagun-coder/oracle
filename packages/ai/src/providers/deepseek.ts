import type { ReportWriter } from "../writer";

export const DEEPSEEK_MODEL = "deepseek-v4.1-flash";
export const YANDEX_CHAT_URL = "https://ai.api.cloud.yandex.net/v1/chat/completions";
type ChatBody = { usage?: unknown; choices?: { finish_reason?: string; message?: { content?: unknown } }[] };

export function createDeepSeekWriter(p: {
  apiKey: string;
  folderId: string;
  fetchFn: typeof fetch;
  maxTokens?: number;
  onUsage?: (usage: unknown) => void;
}): ReportWriter {
  return {
    name: "yandex-ai-studio",
    model: DEEPSEEK_MODEL,
    async complete(prompt, signal) {
      const response = await p.fetchFn(YANDEX_CHAT_URL, {
        method: "POST",
        signal,
        headers: { authorization: `Bearer ${p.apiKey}`, "content-type": "application/json", accept: "application/json", "OpenAI-Project": p.folderId },
        body: JSON.stringify({
          model: `gpt://${p.folderId}/${DEEPSEEK_MODEL}`,
          messages: [{ role: "system", content: prompt.system }, { role: "user", content: prompt.user }],
          temperature: 0.3,
          // Рассуждения входят в лимит max_tokens; для структурированной главы оставляем бюджет на текст.
          reasoning_effort: "low",
          max_tokens: p.maxTokens ?? 5000,
          stream: false,
        }),
      });
      // Никогда не сохраняем ответ HTTP-ошибки: в нём могут быть данные запроса.
      if (!response.ok) throw new Error(`DeepSeek responded ${response.status}`);
      const body = (await response.json()) as ChatBody;
      p.onUsage?.(body.usage);
      const choice = body.choices?.[0];
      if (choice?.finish_reason === "length") throw new Error("DeepSeek output truncated");
      if (choice?.finish_reason === "content_filter") throw new Error("DeepSeek content filtered");
      const content = choice?.message?.content;
      if (typeof content !== "string" || !content.trim()) throw new Error("DeepSeek answer has no content");
      return content;
    },
  };
}
