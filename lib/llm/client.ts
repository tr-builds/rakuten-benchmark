/**
 * LLM クライアント（プロバイダ差し替え可能）。
 *
 * 既定は LLM_PROVIDER=claude-cli ＝「プラン内のClaude」。APIキー不要。
 *   端末の `claude` CLI をヘッドレス（-p）で呼び、サブスク認証をそのまま使う。
 *   モデルは CLAUDE_CLI_MODEL（未指定なら CLI 既定＝Opus 4.8）。Opus でもプラン内（無料の範囲）。
 *
 * 他に gemini（GEMINI_API_KEY）、anthropic（ANTHROPIC_API_KEY）に切替可能。
 */
import { execFile } from "node:child_process";
import os from "node:os";
import { LLM_PROVIDER, CLAUDE_CLI_MODEL } from "../benchmark/config";

export type GenerateOptions = {
  maxTokens?: number;
  timeoutMs?: number;
};

/** 応答テキストから JSON 本体を取り出す（フェンスや前置きを除去） */
export function extractJson(text: string): string {
  let s = text.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const firstObj = s.indexOf("{");
  const firstArr = s.indexOf("[");
  const start =
    firstArr === -1 ? firstObj : firstObj === -1 ? firstArr : Math.min(firstObj, firstArr);
  if (start > 0) s = s.slice(start);
  const end = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]"));
  if (end >= 0 && end < s.length - 1) s = s.slice(0, end + 1);
  return s.trim();
}

function runClaudeCli(prompt: string, timeoutMs: number): Promise<string> {
  const args = ["-p", prompt, "--output-format", "json"];
  if (CLAUDE_CLI_MODEL) args.push("--model", CLAUDE_CLI_MODEL);
  return new Promise((resolve, reject) => {
    execFile(
      "claude",
      args,
      { cwd: os.tmpdir(), timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024, env: process.env },
      (err, stdout, stderr) => {
        if (err) {
          return reject(
            new Error(`claude CLI 実行失敗: ${err.message}${stderr ? ` / ${String(stderr).slice(0, 300)}` : ""}`),
          );
        }
        try {
          const parsed = JSON.parse(stdout) as { result?: string; is_error?: boolean; subtype?: string };
          if (parsed.is_error) return reject(new Error(`claude CLI エラー応答: ${parsed.subtype ?? "unknown"}`));
          resolve(parsed.result ?? "");
        } catch {
          resolve(stdout);
        }
      },
    );
  });
}

async function runGemini(prompt: string, opts: GenerateOptions): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY が設定されていません");
  const model = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json", maxOutputTokens: opts.maxTokens ?? 4096 },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini API エラー (${res.status}): ${(await res.text().catch(() => "")).slice(0, 300)}`);
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  return parts.map((p: { text?: string }) => p.text ?? "").join("");
}

async function runAnthropic(prompt: string, opts: GenerateOptions): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY が設定されていません");
  const model = process.env.ANTHROPIC_MODEL || "claude-haiku-4-5";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: opts.maxTokens ?? 4096, temperature: 0, messages: [{ role: "user", content: prompt }] }),
  });
  if (!res.ok) throw new Error(`Anthropic API エラー (${res.status}): ${(await res.text().catch(() => "")).slice(0, 300)}`);
  const json = await res.json();
  const blocks = json?.content ?? [];
  return blocks.map((b: { text?: string }) => b.text ?? "").join("");
}

export function llmProviderName(): string {
  return LLM_PROVIDER;
}

export function llmModelName(): string {
  if (LLM_PROVIDER === "claude-cli") return CLAUDE_CLI_MODEL || "claude-opus (CLI既定)";
  if (LLM_PROVIDER === "gemini") return process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
  if (LLM_PROVIDER === "anthropic") return process.env.ANTHROPIC_MODEL || "claude-haiku-4-5";
  return LLM_PROVIDER;
}

export async function generateText(prompt: string, opts: GenerateOptions = {}): Promise<string> {
  const timeoutMs = opts.timeoutMs ?? 180_000;
  switch (LLM_PROVIDER) {
    case "gemini":
      return runGemini(prompt, opts);
    case "anthropic":
      return runAnthropic(prompt, opts);
    case "claude-cli":
    default:
      return runClaudeCli(prompt, timeoutMs);
  }
}

export async function generateJson<T = unknown>(prompt: string, opts: GenerateOptions = {}): Promise<T> {
  const text = await generateText(prompt, opts);
  return JSON.parse(extractJson(text)) as T;
}
