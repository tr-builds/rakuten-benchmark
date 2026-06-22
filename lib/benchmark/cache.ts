/**
 * スペック抽出・比較軸のキャッシュ（JSONファイル）。
 * 単一ユーザーのローカル商談ツール用途なので、軽量なファイルキャッシュで十分。
 * 同じ商品を何度も LLM に投げない（コスト・速度対策）。
 */
import fs from "node:fs";
import path from "node:path";
import type { ItemSpecs } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const CACHE_PATH = path.join(DATA_DIR, "benchmark-cache.json");

type CacheShape = {
  axes: Record<string, string[]>; // signature -> 軸配列
  specs: Record<string, ItemSpecs>; // `${itemCode}::${axesSig}` -> specs
};

let cache: CacheShape | null = null;

function load(): CacheShape {
  if (cache) return cache;
  try {
    const raw = fs.readFileSync(CACHE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<CacheShape>;
    cache = { axes: parsed.axes ?? {}, specs: parsed.specs ?? {} };
  } catch {
    cache = { axes: {}, specs: {} };
  }
  return cache;
}

function persist() {
  if (!cache) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache), "utf-8");
}

export function axesSignature(axes: string[]): string {
  return [...axes].sort().join("|").slice(0, 240);
}

export function getCachedAxes(signature: string): string[] | null {
  const c = load();
  const a = c.axes[signature];
  return Array.isArray(a) && a.length ? a : null;
}

export function setCachedAxes(signature: string, axes: string[]) {
  const c = load();
  c.axes[signature] = axes;
  persist();
}

export function getCachedSpec(itemCode: string, sig: string): ItemSpecs | null {
  const c = load();
  return c.specs[`${itemCode}::${sig}`] ?? null;
}

export function setCachedSpec(itemCode: string, sig: string, specs: ItemSpecs) {
  const c = load();
  c.specs[`${itemCode}::${sig}`] = specs;
  persist();
}
