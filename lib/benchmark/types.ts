/**
 * 競合ベンチマークの型定義。データソースは楽天ウェブサービス（公開API）。
 * 競合の売上・在庫・CVR・受注は取得できない。取れるのは公開情報のみ。
 */

export type RakutenItem = {
  itemCode: string;
  itemName: string;
  itemPrice: number;
  itemCaption: string;
  catchcopy: string;
  reviewCount: number;
  reviewAverage: number;
  shopName: string;
  shopCode: string;
  shopUrl: string;
  genreId: string;
  itemUrl: string;
  imageUrl: string;
  pointRate: number;
  postageFlag: number;
  availability: number;
};

/** 1つのスペック値（必ず原文の根拠を併記。捏造防止の要） */
export type SpecValue = {
  value: string | null; // 説明文に明記がない場合は必ず null
  source_text: string; // 根拠となった原文の抜粋。null のときは空文字
};

export type ItemSpecs = Record<string, SpecValue>;
export type SpecMap = Record<string, ItemSpecs>;

export type AxisMode = "price-review" | "price-score" | "realprice-review";

export type BenchmarkRequest = {
  keyword?: string;
  genreId?: string;
  priceMin?: number;
  priceMax?: number;
  hits?: number;
  /** 分析対象の店舗コード（楽天shopCode）。結果内のこの店の商品を主役として強調 */
  targetShopCode?: string;
  /** 分析対象の商品コード（指定時はこの商品を主役に） */
  targetItemCode?: string;
  extractSpecs?: boolean;
  specLimit?: number;
};

export type BenchmarkResult = {
  items: RakutenItem[];
  axes: string[];
  specs: SpecMap;
  /** 分析対象（主役）の商品（見つかれば） */
  target: RakutenItem | null;
  genreId: string | null;
  genreName: string | null;
  meta: {
    fetched: number;
    priceMin: number | null;
    priceMax: number | null;
    specExtracted: number;
    specSkipped: number;
    llmProvider: string;
    llmModel: string;
    warnings: string[];
  };
};
