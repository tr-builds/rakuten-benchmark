"use client";

import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { CHART } from "@/components/chartColors";

export type MapPoint = {
  x: number;
  y: number;
  z: number;
  label: string;
  shop: string;
  kind: "target" | "comp";
};

type Props = {
  points: MapPoint[];
  xLabel: string;
  yLabel: string;
  xFormatter?: (v: number) => string;
  yFormatter?: (v: number) => string;
  height?: number;
};

function TooltipBox({
  active, payload, xLabel, yLabel, xFormatter, yFormatter,
}: {
  active?: boolean;
  payload?: Array<{ payload: MapPoint }>;
  xLabel: string;
  yLabel: string;
  xFormatter: (v: number) => string;
  yFormatter: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-md border border-[var(--rule)] bg-paper px-3 py-2 shadow-sm max-w-[280px]">
      <div className="text-[12px] font-bold text-ink leading-snug line-clamp-2">{p.label}</div>
      <div className="mt-0.5 text-[11px] text-ink-muted">{p.shop}</div>
      <div className="mt-1.5 flex gap-3 text-[11px] num">
        <span className="text-ink-soft">{xLabel}: <b className="text-ink">{xFormatter(p.x)}</b></span>
        <span className="text-ink-soft">{yLabel}: <b className="text-ink">{yFormatter(p.y)}</b></span>
      </div>
      {p.kind === "target" && <div className="mt-1 text-[10px] font-bold text-[var(--orange-dark)]">★ 分析対象</div>}
    </div>
  );
}

export function ScatterPositionMap({
  points, xLabel, yLabel,
  xFormatter = (v) => v.toLocaleString("ja-JP"),
  yFormatter = (v) => v.toLocaleString("ja-JP"),
  height = 440,
}: Props) {
  if (points.length === 0) {
    return <div className="py-16 text-center text-[13px] text-ink-muted">表示するデータがありません</div>;
  }
  const comps = points.filter((p) => p.kind === "comp");
  const targets = points.filter((p) => p.kind === "target");

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 16, right: 24, bottom: 36, left: 12 }}>
        <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" />
        <XAxis
          type="number" dataKey="x" name={xLabel}
          tick={{ fontSize: 11, fill: CHART.inkMuted }}
          tickFormatter={(v) => xFormatter(v as number)}
          label={{ value: xLabel, position: "bottom", offset: 8, fontSize: 12, fill: CHART.inkMuted }}
          domain={["dataMin", "dataMax"]}
        />
        <YAxis
          type="number" dataKey="y" name={yLabel}
          tick={{ fontSize: 11, fill: CHART.inkMuted }}
          tickFormatter={(v) => yFormatter(v as number)}
          width={64}
          label={{ value: yLabel, angle: -90, position: "left", offset: -2, fontSize: 12, fill: CHART.inkMuted }}
          domain={["dataMin", "dataMax"]}
        />
        <ZAxis type="number" dataKey="z" range={[50, 340]} />
        <Tooltip
          cursor={{ strokeDasharray: "3 3", stroke: CHART.ruleStrong }}
          content={(props) => (
            <TooltipBox
              {...(props as { active?: boolean; payload?: Array<{ payload: MapPoint }> })}
              xLabel={xLabel} yLabel={yLabel} xFormatter={xFormatter} yFormatter={yFormatter}
            />
          )}
        />
        <Scatter name="競合" data={comps} fill={CHART.inkFaint} fillOpacity={0.5} isAnimationActive={false} />
        <Scatter name="分析対象" data={targets} fill={CHART.orange} stroke={CHART.redDeep} strokeWidth={2} isAnimationActive={false} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
