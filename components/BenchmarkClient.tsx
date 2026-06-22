"use client";

import { useMemo, useState } from "react";
import { SectionHeader } from "@/components/PageHeader";
import { AiCommentBox } from "@/components/AiCommentBox";
import { ScatterPositionMap, type MapPoint } from "@/components/ScatterPositionMap";
import { BenchmarkSpecTable } from "@/components/BenchmarkSpecTable";
import { cn, sanitizeProductName } from "@/lib/utils";
import type { AxisMode, BenchmarkResult, RakutenItem } from "@/lib/benchmark/types";

const AXES: { mode: AxisMode; label: string; hint: string }[] = [
  { mode: "price-review", label: "価格 × レビュー数", hint: "売れ行きの目安で立ち位置を見る（基本）" },
  { mode: "price-score", label: "価格 × 評価点", hint: "満足度（★平均）で見る" },
  { mode: "realprice-review", label: "実質価格 × レビュー数", hint: "ポイント還元を引いた実質価格で見る" },
];

function realPrice(it: RakutenItem): number {
  const rate = Math.max(0, it.pointRate || 0);
  return Math.round(it.itemPrice * (1 - rate / 100));
}

function axisAccessors(mode: AxisMode) {
  switch (mode) {
    case "price-score":
      return { x: (it: RakutenItem) => it.itemPrice, y: (it: RakutenItem) => it.reviewAverage, xLabel: "価格（円）", yLabel: "評価点（★）", xFmt: (v: number) => v.toLocaleString("ja-JP"), yFmt: (v: number) => v.toFixed(2) };
    case "realprice-review":
      return { x: (it: RakutenItem) => realPrice(it), y: (it: RakutenItem) => it.reviewCount, xLabel: "実質価格（円・P還元込）", yLabel: "レビュー数（件）", xFmt: (v: number) => v.toLocaleString("ja-JP"), yFmt: (v: number) => v.toLocaleString("ja-JP") };
    case "price-review":
    default:
      return { x: (it: RakutenItem) => it.itemPrice, y: (it: RakutenItem) => it.reviewCount, xLabel: "価格（円）", yLabel: "レビュー数（件）", xFmt: (v: number) => v.toLocaleString("ja-JP"), yFmt: (v: number) => v.toLocaleString("ja-JP") };
  }
}

export function BenchmarkClient() {
  const [keyword, setKeyword] = useState("");
  const [genreId, setGenreId] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [targetShopCode, setTargetShopCode] = useState("");
  const [targetItemCode, setTargetItemCode] = useState("");
  const [hits, setHits] = useState("60");
  const [extractSpecs, setExtractSpecs] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BenchmarkResult | null>(null);

  const [axisMode, setAxisMode] = useState<AxisMode>("price-review");
  const [specFilters, setSpecFilters] = useState<Record<string, string>>({});

  async function run() {
    setError(null);
    setLoading(true);
    setResult(null);
    setSpecFilters({});
    try {
      const res = await fetch("/api/benchmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: keyword.trim() || undefined,
          genreId: genreId.trim() || undefined,
          priceMin: priceMin ? Number(priceMin) : undefined,
          priceMax: priceMax ? Number(priceMax) : undefined,
          targetShopCode: targetShopCode.trim() || undefined,
          targetItemCode: targetItemCode.trim() || undefined,
          hits: hits ? Number(hits) : undefined,
          extractSpecs,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || `エラー (${res.status})`);
      setResult(json as BenchmarkResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  const acc = axisAccessors(axisMode);

  const filterOptions = useMemo(() => {
    if (!result) return {} as Record<string, string[]>;
    const opt: Record<string, Set<string>> = {};
    for (const axis of result.axes) opt[axis] = new Set();
    for (const it of result.items) {
      const spec = result.specs[it.itemCode];
      if (!spec) continue;
      for (const axis of result.axes) {
        const v = spec[axis]?.value;
        if (v) opt[axis].add(v);
      }
    }
    const out: Record<string, string[]> = {};
    for (const axis of result.axes) {
      const vals = [...opt[axis]].sort();
      if (vals.length >= 2) out[axis] = vals;
    }
    return out;
  }, [result]);

  const filteredItems = useMemo(() => {
    if (!result) return [];
    const active = Object.entries(specFilters).filter(([, v]) => v);
    if (active.length === 0) return result.items;
    return result.items.filter((it) => {
      if (result.target && it.itemCode === result.target.itemCode) return true;
      const spec = result.specs[it.itemCode];
      if (!spec) return false;
      return active.every(([axis, val]) => spec[axis]?.value === val);
    });
  }, [result, specFilters]);

  const points: MapPoint[] = useMemo(() => {
    if (!result) return [];
    return filteredItems
      .map((it) => {
        const isTarget = result.target ? it.itemCode === result.target.itemCode : false;
        return {
          x: acc.x(it),
          y: acc.y(it),
          z: isTarget ? 2.4 : 1,
          label: sanitizeProductName(it.itemName) || it.itemName,
          shop: it.shopName,
          kind: (isTarget ? "target" : "comp") as MapPoint["kind"],
        };
      })
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  }, [result, filteredItems, acc]);

  const comment = useMemo(() => {
    if (!result || !result.target) return null;
    const t = result.target;
    const competitors = filteredItems.filter((i) => i.itemCode !== t.itemCode);
    const n = competitors.length;
    if (n === 0) return null;
    const sorted = [...filteredItems].sort((a, b) => b.reviewCount - a.reviewCount);
    const rank = sorted.findIndex((i) => i.itemCode === t.itemCode) + 1;
    const total = filteredItems.length;
    const cheaperThanTarget = competitors.filter((i) => i.itemPrice < t.itemPrice).length;
    const pctBottom = rank / total;
    const tone = pctBottom > 0.66 ? "alert" : pctBottom > 0.33 ? "warning" : "good";
    const headline =
      `同価格帯・同カテゴリの競合 ${n} 商品中、対象商品「${sanitizeProductName(t.itemName) || t.itemName}」は` +
      `レビュー数（売れ行きの目安）で **${total}件中 ${rank}位**。`;
    return { tone: tone as "alert" | "warning" | "good", headline, cheaperThanTarget, n, rank, total };
  }, [result, filteredItems]);

  return (
    <div className="px-6 py-8 space-y-10">
      <section>
        <SectionHeader
          eyebrow="00"
          title="比較条件"
          hint="分析したい商品カテゴリのキーワード（または楽天ジャンルID）で競合を取得します。データは楽天公開API（売上・在庫数は取得不可、取れるのは公開情報のみ）。"
        />
        <div className="bg-paper border border-[var(--rule)] rounded-lg p-5 space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="検索キーワード（ジャンルを表す語）" hint="例: 玄米茶 ティーバッグ">
              <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="例: 玄米茶 ティーバッグ" className={inputCls} />
            </Field>
            <Field label="楽天ジャンルID（任意）" hint="指定すると検索キーワードより優先">
              <input value={genreId} onChange={(e) => setGenreId(e.target.value)} placeholder="例: 510915" className={cn(inputCls, "num")} />
            </Field>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="分析対象の店舗コード（任意）" hint="この店の商品を主役として強調（楽天 item.rakuten.co.jp/〈ここ〉/）">
              <input value={targetShopCode} onChange={(e) => setTargetShopCode(e.target.value)} placeholder="例: sample-shop" className={inputCls} />
            </Field>
            <Field label="分析対象の商品コード（任意）" hint="特定商品を主役にしたい時。店舗コードより優先">
              <input value={targetItemCode} onChange={(e) => setTargetItemCode(e.target.value)} placeholder="例: shop:item123" className={inputCls} />
            </Field>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            <Field label="価格下限（円・任意）">
              <input value={priceMin} onChange={(e) => setPriceMin(e.target.value)} inputMode="numeric" placeholder="自動" className={cn(inputCls, "num")} />
            </Field>
            <Field label="価格上限（円・任意）">
              <input value={priceMax} onChange={(e) => setPriceMax(e.target.value)} inputMode="numeric" placeholder="自動" className={cn(inputCls, "num")} />
            </Field>
            <Field label="取得件数">
              <select value={hits} onChange={(e) => setHits(e.target.value)} className={cn(inputCls, "num")}>
                <option value="30">30件</option>
                <option value="60">60件</option>
                <option value="90">90件</option>
                <option value="120">120件</option>
              </select>
            </Field>
          </div>
          <div className="flex items-center justify-between gap-4 flex-wrap pt-1">
            <label className="flex items-center gap-2 text-[13px] text-ink-soft cursor-pointer">
              <input type="checkbox" checked={extractSpecs} onChange={(e) => setExtractSpecs(e.target.checked)} className="w-4 h-4 accent-[var(--orange)]" />
              スペックも抽出する（LLM・捏造防止つき。やや時間がかかります）
            </label>
            <button
              onClick={run}
              disabled={loading || (!keyword.trim() && !genreId.trim())}
              className={cn(
                "px-5 py-2.5 rounded-md text-[13px] font-bold transition-colors",
                loading || (!keyword.trim() && !genreId.trim())
                  ? "bg-[var(--surface-2)] text-ink-faint cursor-not-allowed"
                  : "bg-[var(--orange)] text-white hover:bg-[var(--orange-dark)]",
              )}
            >
              {loading ? "分析中…" : "ベンチマークを実行"}
            </button>
          </div>
          {error && (
            <div className="text-[12.5px] text-[var(--red-deep)] bg-[var(--red-soft)]/60 border border-[var(--red)]/30 rounded-md px-3 py-2">{error}</div>
          )}
          {loading && extractSpecs && (
            <p className="text-[11.5px] text-ink-muted">
              スペック抽出はプラン内のClaude（Opus）で1件ずつ構造化しています（件数により数分）。散布図だけ先に見たい場合はチェックを外して再実行してください。2回目以降はキャッシュで高速です。
            </p>
          )}
        </div>
      </section>

      {result && result.items.length > 0 && (
        <>
          {result.meta.warnings.length > 0 && (
            <div className="text-[11.5px] text-ink-muted bg-[var(--amber-soft)]/50 border border-[var(--amber)]/30 rounded-md px-3 py-2 space-y-0.5">
              {result.meta.warnings.map((w, i) => <div key={i}>・{w}</div>)}
            </div>
          )}

          {comment && (
            <AiCommentBox tone={comment.tone} headline={comment.headline}>
              <p>
                同価格帯の競合 {comment.n} 商品のうち <b className="text-ink">{comment.cheaperThanTarget}</b> 商品が対象より低価格。
                レビュー数は<b className="text-ink">売れ行きの目安（代理指標）</b>であり販売実数ではありません。
                機能で負けているか価格で負けているか、あるいは商品ページの見せ方かは
                <b className="text-ink">商品ページの精査（運用代行の領域）</b>が必要です。
              </p>
            </AiCommentBox>
          )}

          <section>
            <SectionHeader
              eyebrow="01"
              title="ポジションマップ（競合の中での立ち位置）"
              hint="オレンジ＝分析対象、グレー＝競合。点にカーソルを当てると商品名が出ます。"
              right={
                <div className="flex gap-1 bg-[var(--surface)]/70 p-1 rounded-md">
                  {AXES.map((a) => (
                    <button
                      key={a.mode}
                      onClick={() => setAxisMode(a.mode)}
                      title={a.hint}
                      className={cn(
                        "px-2.5 py-1.5 rounded text-[11.5px] font-semibold transition-colors",
                        axisMode === a.mode ? "bg-[var(--navy)] text-white" : "text-ink-soft hover:bg-paper",
                      )}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              }
            />
            <div className="bg-paper border border-[var(--rule)] rounded-lg p-5">
              {Object.keys(filterOptions).length > 0 && (
                <div className="mb-4 pb-4 border-b border-[var(--rule)]">
                  <div className="text-[11px] font-bold text-ink-muted eyebrow mb-2">スペック条件で絞り込む（絞るほど比較が公平になります）</div>
                  <div className="flex flex-wrap gap-3">
                    {Object.entries(filterOptions).map(([axis, vals]) => (
                      <div key={axis} className="flex items-center gap-1.5">
                        <span className="text-[11.5px] text-ink-soft">{axis}</span>
                        <select
                          value={specFilters[axis] ?? ""}
                          onChange={(e) => setSpecFilters((s) => ({ ...s, [axis]: e.target.value }))}
                          className="px-2 py-1 text-[11.5px] border border-[var(--rule)] rounded bg-paper focus:outline-none focus:ring-2 focus:ring-[var(--orange)]/40"
                        >
                          <option value="">すべて</option>
                          {vals.map((v) => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </div>
                    ))}
                    {Object.values(specFilters).some(Boolean) && (
                      <button onClick={() => setSpecFilters({})} className="text-[11.5px] text-[var(--orange)] font-semibold hover:underline">条件をクリア</button>
                    )}
                  </div>
                </div>
              )}
              <ScatterPositionMap points={points} xLabel={acc.xLabel} yLabel={acc.yLabel} xFormatter={acc.xFmt} yFormatter={acc.yFmt} />
              <div className="mt-3 text-[11.5px] text-ink-muted text-center">
                {filteredItems.length} 商品を表示中
                {result.meta.priceMin != null && result.meta.priceMax != null && (
                  <span className="num"> ・ 価格帯 {result.meta.priceMin.toLocaleString("ja-JP")}〜{result.meta.priceMax.toLocaleString("ja-JP")}円</span>
                )}
                {!result.target && <span className="text-[var(--amber-deep)]"> ・ 分析対象が未指定/未検出です（店舗コードか商品コードを指定すると強調されます）</span>}
              </div>
            </div>
          </section>

          {result.axes.length > 0 && (
            <section>
              <SectionHeader
                eyebrow="02"
                title="スペック比較テーブル（確認用）"
                hint="比較条件を揃えるための裏方データ。行クリックで抽出の根拠（原文抜粋）を確認。記載のない項目は推測せず「— 不足」と表示します。"
              />
              <BenchmarkSpecTable items={filteredItems} specs={result.specs} axes={result.axes} targetItemCode={result.target?.itemCode ?? null} />
              <p className="mt-2 text-[11px] text-ink-faint">
                LLM: {result.meta.llmProvider}（{result.meta.llmModel}）／ 抽出 {result.meta.specExtracted} 件・スキップ {result.meta.specSkipped} 件。値は商品説明文からの抽出で、必ず原文の根拠を併記しています。
              </p>
            </section>
          )}
        </>
      )}

      {result && result.items.length === 0 && (
        <div className="bg-paper border border-[var(--rule)] rounded-lg px-5 py-10 text-center text-[13px] text-ink-muted">
          検索結果が0件でした。キーワード・ジャンルID・価格帯を見直してください。
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full px-3 py-2 text-[13px] border border-[var(--rule)] rounded-md bg-paper focus:outline-none focus:ring-2 focus:ring-[var(--orange)]/40";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[12px] font-semibold text-ink-soft mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[10.5px] text-ink-faint mt-1">{hint}</span>}
    </label>
  );
}
