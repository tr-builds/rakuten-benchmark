/**
 * 競合ベンチマーク実行 API。
 *   POST /api/benchmark
 *   body: { keyword?, genreId?, priceMin?, priceMax?, hits?, targetShopCode?, targetItemCode?, extractSpecs?, specLimit? }
 *
 * LLM はプラン内 Claude CLI を既定で使用。時間がかかるため maxDuration を長めに。
 */
import { NextResponse } from "next/server";
import { runBenchmark } from "@/lib/benchmark/run";
import type { BenchmarkRequest } from "@/lib/benchmark/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 600;

export async function POST(req: Request) {
  let body: BenchmarkRequest;
  try {
    body = (await req.json()) as BenchmarkRequest;
  } catch {
    return NextResponse.json({ error: "JSON ボディが不正です" }, { status: 400 });
  }
  if (!body.keyword && !body.genreId) {
    return NextResponse.json({ error: "keyword か genreId のいずれかを指定してください" }, { status: 400 });
  }
  try {
    const result = await runBenchmark({
      keyword: body.keyword?.trim() || undefined,
      genreId: body.genreId?.toString().trim() || undefined,
      priceMin: body.priceMin != null ? Number(body.priceMin) : undefined,
      priceMax: body.priceMax != null ? Number(body.priceMax) : undefined,
      hits: body.hits != null ? Number(body.hits) : undefined,
      targetShopCode: body.targetShopCode?.trim() || undefined,
      targetItemCode: body.targetItemCode?.trim() || undefined,
      extractSpecs: Boolean(body.extractSpecs),
      specLimit: body.specLimit != null ? Number(body.specLimit) : undefined,
    });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
