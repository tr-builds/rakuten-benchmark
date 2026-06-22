/**
 * スペック抽出（LLMによる構造化）。2段階。
 *  1段目: ジャンル/商品サンプルから「この商材で比較すべきスペック軸」を定義
 *  2段目: 各商品の itemName + itemCaption + catchcopy から軸ごとに値を抽出
 *
 * ★捏造防止が最重要：
 *  - 説明文に明記がない項目は必ず null（不明）。推測・捏造を禁止。
 *  - 抽出した各値に、根拠となった原文の抜粋（source_text）を併記。
 *  - 出力は JSON のみ。
 * 抽出結果は JSON ファイルにキャッシュ。
 */
import { generateJson } from "../llm/client";
import { axesSignature, getCachedAxes, setCachedAxes, getCachedSpec, setCachedSpec } from "./cache";
import type { ItemSpecs, RakutenItem, SpecValue, SpecMap } from "./types";

const LLM_CONCURRENCY = Number(process.env.BENCHMARK_LLM_CONCURRENCY || 3);

export async function defineAxes(opts: {
  genreId: string | null;
  genreName: string | null;
  keyword?: string;
  sampleNames: string[];
}): Promise<string[]> {
  const sig = `${opts.genreId ?? ""}|${opts.keyword ?? opts.genreName ?? ""}`;
  const cached = getCachedAxes(sig);
  if (cached && cached.length) return cached;

  const prompt = [
    "あなたはEC（楽天市場）の商品比較表を設計する専門家です。",
    "以下の商材について、購入検討者が実際に比較する『重要なスペック軸』を5〜7個、日本語の短い名詞で挙げてください。",
    "制約：",
    "- この商材に固有の軸にする（全商材共通の固定項目を作らない）。",
    "- 商品説明文から判定できる客観的なスペックに限る（雰囲気・印象は不可）。",
    "- 価格・レビュー数・評価点は別途扱うので軸に含めない。",
    "",
    `ジャンル: ${opts.genreName ?? opts.keyword ?? "(不明)"}`,
    "商品名サンプル:",
    ...opts.sampleNames.slice(0, 12).map((n, i) => `${i + 1}. ${n}`),
    "",
    '出力は JSON 配列のみ（前置き・Markdown 不可）。例: ["プレート素材","温度調整段階","重量"]',
  ].join("\n");

  const axes = await generateJson<string[]>(prompt, { maxTokens: 512 });
  const clean = (Array.isArray(axes) ? axes : []).map((a) => String(a).trim()).filter(Boolean).slice(0, 7);
  if (clean.length) setCachedAxes(sig, clean);
  return clean;
}

async function extractOne(item: RakutenItem, axes: string[], sig: string): Promise<ItemSpecs> {
  const cached = getCachedSpec(item.itemCode, sig);
  if (cached) return cached;

  const prompt = [
    "あなたはEC商品の説明文から、指定されたスペック軸の値を抽出する作業者です。",
    "",
    "【絶対ルール（最重要）】",
    "- 説明文に明記がない軸は、必ず value を null にする。推測・推定・一般常識での補完を禁止する。",
    "- value を埋めた場合は、根拠となった原文の該当箇所をそのまま source_text に抜粋する（改変・要約しない）。",
    "- value が null のときは source_text を空文字 \"\" にする。",
    "- 出力は JSON のみ。前置き・説明・Markdown のコードフェンスを付けない。",
    "",
    "抽出する軸:",
    ...axes.map((a) => `- ${a}`),
    "",
    "商品名: " + item.itemName,
    "キャッチコピー: " + (item.catchcopy || "(なし)"),
    "説明文: " + (item.itemCaption || "(なし)").slice(0, 4000),
    "",
    "出力フォーマット（各軸について）:",
    '{ "軸名": { "value": "値 または null", "source_text": "原文抜粋 または \\"\\"" }, ... }',
  ].join("\n");

  const raw = await generateJson<Record<string, unknown>>(prompt, { maxTokens: 1500 });

  const out: ItemSpecs = {};
  for (const axis of axes) {
    const cell = raw?.[axis] as Partial<SpecValue> | undefined;
    let value: string | null = null;
    let source = "";
    if (cell && typeof cell === "object") {
      const v = (cell as { value?: unknown }).value;
      if (v !== null && v !== undefined && String(v).trim() !== "" && String(v).trim().toLowerCase() !== "null") {
        value = String(v).trim();
        const st = (cell as { source_text?: unknown }).source_text;
        source = st == null ? "" : String(st).trim();
      }
    }
    if (value !== null && source === "") value = null; // 根拠なしは不明扱い
    out[axis] = { value, source_text: value === null ? "" : source };
  }

  setCachedSpec(item.itemCode, sig, out);
  return out;
}

export async function extractSpecs(
  items: RakutenItem[],
  axes: string[],
): Promise<{ specs: SpecMap; extracted: number; skipped: number; warnings: string[] }> {
  const sig = axesSignature(axes);
  const specs: SpecMap = {};
  const warnings: string[] = [];
  let extracted = 0;
  let skipped = 0;

  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const item = items[cursor++];
      try {
        specs[item.itemCode] = await extractOne(item, axes, sig);
        extracted++;
      } catch (e) {
        skipped++;
        const msg = e instanceof Error ? e.message : String(e);
        if (warnings.length < 5) warnings.push(`抽出スキップ: ${item.itemCode} (${msg.slice(0, 80)})`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, LLM_CONCURRENCY) }, worker));
  return { specs, extracted, skipped, warnings };
}
