"use client";

import { Fragment, useState } from "react";
import { cn, sanitizeProductName } from "@/lib/utils";
import type { RakutenItem, SpecMap } from "@/lib/benchmark/types";

type Props = {
  items: RakutenItem[];
  specs: SpecMap;
  axes: string[];
  targetItemCode?: string | null;
  defaultVisible?: number;
};

/**
 * スペック比較テーブル（裏方の確認用）。
 *  - null は「— 不足」（無理に埋めない）。
 *  - 行クリックで source_text（原文の根拠）を展開 → 「これ本当？」に原文で答えられる。
 */
export function BenchmarkSpecTable({ items, specs, axes, targetItemCode, defaultVisible = 10 }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);

  const rows = items.filter((it) => specs[it.itemCode]);
  const visible = expanded ? rows : rows.slice(0, defaultVisible);
  const hidden = Math.max(0, rows.length - defaultVisible);

  if (axes.length === 0 || rows.length === 0) {
    return (
      <div className="border border-[var(--rule)] rounded-lg bg-paper px-5 py-8 text-center text-[13px] text-ink-muted">
        スペック抽出データがありません（「スペックも抽出する」を有効にして再実行してください）。
      </div>
    );
  }

  return (
    <div className="border border-[var(--rule)] rounded-lg bg-paper overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px] border-collapse">
          <thead>
            <tr className="bg-[var(--surface)]/80 text-ink-muted">
              <th className="py-2.5 pl-4 pr-3 text-left eyebrow font-bold sticky left-0 bg-[var(--surface)]/80 min-w-[220px]">商品</th>
              <th className="py-2.5 px-3 text-right eyebrow font-bold w-[90px]">価格</th>
              <th className="py-2.5 px-3 text-right eyebrow font-bold w-[80px]">レビュー</th>
              {axes.map((a) => (
                <th key={a} className="py-2.5 px-3 text-left eyebrow font-bold min-w-[110px]">{a}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((it) => {
              const isTarget = targetItemCode ? it.itemCode === targetItemCode : false;
              const spec = specs[it.itemCode] ?? {};
              const isOpen = openRow === it.itemCode;
              return (
                <Fragment key={it.itemCode}>
                  <tr
                    onClick={() => setOpenRow(isOpen ? null : it.itemCode)}
                    className={cn(
                      "border-t border-[var(--rule)] cursor-pointer hover:bg-[var(--paper-warm)]",
                      isTarget && "bg-[var(--orange-soft)]/40 hover:bg-[var(--orange-soft)]/60",
                    )}
                  >
                    <td className={cn("py-2.5 pl-4 pr-3 text-ink sticky left-0", isTarget ? "bg-[var(--orange-soft)]/40" : "bg-paper")}>
                      <div className="flex items-center gap-1.5">
                        <span className="text-ink-faint text-[10px]">{isOpen ? "▼" : "▸"}</span>
                        {isTarget && <span className="text-[10px] font-bold text-[var(--orange-dark)] shrink-0">★対象</span>}
                        <span className="line-clamp-1 leading-snug">{sanitizeProductName(it.itemName) || it.itemName}</span>
                      </div>
                      <div className="mt-0.5 pl-4 text-[10.5px] text-ink-faint line-clamp-1">{it.shopName}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right num text-ink">{it.itemPrice.toLocaleString("ja-JP")}</td>
                    <td className="py-2.5 px-3 text-right num text-ink-soft">{it.reviewCount.toLocaleString("ja-JP")}</td>
                    {axes.map((a) => {
                      const cell = spec[a];
                      const has = cell && cell.value != null;
                      return (
                        <td key={a} className={cn("py-2.5 px-3 text-[12px]", has ? "text-ink" : "text-ink-faint")}>
                          {has ? cell!.value : "— 不足"}
                        </td>
                      );
                    })}
                  </tr>
                  {isOpen && (
                    <tr className="border-t border-[var(--rule)] bg-[var(--paper-warm)]">
                      <td colSpan={3 + axes.length} className="px-4 py-3">
                        <div className="text-[10.5px] font-bold text-ink-muted mb-1.5 eyebrow">抽出根拠（原文抜粋）</div>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-1.5">
                          {axes.map((a) => {
                            const cell = spec[a];
                            return (
                              <div key={a} className="text-[11.5px] leading-snug">
                                <span className="font-semibold text-ink-soft">{a}：</span>
                                {cell && cell.value != null ? (
                                  <>
                                    <span className="text-ink">{cell.value}</span>
                                    {cell.source_text && <span className="block text-[10.5px] text-ink-faint mt-0.5">「{cell.source_text}」</span>}
                                  </>
                                ) : (
                                  <span className="text-ink-faint">— 説明文に記載なし（推測しない）</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        <a
                          href={it.itemUrl} target="_blank" rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-block mt-2.5 text-[11px] font-semibold text-[var(--orange)] hover:underline"
                        >
                          楽天の商品ページで確認 →
                        </a>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {hidden > 0 && (
        <div className="border-t border-[var(--rule)] px-5 py-3 bg-[var(--paper-warm)] text-center">
          <button
            onClick={() => setExpanded((v) => !v)}
            className={cn(
              "text-[13px] font-semibold px-4 py-1.5 rounded-md transition-colors",
              expanded ? "bg-[var(--surface)] text-ink-soft hover:bg-[var(--surface-2)]" : "bg-[var(--navy)] text-white hover:bg-[var(--navy-soft)]",
            )}
          >
            {expanded ? "折りたたむ" : `すべて表示（残り ${hidden} 件）`}
          </button>
        </div>
      )}
    </div>
  );
}
