/**
 * 設定。すべて環境変数で差し替え可能（ハードコード禁止）。
 */

/** 楽天アプリID（新仕様の UUID）。RAKUTEN_APPLICATION_ID を優先、後方互換で RAKUTEN_APP_ID */
export const RAKUTEN_APP_ID =
  process.env.RAKUTEN_APPLICATION_ID || process.env.RAKUTEN_APP_ID || "";

/** アクセスキー（新仕様で必須）。ヘッダー名は厳密に `accessKey` */
export const RAKUTEN_ACCESS_KEY = process.env.RAKUTEN_ACCESS_KEY || "";

/** アフィリエイトID（任意） */
export const RAKUTEN_AFFILIATE_ID = process.env.RAKUTEN_AFFILIATE_ID || "";

/** Origin ヘッダー（新仕様で必須・許可サイトと一致させる） */
export const RAKUTEN_ORIGIN = process.env.RAKUTEN_ORIGIN || "";

/** 商品検索APIのリクエスト間隔（ms）。最低1秒（レート制限対策） */
export const RAKUTEN_REQUEST_INTERVAL_MS = Number(
  process.env.RAKUTEN_REQUEST_INTERVAL_MS || 1100,
);

export const DEFAULT_HITS = Number(process.env.BENCHMARK_DEFAULT_HITS || 60);
export const DEFAULT_SPEC_LIMIT = Number(process.env.BENCHMARK_SPEC_LIMIT || 24);
export const PRICE_BAND_FACTOR = Number(process.env.BENCHMARK_PRICE_BAND_FACTOR || 0.5);

/** LLMプロバイダ（claude-cli / gemini / anthropic）。既定はプラン内Claude CLI */
export const LLM_PROVIDER = (process.env.LLM_PROVIDER || "claude-cli").trim();

/**
 * claude-cli で使うモデル。未指定なら CLI 既定（＝Opus 4.8）。
 * Opus でもプラン内（無料の範囲）で動く。精度重視なら Opus 推奨。
 */
export const CLAUDE_CLI_MODEL = (process.env.CLAUDE_CLI_MODEL || "").trim();
