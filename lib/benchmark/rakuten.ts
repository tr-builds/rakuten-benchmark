/**
 * 楽天ウェブサービス 商品検索API クライアント（2026-04-01 新仕様）。
 *  - endpoint: https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260401
 *  - applicationId は UUID、accessKey 必須（ヘッダー名は厳密に `accessKey`）
 *  - `Origin` ヘッダー必須（アプリ登録の「許可されたウェブサイト」と一致）
 *  - スクレイピングはしない（APIのみ）。1秒間隔・429は待機リトライ。
 *
 * 取得できるのは公開情報のみ（競合の売上・在庫数・CVR・受注は取れない）。
 */
import {
  RAKUTEN_APP_ID,
  RAKUTEN_ACCESS_KEY,
  RAKUTEN_AFFILIATE_ID,
  RAKUTEN_ORIGIN,
  RAKUTEN_REQUEST_INTERVAL_MS,
} from "./config";
import type { RakutenItem } from "./types";

const SEARCH_ENDPOINT =
  "https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260401";
const MAX_HITS_PER_PAGE = 30;

let lastRequestAt = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function throttle() {
  const wait = lastRequestAt + RAKUTEN_REQUEST_INTERVAL_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();
}

export function assertRakutenConfigured() {
  const missing: string[] = [];
  if (!RAKUTEN_APP_ID) missing.push("RAKUTEN_APPLICATION_ID");
  if (!RAKUTEN_ACCESS_KEY) missing.push("RAKUTEN_ACCESS_KEY");
  if (!RAKUTEN_ORIGIN) missing.push("RAKUTEN_ORIGIN");
  if (missing.length) {
    throw new Error(`楽天APIの環境変数が未設定です: ${missing.join(", ")}（.env を確認してください）`);
  }
}

type RawItem = Record<string, unknown>;

function toItem(raw: RawItem): RakutenItem {
  const it = (raw.Item ?? raw) as RawItem;
  const num = (k: string) => {
    const v = it[k];
    const n = typeof v === "string" ? Number(v) : (v as number);
    return Number.isFinite(n) ? (n as number) : 0;
  };
  const str = (k: string) => {
    const v = it[k];
    return typeof v === "string" ? v : v == null ? "" : String(v);
  };
  return {
    itemCode: str("itemCode"),
    itemName: str("itemName"),
    itemPrice: num("itemPrice"),
    itemCaption: str("itemCaption"),
    catchcopy: str("catchcopy"),
    reviewCount: num("reviewCount"),
    reviewAverage: num("reviewAverage"),
    shopName: str("shopName"),
    shopCode: str("shopCode"),
    shopUrl: str("shopUrl"),
    genreId: str("genreId"),
    itemUrl: str("itemUrl"),
    imageUrl:
      str("mediumImageUrls") ||
      (Array.isArray(it.mediumImageUrls)
        ? String((it.mediumImageUrls as Array<{ imageUrl?: string }>)[0]?.imageUrl ?? "")
        : ""),
    pointRate: num("pointRate"),
    postageFlag: num("postageFlag"),
    availability: num("availability"),
  };
}

type PageParams = {
  keyword?: string;
  genreId?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  sort?: string;
};

async function searchPage(p: PageParams): Promise<RakutenItem[]> {
  assertRakutenConfigured();
  const qs = new URLSearchParams();
  qs.set("applicationId", RAKUTEN_APP_ID);
  if (RAKUTEN_AFFILIATE_ID) qs.set("affiliateId", RAKUTEN_AFFILIATE_ID);
  qs.set("format", "json");
  qs.set("hits", String(MAX_HITS_PER_PAGE));
  qs.set("page", String(p.page ?? 1));
  qs.set("sort", p.sort ?? "-reviewCount");
  if (p.keyword) qs.set("keyword", p.keyword);
  if (p.genreId) qs.set("genreId", p.genreId);
  if (p.minPrice && p.minPrice > 0) qs.set("minPrice", String(Math.floor(p.minPrice)));
  if (p.maxPrice && p.maxPrice > 0) qs.set("maxPrice", String(Math.floor(p.maxPrice)));

  const url = `${SEARCH_ENDPOINT}?${qs.toString()}`;
  let attempt = 0;
  while (true) {
    attempt++;
    await throttle();
    const res = await fetch(url, {
      method: "GET",
      headers: {
        accessKey: RAKUTEN_ACCESS_KEY,
        Origin: RAKUTEN_ORIGIN,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (res.status === 429) {
      if (attempt >= 3) throw new Error("楽天API: レート制限（429）が続いています");
      await sleep(RAKUTEN_REQUEST_INTERVAL_MS * attempt * 2);
      continue;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`楽天API エラー (${res.status}): ${body.slice(0, 300)}`);
    }
    const json = (await res.json()) as { Items?: RawItem[] };
    const items = Array.isArray(json.Items) ? json.Items : [];
    return items.map(toItem).filter((i) => i.itemCode);
  }
}

export async function searchCompetitors(p: {
  keyword?: string;
  genreId?: string;
  minPrice?: number;
  maxPrice?: number;
  hits: number;
}): Promise<RakutenItem[]> {
  const pages = Math.ceil(Math.min(p.hits, 300) / MAX_HITS_PER_PAGE);
  const all: RakutenItem[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= pages; page++) {
    const batch = await searchPage({
      keyword: p.keyword,
      genreId: p.genreId,
      minPrice: p.minPrice,
      maxPrice: p.maxPrice,
      page,
    });
    for (const it of batch) {
      if (seen.has(it.itemCode)) continue;
      seen.add(it.itemCode);
      all.push(it);
    }
    if (batch.length < MAX_HITS_PER_PAGE) break;
    if (all.length >= p.hits) break;
  }
  return all.slice(0, p.hits);
}

export function dominantGenreId(items: RakutenItem[]): string | null {
  const count = new Map<string, number>();
  for (const it of items) {
    if (!it.genreId) continue;
    count.set(it.genreId, (count.get(it.genreId) ?? 0) + 1);
  }
  let best: string | null = null;
  let max = 0;
  for (const [g, c] of count) {
    if (c > max) {
      max = c;
      best = g;
    }
  }
  return best;
}
