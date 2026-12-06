/**
 * Thin client for any OpenAI-compatible chat endpoint.
 *  - Default: Groq free tier serving open-weight gpt-oss models (Apache 2.0).
 *  - Local: Ollama (LLM_BASE_URL=http://localhost:11434/v1, LLM_MODEL=llama3.1).
 * If nothing is configured, llmAvailable() is false and callers fall back to deterministic code.
 * Server-only: keys never reach the browser.
 */
const BASE = process.env.LLM_BASE_URL || "https://api.groq.com/openai/v1";
const MODEL = process.env.LLM_MODEL || "openai/gpt-oss-120b";
const FAST_MODEL = process.env.LLM_FAST_MODEL || "openai/gpt-oss-20b";
const KEY = process.env.LLM_API_KEY || process.env.GROQ_API_KEY || "";

export const llmAvailable = () => Boolean(KEY) || BASE.includes("localhost") || BASE.includes("127.0.0.1");
export const llmModel = () => MODEL;

export async function chatJSON<T>(
  system: string,
  user: string,
  opts: { fast?: boolean; temperature?: number; maxTokens?: number } = {},
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25_000);
  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", ...(KEY ? { Authorization: `Bearer ${KEY}` } : {}) },
      body: JSON.stringify({
        model: opts.fast ? FAST_MODEL : MODEL,
        temperature: opts.temperature ?? 0.4,
        max_tokens: opts.maxTokens ?? 1200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`LLM ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const j = await res.json();
    const content: string = j.choices?.[0]?.message?.content ?? "{}";
    return JSON.parse(content.replace(/^```(json)?|```$/g, "")) as T;
  } finally {
    clearTimeout(timer);
  }
}
