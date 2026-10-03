"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Table2, BarChart3 } from "lucide-react";
import { COMPONENT_LABELS, COMPONENTS, type Component } from "@/config/koufu";

// Categorical slots in fixed order (validated palette); components always map to the same slot.
const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300"];
export const COMPONENT_COLOR: Record<Component, string> = Object.fromEntries(
  COMPONENTS.map((c, i) => [c, SERIES[i]]),
) as Record<Component, string>;

const INK = { muted: "#898781", secondary: "#52514e", grid: "#e1e0d9", axis: "#c3c2b7", surface: "#ffffff" };
const axisProps = {
  tick: { fill: INK.muted, fontSize: 12 },
  tickLine: false,
  axisLine: { stroke: INK.axis },
} as const;

function TooltipBox({ title, rows }: { title: string; rows: { color?: string; label: string; value: string }[] }) {
  return (
    <div className="min-w-40 rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-foreground">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center justify-between gap-4 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            {r.color && <span className="size-2.5 rounded-sm" style={{ background: r.color }} />}
            {r.label}
          </span>
          <span className="font-semibold text-foreground tabular">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

export function TrendChart({
  data,
  change,
}: {
  data: { label: string; daily: number; rolling: number; t: number }[];
  change: { dateT: number; date: string; note: string } | null;
}) {
  const changeLabel = change ? data.find((d) => d.t >= change.dateT)?.label : undefined;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 24, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid stroke={INK.grid} vertical={false} />
        <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={28} />
        <YAxis {...axisProps} axisLine={false} unit="%" width={44} domain={[0, "auto"]} />
        <Tooltip
          cursor={{ stroke: INK.axis, strokeWidth: 1 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TooltipBox
                title={String(label)}
                rows={[
                  { color: SERIES[0], label: "7-day average", value: `${payload.find((p) => p.dataKey === "rolling")?.value}%` },
                  { color: INK.axis, label: "That day", value: `${payload.find((p) => p.dataKey === "daily")?.value}%` },
                ]}
              />
            ) : null
          }
        />
        {changeLabel && (
          <ReferenceLine
            x={changeLabel}
            stroke={INK.secondary}
            strokeDasharray="4 4"
            label={{ value: "Portion change", position: "top", fill: INK.secondary, fontSize: 12, fontWeight: 600 }}
          />
        )}
        <Line
          dataKey="daily"
          name="Daily"
          stroke={INK.axis}
          strokeWidth={1}
          dot={{ r: 2, fill: INK.axis, strokeWidth: 0 }}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
        <Line
          dataKey="rolling"
          name="7-day average"
          stroke={SERIES[0]}
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 5, stroke: INK.surface, strokeWidth: 2 }}
        />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: INK.secondary }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function ComponentStackChart({
  data,
  components,
}: {
  data: Record<string, number | string>[];
  components: Component[];
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const last = components[components.length - 1];
  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button
          onClick={() => setView((v) => (v === "chart" ? "table" : "chart"))}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {view === "chart" ? <Table2 className="size-3.5" /> : <BarChart3 className="size-3.5" />}
          {view === "chart" ? "View as table" : "View as chart"}
        </button>
      </div>
      {view === "chart" ? (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }} barCategoryGap="28%">
            <CartesianGrid stroke={INK.grid} vertical={false} />
            <XAxis dataKey="short" {...axisProps} />
            <YAxis {...axisProps} axisLine={false} unit=" kg" width={52} />
            <Tooltip
              cursor={{ fill: "rgba(0,0,0,0.04)" }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={String(payload[0].payload.label)}
                    rows={[...payload].reverse().map((p) => ({
                      color: COMPONENT_COLOR[p.dataKey as Component],
                      label: COMPONENT_LABELS[p.dataKey as Component],
                      value: `${Number(p.value).toFixed(1)} kg`,
                    }))}
                  />
                ) : null
              }
            />
            {components.map((c) => (
              <Bar
                key={c}
                dataKey={c}
                name={COMPONENT_LABELS[c]}
                stackId="w"
                fill={COMPONENT_COLOR[c]}
                stroke={INK.surface}
                strokeWidth={2}
                radius={c === last ? [4, 4, 0, 0] : 0}
              />
            ))}
            <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: INK.secondary }} />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Week</th>
                {components.map((c) => (
                  <th key={c} className="py-2 pr-3 text-right font-medium">
                    {COMPONENT_LABELS[c]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={String(row.label)} className="border-b last:border-0">
                  <td className="py-2 pr-3">{row.short}</td>
                  {components.map((c) => (
                    <td key={c} className="py-2 pr-3 text-right">
                      {Number(row[c]).toFixed(1)} kg
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function DishChart({ data }: { data: { dish: string; perPlate: number; pct: number; plates: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(150, data.length * 56)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 56, bottom: 0, left: 0 }} barCategoryGap="30%">
        <CartesianGrid stroke={INK.grid} horizontal={false} />
        <XAxis type="number" {...axisProps} unit=" g" />
        <YAxis type="category" dataKey="dish" {...axisProps} axisLine={false} width={130} />
        <Tooltip
          cursor={{ fill: "rgba(0,0,0,0.04)" }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipBox
                title={String(payload[0].payload.dish)}
                rows={[
                  { label: "Left per plate", value: `${payload[0].payload.perPlate} g` },
                  { label: "Share of portion", value: `${payload[0].payload.pct}%` },
                  { label: "Plates scanned", value: String(payload[0].payload.plates) },
                ]}
              />
            ) : null
          }
        />
        <Bar dataKey="perPlate" fill={SERIES[0]} radius={[0, 4, 4, 0]}>
          <LabelList
            dataKey="perPlate"
            position="right"
            formatter={(v) => `${v} g`}
            style={{ fill: INK.secondary, fontSize: 12, fontWeight: 600 }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PlateVsUnsoldChart({ data }: { data: Record<string, number | string>[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }} barGap={2} barCategoryGap="26%">
        <CartesianGrid stroke={INK.grid} vertical={false} />
        <XAxis dataKey="short" {...axisProps} />
        <YAxis {...axisProps} axisLine={false} unit=" kg" width={52} />
        <Tooltip
          cursor={{ fill: "rgba(0,0,0,0.04)" }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipBox
                title={String(payload[0].payload.label)}
                rows={payload.map((p) => ({
                  color: p.color,
                  label: String(p.name),
                  value: `${Number(p.value).toFixed(1)} kg`,
                }))}
              />
            ) : null
          }
        />
        <Bar dataKey="plate" name="Plate waste (students)" fill={SERIES[0]} radius={[4, 4, 0, 0]} />
        <Bar dataKey="unsold" name="Unsold / unprepared (kitchen)" fill={SERIES[1]} radius={[4, 4, 0, 0]} />
        <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: INK.secondary }} />
      </BarChart>
    </ResponsiveContainer>
  );
}
