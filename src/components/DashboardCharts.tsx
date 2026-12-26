import { useId, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  LabelList,
  ComposedChart,
  Line,
  AreaChart,
  Area,
} from 'recharts';
import { formatNum, formatPct } from '../data/initialData';

export interface ChartDatum {
  name: string;
  value: number;
  color: string;
  gradEnd?: string;
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
  unitLabel?: string;
  totalForPct?: number;
}

function GlassChartTooltip({
  active,
  payload,
  label,
  unitLabel = '',
  totalForPct,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const isSinglePie = payload.length === 1 && !label;
  const heading = isSinglePie ? String(payload[0].name ?? '') : label;

  return (
    <div className="min-w-[196px] rounded-xl border border-white/25 bg-[#090D15]/95 px-4 py-3 shadow-[0_18px_45px_rgba(0,0,0,0.65)] backdrop-blur-xl">
      {heading && (
        <p className="mb-2 border-b border-white/12 pb-1.5 text-xs font-bold tracking-wide text-white">
          {heading}
        </p>
      )}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => {
          const isPctSeries = String(entry.dataKey ?? '').includes('%') || String(entry.name ?? '').includes('%');
          const val = Number(entry.value ?? 0);
          const pct =
            !isPctSeries && totalForPct && totalForPct > 0
              ? `${((val / totalForPct) * 100).toFixed(1)}%`
              : null;
          const payloadColor =
            typeof entry.payload?.color === 'string' ? entry.payload.color : undefined;
          const swatch = payloadColor || entry.color || '#E59A3C';
          return (
            <div
              key={`${entry.name ?? entry.dataKey ?? idx}`}
              className="flex items-center justify-between gap-4 text-xs"
            >
              <span className="inline-flex items-center gap-2 text-[#E2E8F0]">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[3px] shadow-sm"
                  style={{ backgroundColor: swatch }}
                />
                <span>{isSinglePie ? unitLabel || 'Jumlah' : entry.name}</span>
              </span>
              <span className="font-mono font-bold tabular-nums text-white">
                {isPctSeries ? `${val.toFixed(1)}%` : formatNum(val)}
                {pct && (
                  <span className="ml-1.5 text-[11px] font-medium text-[#CBD5E1]">
                    ({pct})
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Precision automotive-style semi-circle arc gauge for KPI completion rates.
 */
export function CompletionArcGauge({
  pct,
  label,
  sublabel,
  accentStart = '#059669',
  accentEnd = '#34D399',
  segments,
}: {
  pct: number;
  label: string;
  sublabel: string;
  accentStart?: string;
  accentEnd?: string;
  segments?: { label: string; value: number; color: string }[];
}) {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 46;
  const cx = 64;
  const cy = 58;
  const circumference = Math.PI * r; // half circle
  const dashOffset = circumference * (1 - clamped / 100);

  // Subtle radial tick marks around the semicircle
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const angle = Math.PI + (i / 10) * Math.PI;
    const x1 = cx + (r + 5) * Math.cos(angle);
    const y1 = cy + (r + 5) * Math.sin(angle);
    const x2 = cx + (r + 9) * Math.cos(angle);
    const y2 = cy + (r + 9) * Math.sin(angle);
    return { x1, y1, x2, y2, major: i % 5 === 0 };
  });

  const totalSeg = segments ? Math.max(1, segments.reduce((s, x) => s + x.value, 0)) : 1;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-t border-white/12 pt-4">
      <div className="relative mx-auto sm:mx-0 h-[76px] w-[128px] shrink-0">
        <svg viewBox="0 0 128 72" className="h-full w-full overflow-visible">
          <defs>
            <linearGradient id={`gauge-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={accentStart} />
              <stop offset="100%" stopColor={accentEnd} />
            </linearGradient>
            <filter id={`gauge-glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle instrument ticks */}
          {ticks.map((t, idx) => (
            <line
              key={idx}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? 'rgba(248,250,252,0.45)' : 'rgba(248,250,252,0.18)'}
              strokeWidth={t.major ? 1.8 : 1}
              strokeLinecap="round"
            />
          ))}

          {/* Track arc */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={9}
            strokeLinecap="round"
          />

          {/* Active luminous arc */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke={`url(#gauge-${uid})`}
            strokeWidth={9}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            filter={`url(#gauge-glow-${uid})`}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0.5 flex flex-col items-center">
          <span className="font-mono text-lg font-bold leading-none tabular-nums text-white">
            {clamped.toFixed(1)}%
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-white">{label}</span>
          <span className="font-mono text-[11px] tabular-nums text-[#CBD5E1]">{sublabel}</span>
        </div>
        {segments && (
          <>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              {segments.map((seg) => (
                <div
                  key={seg.label}
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${(seg.value / totalSeg) * 100}%`,
                    backgroundColor: seg.color,
                  }}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#E2E8F0]">
              {segments.map((seg) => (
                <span key={seg.label} className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: seg.color }} />
                  <span className="font-sans text-[#CBD5E1]">{seg.label}</span>
                  <span className="font-semibold text-white">{formatPct(seg.value, totalSeg, 1)}</span>
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Executive Donut Chart with tachometer outer ring, glowing segments,
 * centered active KPI readout, and embedded proportion bars in legend rows.
 */
export function StatusDonutChart({
  data,
  centerValue,
  centerLabel,
  unitLabel,
  footerNote,
}: {
  data: ChartDatum[];
  centerValue: string;
  centerLabel: string;
  unitLabel: string;
  footerNote?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const nonZero = data.filter((d) => d.value > 0);
  const activeItem = activeIndex !== null ? nonZero[activeIndex] : null;

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="relative mx-auto h-56 w-full max-w-[270px]">
        {/* Precision instrument outer/inner concentric rings */}
        <svg
          viewBox="0 0 220 220"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle
            cx="110"
            cy="110"
            r="98"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
            strokeDasharray="2 6"
          />
          <circle
            cx="110"
            cy="110"
            r="56"
            fill="rgba(9,13,21,0.5)"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="1"
          />
        </svg>

        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <defs>
              {nonZero.map((entry, idx) => (
                <linearGradient
                  key={entry.name}
                  id={`donut-${uid}-${idx}`}
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                  <stop
                    offset="100%"
                    stopColor={entry.gradEnd ?? entry.color}
                    stopOpacity={0.9}
                  />
                </linearGradient>
              ))}
              <filter id={`donut-glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <Pie
              data={nonZero.length > 0 ? nonZero : [{ name: 'Kosong', value: 1, color: '#334155' }]}
              cx="50%"
              cy="50%"
              innerRadius={64}
              outerRadius={91}
              paddingAngle={nonZero.length > 1 ? 3.5 : 0}
              cornerRadius={8}
              startAngle={90}
              endAngle={-270}
              dataKey="value"
              nameKey="name"
              stroke="rgba(9,12,17,0.85)"
              strokeWidth={2.5}
              onMouseEnter={(_, idx) => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {nonZero.length > 0 ? (
                nonZero.map((entry, idx) => {
                  const isActive = activeIndex === idx;
                  return (
                    <Cell
                      key={entry.name}
                      fill={`url(#donut-${uid}-${idx})`}
                      opacity={activeIndex === null || isActive ? 1 : 0.35}
                      filter={isActive ? `url(#donut-glow-${uid})` : undefined}
                      stroke={isActive ? '#FFFFFF' : 'rgba(9,12,17,0.85)'}
                      strokeWidth={isActive ? 2 : 2.5}
                      className="transition-all duration-200 cursor-pointer"
                    />
                  );
                })
              ) : (
                <Cell fill="#334155" />
              )}
            </Pie>
            {nonZero.length > 0 && (
              <Tooltip
                content={<GlassChartTooltip unitLabel={unitLabel} totalForPct={total} />}
              />
            )}
          </PieChart>
        </ResponsiveContainer>

        {/* Centered Metric */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className="font-mono text-[26px] font-bold leading-none tabular-nums tracking-tight drop-shadow"
            style={{ color: activeItem ? activeItem.color : '#FFFFFF' }}
          >
            {activeItem ? formatNum(activeItem.value) : centerValue}
          </span>
          <span className="mt-1 max-w-[106px] text-[11px] font-semibold leading-tight text-[#E2E8F0]">
            {activeItem
              ? `${activeItem.name}`
              : centerLabel}
          </span>
          {activeItem && (
            <span className="mt-0.5 font-mono text-[10.5px] tabular-nums text-[#CBD5E1]">
              {formatPct(activeItem.value, total, 1)}
            </span>
          )}
        </div>
      </div>

      {/* Legend Rows with Embedded Proportion Micro-Bars */}
      <div className="space-y-2.5 border-t border-white/10 pt-3.5">
        {data.map((entry) => {
          const nonZeroIdx = nonZero.findIndex((x) => x.name === entry.name);
          const isHighlighted = activeIndex !== null && nonZeroIdx === activeIndex;
          const pctNum = total > 0 ? (entry.value / total) * 100 : 0;
          return (
            <div
              key={entry.name}
              onMouseEnter={() => {
                if (nonZeroIdx >= 0) setActiveIndex(nonZeroIdx);
              }}
              onMouseLeave={() => setActiveIndex(null)}
              className={`rounded-lg px-2 py-1.5 transition-colors cursor-default ${
                isHighlighted ? 'bg-white/10' : 'hover:bg-white/6'
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-[13px]">
                <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[#F1F5F9]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="truncate">{entry.name}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-2 font-mono tabular-nums">
                  <span className="font-bold text-white">{formatNum(entry.value)}</span>
                  <span className="w-12 text-right text-xs text-[#CBD5E1]">
                    {formatPct(entry.value, total, 1)}
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${pctNum}%`,
                    background: `linear-gradient(90deg, ${entry.gradEnd ?? entry.color}, ${entry.color})`,
                  }}
                />
              </div>
            </div>
          );
        })}
        {footerNote && (
          <p className="pt-1 text-[11px] font-mono tabular-nums text-[#CBD5E1]">{footerNote}</p>
        )}
      </div>
    </div>
  );
}

/**
 * Ranked executive horizontal bar chart for PIC workload with glow tracks & drill-down.
 */
export function PicWorkloadBarChart({
  data,
  unitLabel = 'PR Out',
  onBarClick,
}: {
  data: ChartDatum[];
  unitLabel?: string;
  onBarClick?: (name: string) => void;
}) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const sorted = useMemo(() => [...data].sort((a, b) => b.value - a.value), [data]);
  const total = sorted.reduce((s, d) => s + d.value, 0);
  const maxVal = Math.max(1, ...sorted.map((d) => d.value));
  const leader = sorted[0];

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      {/* Quick Leader Callout */}
      {leader && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs">
          <div className="min-w-0">
            <span className="text-[#CBD5E1]">Beban tertinggi: </span>
            <span className="font-bold text-white">{leader.name}</span>
          </div>
          <span
            className="font-mono font-bold tabular-nums shrink-0"
            style={{ color: leader.color }}
          >
            {formatPct(leader.value, total, 1)} porsi
          </span>
        </div>
      )}

      {/* Ranked Luminous Bars */}
      <div className="space-y-3.5 my-auto">
        {sorted.map((entry, idx) => {
          const widthPct = (entry.value / maxVal) * 100;
          const sharePct = formatPct(entry.value, total, 1);
          const isHovered = hoveredName === entry.name;
          return (
            <button
              key={entry.name}
              type="button"
              onClick={() => onBarClick?.(entry.name)}
              onMouseEnter={() => setHoveredName(entry.name)}
              onMouseLeave={() => setHoveredName(null)}
              className={`block w-full rounded-lg p-1.5 text-left transition-all duration-200 ${
                onBarClick ? 'cursor-pointer' : 'cursor-default'
              } ${isHovered ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'}`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex h-5 w-6 shrink-0 items-center justify-center rounded bg-white/10 font-mono text-[10.5px] font-bold tabular-nums text-[#E2E8F0]">
                    0{idx + 1}
                  </span>
                  <span
                    className={`truncate text-[13.5px] font-semibold tracking-tight transition-colors ${
                      entry.name === 'BELUM PIC' ? 'text-[#FCA5A5]' : 'text-white'
                    }`}
                  >
                    {entry.name}
                  </span>
                </div>
                <div className="flex shrink-0 items-baseline gap-2 font-mono tabular-nums">
                  <span className="text-[15px] font-bold text-white">{formatNum(entry.value)}</span>
                  <span className="text-[11.5px] text-[#CBD5E1] w-11 text-right">{sharePct}</span>
                </div>
              </div>
              <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${Math.max(entry.value > 0 ? 4 : 0, widthPct)}%`,
                    background: `linear-gradient(90deg, ${entry.gradEnd ?? entry.color}, ${entry.color})`,
                    boxShadow: isHovered ? `0 0 14px ${entry.color}88` : `0 0 8px ${entry.color}33`,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-[#CBD5E1]">
        <span>{onBarClick ? 'Klik baris untuk membuka profil PIC' : unitLabel}</span>
        <span className="font-mono font-bold tabular-nums text-white">
          Total {formatNum(total)} {unitLabel}
        </span>
      </div>
    </div>
  );
}

/**
 * Hunting Activity Chart with 3 visual modes (Tumpuk / Berdampingan / Area),
 * interactive channel toggle legend, and insight summary strip.
 */
export interface ActivityRow {
  pic: string;
  'Lokal H1–H3': number;
  'Online H1–H3': number;
  'LN H1–H6': number;
  Pembelian: number;
}

const ACTIVITY_SERIES = [
  { key: 'Lokal H1–H3', label: 'Lokal H1–H3', start: '#D97706', end: '#FBBF24' },
  { key: 'Online H1–H3', label: 'Online H1–H3', start: '#2563EB', end: '#60A5FA' },
  { key: 'LN H1–H6', label: 'LN H1–H6', start: '#7C3AED', end: '#A78BFA' },
  { key: 'Pembelian', label: 'Pembelian', start: '#059669', end: '#34D399' },
] as const;

type ActivityKey = (typeof ACTIVITY_SERIES)[number]['key'];

export function ActivityChannelChart({ data }: { data: ActivityRow[] }) {
  const uid = useId().replace(/:/g, '');
  const [mode, setMode] = useState<'stacked' | 'grouped' | 'area'>('stacked');
  const [hidden, setHidden] = useState<Set<ActivityKey>>(new Set());

  const toggleSeries = (key: ActivityKey) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else if (next.size < ACTIVITY_SERIES.length - 1) {
        next.add(key);
      }
      return next;
    });
  };

  const activeSeries = ACTIVITY_SERIES.filter((s) => !hidden.has(s.key));

  const totals = useMemo(() => {
    const t = {
      'Lokal H1–H3': 0,
      'Online H1–H3': 0,
      'LN H1–H6': 0,
      Pembelian: 0,
    };
    data.forEach((row) => {
      t['Lokal H1–H3'] += row['Lokal H1–H3'];
      t['Online H1–H3'] += row['Online H1–H3'];
      t['LN H1–H6'] += row['LN H1–H6'];
      t.Pembelian += row.Pembelian;
    });
    const grand = t['Lokal H1–H3'] + t['Online H1–H3'] + t['LN H1–H6'] + t.Pembelian;
    const dominant = ACTIVITY_SERIES.reduce((best, s) => (t[s.key] > t[best.key] ? s : best), ACTIVITY_SERIES[0]);
    return { ...t, grand, dominant };
  }, [data]);

  const chartData = useMemo(
    () =>
      data.map((row) => ({
        ...row,
        visibleTotal: activeSeries.reduce((sum, s) => sum + row[s.key], 0),
      })),
    [data, activeSeries]
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Insight Strip */}
      <div className="grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs">
        <div className="min-w-0">
          <p className="text-[#CBD5E1]">Total Aktivitas</p>
          <p className="font-mono text-base font-bold tabular-nums text-white">{formatNum(totals.grand)}</p>
        </div>
        <div className="min-w-0 border-l border-white/10 pl-3">
          <p className="text-[#CBD5E1]">Kanal Dominan</p>
          <p className="truncate text-sm font-bold" style={{ color: totals.dominant.end }}>
            {totals.dominant.label}
          </p>
        </div>
        <div className="min-w-0 border-l border-white/10 pl-3">
          <p className="text-[#CBD5E1]">Pembelian</p>
          <p className="font-mono text-base font-bold tabular-nums text-[#34D399]">
            {formatNum(totals.Pembelian)}
          </p>
        </div>
      </div>

      {/* Interactive Channel Legend + 3-Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {ACTIVITY_SERIES.map((s) => {
            const isOff = hidden.has(s.key);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleSeries(s.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                  isOff
                    ? 'border-white/10 bg-transparent text-[#94A3B8] opacity-55'
                    : 'border-white/15 bg-white/[0.06] text-white hover:border-white/30'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{ backgroundColor: isOff ? '#64748B' : s.end }}
                />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/15 bg-[#090C11]/75 p-0.5">
          {[
            { id: 'stacked', label: 'Tumpuk' },
            { id: 'grouped', label: 'Sejajar' },
            { id: 'area', label: 'Area' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id as 'stacked' | 'grouped' | 'area')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === tab.id
                  ? 'bg-[#E59A3C] text-[#090C11] font-bold'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Chart Canvas */}
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'area' ? (
            <AreaChart data={chartData} margin={{ top: 20, right: 16, left: 0, bottom: 4 }}>
              <defs>
                {ACTIVITY_SERIES.map((s, idx) => (
                  <linearGradient
                    key={s.key}
                    id={`area-${uid}-${idx}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor={s.end} stopOpacity={0.55} />
                    <stop offset="95%" stopColor={s.start} stopOpacity={0.04} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
              <XAxis
                dataKey="pic"
                tick={{ fontSize: 12.5, fill: '#F8FAFC', fontWeight: 600 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.15)' }}
                tickLine={false}
                dy={6}
              />
              <YAxis tick={{ fontSize: 11.5, fill: '#CBD5E1' }} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={<GlassChartTooltip />} />
              {ACTIVITY_SERIES.map((s, idx) =>
                hidden.has(s.key) ? null : (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    stroke={s.end}
                    strokeWidth={2.5}
                    fill={`url(#area-${uid}-${idx})`}
                    activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                )
              )}
            </AreaChart>
          ) : (
            <BarChart
              data={chartData}
              margin={{ top: 24, right: 14, left: 0, bottom: 4 }}
              barCategoryGap={mode === 'stacked' ? '30%' : '20%'}
            >
              <defs>
                {ACTIVITY_SERIES.map((s, idx) => (
                  <linearGradient
                    key={s.key}
                    id={`act-${uid}-${idx}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor={s.end} stopOpacity={1} />
                    <stop offset="100%" stopColor={s.start} stopOpacity={0.85} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
              <XAxis
                dataKey="pic"
                tick={{ fontSize: 12.5, fill: '#F8FAFC', fontWeight: 600 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.15)' }}
                tickLine={false}
                dy={6}
              />
              <YAxis
                tick={{ fontSize: 11.5, fill: '#CBD5E1' }}
                axisLine={false}
                tickLine={false}
                width={40}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                content={<GlassChartTooltip />}
              />
              {activeSeries.map((s, idx) => {
                const origIdx = ACTIVITY_SERIES.findIndex((x) => x.key === s.key);
                const isTop = mode === 'grouped' || idx === activeSeries.length - 1;
                return (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    stackId={mode === 'stacked' ? 'total' : undefined}
                    fill={`url(#act-${uid}-${origIdx})`}
                    radius={isTop ? [7, 7, 0, 0] : [0, 0, 0, 0]}
                    maxBarSize={mode === 'stacked' ? 58 : 22}
                  >
                    {mode === 'stacked' && idx === activeSeries.length - 1 && (
                      <LabelList
                        dataKey="visibleTotal"
                        position="top"
                        offset={8}
                        formatter={(val: unknown) => formatNum(Number(val))}
                        style={{
                          fill: '#FFFFFF',
                          fontSize: 12.5,
                          fontWeight: 700,
                          fontFamily: 'JetBrains Mono, monospace',
                        }}
                      />
                    )}
                  </Bar>
                );
              })}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/**
 * Executive ComposedChart for Team PIC View:
 * Gradient vertical bars (PR Out, Belum Plan, HO Aktif) + smooth % Cakupan Plan line.
 */
export interface PicComparisonRow {
  pic: string;
  'PR Outstanding': number;
  'Belum Plan': number;
  'HO Aktif': number;
  'Cakupan Plan %': number;
}

const PIC_COMP_SERIES = [
  { key: 'PR Outstanding', start: '#D97706', end: '#FBBF24' },
  { key: 'Belum Plan', start: '#DC2626', end: '#F87171' },
  { key: 'HO Aktif', start: '#2563EB', end: '#60A5FA' },
] as const;

export function PicComparisonBarChart({ data }: { data: PicComparisonRow[] }) {
  const uid = useId().replace(/:/g, '');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#E2E8F0]">
          {PIC_COMP_SERIES.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: s.end }} />
              <span>{s.key}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-[#34D399]" />
            <span className="text-[#6EE7B7] font-medium">Cakupan Plan (%)</span>
          </span>
        </div>
        <span className="text-[11px] font-mono text-[#CBD5E1]">Sumbu kanan: % Perencanaan</span>
      </div>

      <div className="h-[310px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 24, right: 12, left: 0, bottom: 4 }} barCategoryGap="24%">
            <defs>
              {PIC_COMP_SERIES.map((s, idx) => (
                <linearGradient
                  key={s.key}
                  id={`piccomp-${uid}-${idx}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={s.end} stopOpacity={1} />
                  <stop offset="100%" stopColor={s.start} stopOpacity={0.85} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
            <XAxis
              dataKey="pic"
              tick={{ fontSize: 12.5, fill: '#F8FAFC', fontWeight: 600 }}
              axisLine={{ stroke: 'rgba(255,255,255,0.15)' }}
              tickLine={false}
              dy={6}
            />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 11.5, fill: '#CBD5E1' }}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fontSize: 11, fill: '#6EE7B7' }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip cursor={{ fill: 'rgba(255,255,255,0.06)' }} content={<GlassChartTooltip />} />
            {PIC_COMP_SERIES.map((s, idx) => (
              <Bar
                key={s.key}
                yAxisId="left"
                dataKey={s.key}
                fill={`url(#piccomp-${uid}-${idx})`}
                radius={[6, 6, 0, 0]}
                maxBarSize={30}
              >
                <LabelList
                  dataKey={s.key}
                  position="top"
                  offset={5}
                  formatter={(val: unknown) => {
                    const n = Number(val);
                    return n > 0 ? formatNum(n) : '';
                  }}
                  style={{
                    fill: '#E2E8F0',
                    fontSize: 10.5,
                    fontWeight: 700,
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
              </Bar>
            ))}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="Cakupan Plan %"
              stroke="#34D399"
              strokeWidth={2.5}
              dot={{ r: 4.5, fill: '#090D15', stroke: '#34D399', strokeWidth: 2.5 }}
              activeDot={{ r: 6, fill: '#34D399', stroke: '#FFFFFF', strokeWidth: 2 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/**
 * Horizontal stacked bar chart for Top Units with track backing,
 * gradient fills, crisp vehicle name typography, and top-unit callout.
 */
export interface UnitChartRow {
  name: string;
  'PR Outstanding': number;
  'HO Outstanding': number;
}

export function TopUnitsStackedChart({ data }: { data: UnitChartRow[] }) {
  const uid = useId().replace(/:/g, '');
  const enriched = data.map((u) => ({
    ...u,
    total: u['PR Outstanding'] + u['HO Outstanding'],
  }));
  const chartHeight = Math.max(260, data.length * 40);
  const grandTotal = enriched.reduce((s, x) => s + x.total, 0);
  const topUnit = enriched[0];

  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-[#CBD5E1]">
        Tidak ada data unit untuk ditampilkan pada filter ini.
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#E2E8F0]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[#FBBF24]" />
            <span>PR Outstanding</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[#60A5FA]" />
            <span>HO Outstanding</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#CBD5E1]">
          {topUnit && (
            <span>
              Tertinggi: <span className="font-semibold text-white">{topUnit.name}</span>
            </span>
          )}
          <span className="font-mono font-bold tabular-nums text-[#FBBF24]">
            Total {formatNum(grandTotal)}
          </span>
        </div>
      </div>

      <div style={{ height: chartHeight }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={enriched}
            layout="vertical"
            margin={{ top: 4, right: 56, left: 4, bottom: 4 }}
            barCategoryGap="24%"
          >
            <defs>
              <linearGradient id={`unit-pr-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#D97706" stopOpacity={0.85} />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity={1} />
              </linearGradient>
              <linearGradient id={`unit-ho-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2563EB" stopOpacity={0.85} />
                <stop offset="100%" stopColor="#60A5FA" stopOpacity={1} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(255,255,255,0.08)" />
            <XAxis type="number" tick={{ fontSize: 11.5, fill: '#CBD5E1' }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={195}
              tick={{ fontSize: 12, fill: '#F1F5F9', fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.06)' }}
              content={<GlassChartTooltip totalForPct={grandTotal} />}
            />
            <Bar
              dataKey="PR Outstanding"
              stackId="unit"
              fill={`url(#unit-pr-${uid})`}
              barSize={22}
              background={{ fill: 'rgba(255,255,255,0.05)', radius: 6 }}
            />
            <Bar
              dataKey="HO Outstanding"
              stackId="unit"
              fill={`url(#unit-ho-${uid})`}
              barSize={22}
              radius={[0, 7, 7, 0]}
            >
              <LabelList
                dataKey="total"
                position="right"
                offset={10}
                formatter={(val: unknown) => formatNum(Number(val))}
                style={{
                  fill: '#FFFFFF',
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/**
 * Executive rising/falling trend chart showing real progression over time
 * (grouped from active sheet row dates or saved daily Firestore snapshots).
 */
export interface TrendSeriesPoint {
  label: string;
  primary: number;
  secondary: number;
  tertiary: number;
}

export function ProgressTrendChart({
  snapshotPoints,
  rowTimelinePoints,
}: {
  snapshotPoints: TrendSeriesPoint[];
  rowTimelinePoints: TrendSeriesPoint[];
}) {
  const uid = useId().replace(/:/g, '');
  const hasMultipleSnapshots = snapshotPoints.length >= 2;
  const hasMultipleDates = rowTimelinePoints.length >= 2;
  const [source, setSource] = useState<'timeline' | 'snapshot'>(
    hasMultipleDates ? 'timeline' : hasMultipleSnapshots ? 'snapshot' : 'timeline'
  );

  const activeSource =
    source === 'snapshot' && snapshotPoints.length >= 1
      ? 'snapshot'
      : hasMultipleDates
        ? 'timeline'
        : 'snapshot';

  const seriesMeta =
    activeSource === 'snapshot'
      ? {
          title: 'Perkembangan Snapshot Harian (Cloud)',
          primaryLabel: 'PR Outstanding',
          secondaryLabel: 'Belum Plan',
          tertiaryLabel: 'HO Outstanding',
          points: snapshotPoints,
        }
      : {
          title: 'Grafik Naik–Turun Aktivitas PR & HO (Berdasarkan Tanggal Masuk)',
          primaryLabel: 'PR / HO Masuk',
          secondaryLabel: 'Sudah Plan / Hunting',
          tertiaryLabel: 'Ditemukan / Selesai',
          points: rowTimelinePoints,
        };

  const chartData = seriesMeta.points.map((p) => ({
    label: p.label,
    [seriesMeta.primaryLabel]: p.primary,
    [seriesMeta.secondaryLabel]: p.secondary,
    [seriesMeta.tertiaryLabel]: p.tertiary,
  }));

  const delta = useMemo(() => {
    const pts = seriesMeta.points;
    if (pts.length < 2) return null;
    const prev = pts[pts.length - 2].primary;
    const curr = pts[pts.length - 1].primary;
    const diff = curr - prev;
    const pct = prev > 0 ? ((diff / prev) * 100).toFixed(1) : null;
    return { diff, pct, prevLabel: pts[pts.length - 2].label, currLabel: pts[pts.length - 1].label };
  }, [seriesMeta.points]);

  return (
    <div className="border-t border-white/14 bg-[#090C11]/55 px-4 py-4 sm:px-5 space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-[11px] font-bold tracking-[0.1em] text-[#FDE68A]">
              TREN PERKEMBANGAN NAIK–TURUN
            </span>
            {delta && (
              <span
                className={`font-mono text-[11px] font-bold tabular-nums ${
                  delta.diff > 0
                    ? 'text-[#FCA5A5]'
                    : delta.diff < 0
                      ? 'text-[#34D399]'
                      : 'text-[#CBD5E1]'
                }`}
              >
                {delta.diff > 0 ? `▲ +${formatNum(delta.diff)}` : delta.diff < 0 ? `▼ ${formatNum(delta.diff)}` : '— 0'}
                {delta.pct ? ` (${delta.diff > 0 ? '+' : ''}${delta.pct}%)` : ''}{' '}
                <span className="font-sans font-normal text-[#CBD5E1]">
                  vs {delta.prevLabel}
                </span>
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#CBD5E1]">{seriesMeta.title}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#E2E8F0]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FBBF24]" />
              {seriesMeta.primaryLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#60A5FA]" />
              {seriesMeta.secondaryLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#34D399]" />
              {seriesMeta.tertiaryLabel}
            </span>
          </div>

          {hasMultipleSnapshots && hasMultipleDates && (
            <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/15 bg-[#090C11]/80 p-0.5">
              <button
                type="button"
                onClick={() => setSource('timeline')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeSource === 'timeline'
                    ? 'bg-[#E59A3C] text-[#090C11] font-bold'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                Per Tanggal
              </button>
              <button
                type="button"
                onClick={() => setSource('snapshot')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeSource === 'snapshot'
                    ? 'bg-[#E59A3C] text-[#090C11] font-bold'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                Snapshot
              </button>
            </div>
          )}
        </div>
      </div>

      {chartData.length >= 2 ? (
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 14, left: -6, bottom: 2 }}>
              <defs>
                <linearGradient id={`trend-pri-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FBBF24" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#D97706" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id={`trend-sec-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#60A5FA" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id={`trend-ter-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34D399" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.09)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#E2E8F0', fontWeight: 500 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#CBD5E1' }}
                axisLine={false}
                tickLine={false}
                width={38}
                allowDecimals={false}
              />
              <Tooltip content={<GlassChartTooltip />} />
              <Area
                type="monotone"
                dataKey={seriesMeta.primaryLabel}
                stroke="#FBBF24"
                strokeWidth={2.5}
                fill={`url(#trend-pri-${uid})`}
                dot={{ r: 3, fill: '#090C11', stroke: '#FBBF24', strokeWidth: 2 }}
                activeDot={{ r: 5.5, fill: '#FBBF24', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Area
                type="monotone"
                dataKey={seriesMeta.secondaryLabel}
                stroke="#60A5FA"
                strokeWidth={2.2}
                fill={`url(#trend-sec-${uid})`}
                dot={{ r: 2.5, fill: '#090C11', stroke: '#60A5FA', strokeWidth: 1.8 }}
                activeDot={{ r: 5, fill: '#60A5FA', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Area
                type="monotone"
                dataKey={seriesMeta.tertiaryLabel}
                stroke="#34D399"
                strokeWidth={2.2}
                fill={`url(#trend-ter-${uid})`}
                dot={{ r: 2.5, fill: '#090C11', stroke: '#34D399', strokeWidth: 1.8 }}
                activeDot={{ r: 5, fill: '#34D399', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 text-center text-xs text-[#CBD5E1]">
          Tambahkan tanggal masuk pada baris atau simpan minimal 2 snapshot harian untuk menampilkan kurva tren naik–turun perkembangan.
        </div>
      )}
    </div>
  );
}

