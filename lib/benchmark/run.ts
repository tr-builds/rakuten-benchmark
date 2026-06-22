/**
 * ベンチマーク実行のオーケストレーション。
 *  1. 競合商品群の取得（同ジャンル/キーワード＋価格帯フィルタ）
 *  2. 分析対象（主役）の特定（店舗コード or 商品コード指定）
 *  3. （任意）スペック抽出（LLM・捏造防止つき・キャッシュ）
 *
 * 「自店固定」は持たない。分析対象はリクエストごとに店舗/商品コードで指定する商談ツール仕様。
 */
import { searchCompetitors, dominantGenreId } from "./rakuten";
import { defineAxes, extractSpecs } from "./specExtract";
import { llmProviderName, llmModelName } from "../llm/client";
import { DEFAULT_HITS, DEFAULT_SPEC_LIMIT, PRICE_BAND_FACTOR } from "./config";
import type { BenchmarkRequest, BenchmarkResult, RakutenItem } from "./types";

function matchesTarget(item: RakutenItem, targetItemCode: string): boolean {
  const t = targetItemCode.toLowerCase();
  const code = item.itemCode.toLowerCase();
  return code === t || code.endsWith(`:${t}`) || code.includes(t);
}

export async function runBenchmark(req: BenchmarkRequest): Promise<BenchmarkResult> {
  const hits = Math.min(Math.max(req.hits ?? DEFAULT_HITS, 10), 200);
  const warnings: string[] = [];

  if (!req.keyword && !req.genreId) {
    throw new Error("keyword か genreId のいずれかが必要です");
  }

  let items = await searchCompetitors({
    keyword: req.keyword,
    genreId: req.genreId,
    minPrice: req.priceMin,
    maxPrice: req.priceMax,
    hits,
  });

  if (items.length === 0) {
    return {
      items: [],
      axes: [],
      specs: {},
      target: null,
      genreId: req.genreId ?? null,
      genreName: null,
      meta: {
        fetched: 0,
        priceMin: req.priceMin ?? null,
        priceMax: req.priceMax ?? null,
        specExtracted: 0,
        specSkipped: 0,
        llmProvider: llmProviderName(),
        llmModel: llmModelName(),
        warnings: ["検索結果が0件でした（キーワード/ジャンル/価格帯を見直してください）"],
      },
    };
  }

  // 分析対象の特定
  let target: RakutenItem | null = null;
  if (req.targetItemCode) {
    target = items.find((i) => matchesTarget(i, req.targetItemCode!)) ?? null;
    if (!target) warnings.push(`指定の対象商品(${req.targetItemCode})が検索結果に見つかりませんでした`);
  }
  if (!target && req.targetShopCode) {
    const code = req.targetShopCode.toLowerCase();
    const shopItems = items
      .filter((i) => i.shopCode.toLowerCase() === code)
      .sort((a, b) => b.reviewCount - a.reviewCount);
    target = shopItems[0] ?? null;
    if (!target) warnings.push(`指定の店舗(${req.targetShopCode})の商品が検索結果に見つかりませんでした`);
  }

  // 価格帯フィルタ（未指定なら対象価格 ± PRICE_BAND_FACTOR で自動推定。対象がなければ中央値ベース）
  let priceMin = req.priceMin ?? null;
  let priceMax = req.priceMax ?? null;
  if (priceMin == null || priceMax == null) {
    let base = target?.itemPrice ?? 0;
    if (!base) {
      const prices = items.map((i) => i.itemPrice).filter((p) => p > 0).sort((a, b) => a - b);
      base = prices.length ? prices[Math.floor(prices.length / 2)] : 0; // 中央値
    }
    if (base > 0) {
      priceMin = priceMin ?? Math.floor(base * (1 - PRICE_BAND_FACTOR));
      priceMax = priceMax ?? Math.ceil(base * (1 + PRICE_BAND_FACTOR));
    }
  }
  if (priceMin != null || priceMax != null) {
    const lo = priceMin ?? 0;
    const hi = priceMax ?? Number.MAX_SAFE_INTEGER;
    const filtered = items.filter(
      (i) => (i.itemPrice >= lo && i.itemPrice <= hi) || (target && i.itemCode === target.itemCode),
    );
    if (filtered.length >= 5) items = filtered;
    else warnings.push("価格帯で絞ると競合が少なすぎるため、価格フィルタを緩めました");
  }

  items.sort((a, b) => b.reviewCount - a.reviewCount);
  const genreId = req.genreId ?? dominantGenreId(items);

  let axes: string[] = [];
  let specs = {};
  let specExtracted = 0;
  let specSkipped = 0;

  if (req.extractSpecs) {
    try {
      const sampleNames = items.slice(0, 12).map((i) => i.itemName);
      axes = await defineAxes({ genreId, genreName: req.keyword ?? null, keyword: req.keyword, sampleNames });
      if (axes.length === 0) {
        warnings.push("比較軸を定義できませんでした（スペック抽出をスキップ）");
      } else {
        const specLimit = Math.min(req.specLimit ?? DEFAULT_SPEC_LIMIT, items.length);
        const targetsForSpec = [...items.slice(0, specLimit)];
        if (target && !targetsForSpec.some((i) => i.itemCode === target!.itemCode)) targetsForSpec.push(target);
        const res = await extractSpecs(targetsForSpec, axes);
        specs = res.specs;
        specExtracted = res.extracted;
        specSkipped = res.skipped;
        warnings.push(...res.warnings);
      }
    } catch (e) {
      warnings.push(`スペック抽出に失敗（散布図のみ表示）: ${(e instanceof Error ? e.message : String(e)).slice(0, 120)}`);
    }
  }

  return {
    items,
    axes,
    specs,
    target,
    genreId,
    genreName: null,
    meta: {
      fetched: items.length,
      priceMin,
      priceMax,
      specExtracted,
      specSkipped,
      llmProvider: llmProviderName(),
      llmModel: llmModelName(),
      warnings,
    },
  };
}
