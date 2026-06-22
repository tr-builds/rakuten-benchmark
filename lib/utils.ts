import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * 商品名から販促・順位・付加情報の装飾を除去して短縮表示する。
 */
const PROMO_HINT_RE =
  /(クーポン|ランキング|販売実績|高評価|楽天[0-9０-９]|楽天1位|楽天市場|SALE|セール|期間限定|送料無料|タイムセール|キャンペーン|半額|OFF|新発売|新登場|特価|★|☆|No\.?[0-9０-９]|レビュー高評価|お買い得|限定)/i;

const HEAD_PROMO_RES = [
  /^(マラソン限定[0-9０-９%％]*クーポン[！!]+\s*)/,
  /^(マラソン限定[0-9０-９%％]*\s*)/,
  /^([0-9０-９]+%[OoＯｏ][Ff][Ff][！!]+\s*)/,
  /^(クーポン配布中[！!]+\s*)/,
  /^(セール中[！!]+\s*)/,
  /^(タイムセール[！!]*\s*)/,
  /^(期間限定[！!]*\s*)/,
  /^(ご予約品\s*)/,
  /^(新発売[！!]*\s*)/,
  /^(新登場[！!]*\s*)/,
];

const STANDALONE_BADGE_RE =
  /(ご予約品|予約販売|予約受付|送料無料|新着|本日限定|まとめ買い|お買い得|【新発売】|【新登場】|【ランキング1位】|楽天ランキング[0-9０-９]+位獲得|レビュー高評価[0-9０-９.]*)/g;

export function sanitizeProductName(raw: string | null | undefined): string {
  if (!raw) return "";
  let s = raw;
  for (let i = 0; i < 3; i++) {
    const before = s;
    s = s.replace(/【[^】]*】/g, (m) => (PROMO_HINT_RE.test(m) ? "" : m));
    if (s === before) break;
  }
  for (let i = 0; i < 3; i++) {
    const before = s;
    for (const re of HEAD_PROMO_RES) s = s.replace(re, "");
    s = s.trimStart();
    if (s === before) break;
  }
  s = s.replace(STANDALONE_BADGE_RE, "");
  s = s.replace(/[\s　]+/g, " ").trim();
  const sep = s.search(/[｜|》>]|\s\/\s/);
  if (sep > 8) s = s.slice(0, sep).trim();
  if (s.length > 42) s = s.slice(0, 40) + "…";
  return s;
}
