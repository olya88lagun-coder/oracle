import { expect, test, vi } from "vitest";
import { createDeepSeekWriter, DEEPSEEK_MODEL, YANDEX_CHAT_URL } from "./deepseek";
import { providerFailure } from "../generate";

const signal = new AbortController().signal;
const prompt = { system: "s", user: "u" };
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
test("sends the official model URI, scoped key and prompt; returns final content only", async () => {
  const usage = { prompt_tokens: 15, completion_tokens: 20 };
  const onUsage = vi.fn();
  const fetchFn = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => response({ usage, choices: [{ message: { content: '{"ok":true}', reasoning_content: "private" } }] }));
  const writer = createDeepSeekWriter({ apiKey: "test", folderId: "folder", fetchFn, onUsage });
  expect(writer.model).toBe(DEEPSEEK_MODEL);
  expect(await writer.complete(prompt, signal)).toBe('{"ok":true}');
  expect(onUsage).toHaveBeenCalledWith(usage);
  const [url, init] = fetchFn.mock.calls[0]!;
  expect(url).toBe(YANDEX_CHAT_URL);
  expect(init?.signal).toBe(signal);
  expect(init?.headers).toMatchObject({ authorization: "Bearer test", "OpenAI-Project": "folder" });
  expect(JSON.parse(init?.body as string)).toEqual({ model: "gpt://folder/deepseek-v4.1-flash", messages: [{ role: "system", content: "s" }, { role: "user", content: "u" }], temperature: 0.3, reasoning_effort: "low", max_tokens: 5000, stream: false });
});
const failures: [Response, string][] = [
  [response({ error: "secret" }, 502), "http_502"],
  [response({ error: "secret" }, 429), "http_429"],
  [response({ choices: [{ finish_reason: "length", message: { content: "unfinished" } }] }), "output_truncated"],
  [response({ choices: [{ finish_reason: "content_filter" }] }), "content_filtered"],
  [response({ choices: [{ message: { content: " " } }] }), "empty_answer"],
 ];
test.each(failures)("classifies failures without leaking provider bodies", async (res, reason) => {
  const writer = createDeepSeekWriter({ apiKey: "test", folderId: "folder", fetchFn: vi.fn(async () => res) });
  try { await writer.complete(prompt, signal); throw new Error("unexpected success"); }
  catch (error) { expect(providerFailure(error)).toBe(reason); expect(String(error)).not.toContain("secret"); }
});
