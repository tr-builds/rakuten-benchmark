import { PageHeader } from "@/components/PageHeader";
import { BenchmarkClient } from "@/components/BenchmarkClient";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Rakuten Position Map"
        title="競合ベンチマーク"
        subtitle="楽天の同ジャンル競合との立ち位置を一目で見せる商談ツール。データは楽天公開API。競合の売上・在庫数は取得できないため、価格・レビュー数（売れ行きの目安）・評価点・公開スペックで比較します。分析対象の店舗/商品はその都度入力します。"
      />
      <BenchmarkClient />
    </>
  );
}
