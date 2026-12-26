import { useMemo, useState } from 'react';
import {
  ActivityChannelChart,
  ChartDatum,
  CompletionArcGauge,
  PicWorkloadBarChart,
  StatusDonutChart,
} from './DashboardCharts';
import { AlertCircle, Pencil, Plus, AlertTriangle, ArrowRight } from 'lucide-react';
import { HuntingItem, PurchasingSnapshot } from '../types/purchasing';
import { formatNum, formatPct, normalizeUnitKey } from '../data/initialData';
import { formatShortIdDate } from '../data/screenshotItems';
import type { EditorModalState } from './EditorModal';
import type { DetailFilterMode } from './HuntingDetailsView';
import workshopHeroImage from '../assets/images/login_car_restoration_1798211939858.jpg';
import { RESTORATION_BG_VIDEO } from '../lib/media';

interface OverviewViewProps {
  snapshot: PurchasingSnapshot;
  items: HuntingItem[];
  onSelectPic: (picName: string) => void;
  onOpenModal: (modal: EditorModalState) => void;
  onOpenDetails: (filter?: DetailFilterMode, pic?: string) => void;
}

const PIC_BAR_PALETTE = [
  { color: '#FBBF24', gradEnd: '#D97706' },
  { color: '#60A5FA', gradEnd: '#2563EB' },
  { color: '#34D399', gradEnd: '#059669' },
  { color: '#A78BFA', gradEnd: '#7C3AED' },
  { color: '#F87171', gradEnd: '#DC2626' },
];

export function OverviewView({
  snapshot,
  items,
  onSelectPic,
  onOpenModal,
  onOpenDetails,
}: OverviewViewProps) {
  const {
    prSummary,
    hoSummary,
    picPr,
    picHo,
    reminders,
    huntingStages,
    huntingActivity,
    topUnitsPr,
    topUnitsHo,
  } = snapshot;

  const [mergeDuplicates, setMergeDuplicates] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const prDonePct = formatPct(prSummary.done, prSummary.totalPr, 2);
  const hoDonePct = formatPct(hoSummary.done, hoSummary.totalHunting, 1);

  const prStatusData: ChartDatum[] = [
    { name: 'Done', value: prSummary.done, color: '#34D399', gradEnd: '#059669' },
    { name: 'Outstanding', value: prSummary.outstanding, color: '#FBBF24', gradEnd: '#D97706' },
    { name: 'Cancel', value: prSummary.cancel, color: '#94A3B8', gradEnd: '#475569' },
  ];

  const prPicChartData: ChartDatum[] = picPr.map((p, idx) => {
    const pal =
      p.pic === 'BELUM PIC'
        ? { color: '#F87171', gradEnd: '#DC2626' }
        : PIC_BAR_PALETTE[idx % PIC_BAR_PALETTE.length];
    return {
      name: p.pic,
      value: p.outstanding,
      color: pal.color,
      gradEnd: pal.gradEnd,
    };
  });

  const hoStatusData: ChartDatum[] = [
    { name: 'Done', value: hoSummary.done, color: '#34D399', gradEnd: '#059669' },
    { name: 'On Progress', value: hoSummary.onProgress, color: '#60A5FA', gradEnd: '#2563EB' },
    { name: 'Belum Status', value: hoSummary.belumStatus, color: '#FBBF24', gradEnd: '#D97706' },
    { name: 'Terlambat', value: hoSummary.targetTerlambat, color: '#F87171', gradEnd: '#DC2626' },
  ];

  const activityChartData = huntingActivity.map((a) => ({
    pic: a.pic,
    'Lokal H1–H3': a.lokalH1H3,
    'Online H1–H3': a.onlineH1H3,
    'LN H1–H6': a.lnH1H6,
    Pembelian: a.pembelian,
  }));

  const duplicateNames = useMemo(() => {
    const map = new Map<string, string[]>();
    topUnitsPr.forEach((u) => {
      const key = normalizeUnitKey(u.unit);
      const list = map.get(key) ?? [];
      if (!list.includes(u.unit)) list.push(u.unit);
      map.set(key, list);
    });
    return Array.from(map.values()).filter((list) => list.length > 1);
  }, [topUnitsPr]);

  const displayedPrUnits = useMemo(() => {
    if (!mergeDuplicates) {
      return topUnitsPr.map((u, idx) => ({ ...u, originalIdx: idx, mergedNote: '' }));
    }
    const map = new Map<string, { unit: string; count: number; originalIdx: number; mergedFrom: string[] }>();
    topUnitsPr.forEach((u, idx) => {
      const key = normalizeUnitKey(u.unit);
      const existing = map.get(key);
      if (existing) {
        existing.count += u.count;
        if (!existing.mergedFrom.includes(u.unit)) existing.mergedFrom.push(u.unit);
      } else {
        map.set(key, { unit: key, count: u.count, originalIdx: idx, mergedFrom: [u.unit] });
      }
    });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .map((item) => ({
        unit: item.unit,
        count: item.count,
        originalIdx: item.originalIdx,
        mergedNote: item.mergedFrom.length > 1 ? item.mergedFrom.join(' + ') : '',
      }));
  }, [topUnitsPr, mergeDuplicates]);

  const maxStageCount = Math.max(1, ...huntingStages.map((s) => s.count));
  const maxUnitPr = Math.max(1, ...displayedPrUnits.map((u) => u.count));
  const maxUnitHo = Math.max(1, ...topUnitsHo.map((u) => u.count));
  const prHuntedFromRecap = huntingStages
    .filter((s) => s.id !== 'belum-mulai')
    .reduce((sum, s) => sum + s.count, 0);
  const totalActivityInputs = huntingActivity.reduce(
    (s, a) => s + a.lokalH1H3 + a.onlineH1H3 + a.lnH1H6 + a.pembelian,
    0
  );
  const huntedDetailItems = items.filter((i) => i.isHunted);

  return (
    <div className="space-y-6">
      {/* Executive Restoration Hero Header & Monthly Bar */}
      <section className="relative overflow-hidden rounded-2xl border border-white/16 bg-[#0B0F17] p-6 sm:p-8 min-h-[168px] flex items-end shadow-2xl">
        {!heroImgFailed ? (
          <>
            <video
              src={RESTORATION_BG_VIDEO}
              poster={workshopHeroImage}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              onError={() => setHeroImgFailed(true)}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-90"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090C11]/82 via-[#090C11]/46 to-[#090C11]/20" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090C11]/82 via-transparent to-[#090C11]/25" />
          </>
        ) : (
          <>
            <img
              src={workshopHeroImage}
              alt="Mobil klasik sedang dalam proses restorasi di bengkel Stanley Marthin"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-90"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090C11]/80 via-[#090C11]/42 to-transparent" />
          </>
        )}

        <div className="relative z-10 flex w-full flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#FDE68A] drop-shadow">
              Stanley Marthin · Daily Monitoring System · {snapshot.reportDate}
            </p>
            <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold leading-tight tracking-tight text-white [text-wrap:balance] drop-shadow-lg">
              Control Room PR Outstanding & Hunting Order
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/20 bg-[#090C11]/72 backdrop-blur-md px-4 py-3 text-[13px] shrink-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[#F1F5F9]">
              <span className="font-sans font-bold text-white">PR {prSummary.decemberLabel}</span>
              <span className="text-white/35" aria-hidden="true">|</span>
              <span>Total {formatNum(prSummary.decemberTotal)}</span>
              <span className="text-[#34D399] font-semibold">Done {formatNum(prSummary.decemberDone)}</span>
              <span className="text-[#FDE68A] font-semibold">Out {formatNum(prSummary.decemberOutstanding)}</span>
              <span className="text-[#CBD5E1]">Cancel {formatNum(prSummary.decemberCancel)}</span>
            </div>
            <button
              onClick={() => onOpenModal({ kind: 'prMonthly' })}
              className="inline-flex items-center gap-1 rounded-md border border-[#E59A3C]/55 bg-[#0F141D]/90 px-3 py-1 text-xs font-semibold text-[#FDE68A] transition-colors hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
          </div>
        </div>
      </section>

      {/* Priority Attention Banner */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E59A3C]/40 bg-[#0B0F17]/74 backdrop-blur-md px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-sm sm:text-[15px] text-[#F1F5F9]">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F5B763]" />
          <p className="leading-snug">
            <span className="font-semibold text-white">Prioritas utama:</span>{' '}
            <span className="font-mono tabular-nums text-[#FCA5A5] font-bold">{formatNum(prSummary.belumPic)}</span> PR belum PIC ·{' '}
            <span className="font-mono tabular-nums text-[#FDE68A] font-bold">{formatNum(prSummary.etaTerlambat)}</span> ETA terlambat ·{' '}
            <span className="font-mono tabular-nums text-[#F5B763] font-bold">{formatNum(prSummary.belumAdaPlan)}</span> PR belum ada plan ·{' '}
            <span className="font-mono tabular-nums text-[#FCA5A5] font-bold">{formatNum(hoSummary.targetTerlambat)}</span> HO melewati target.
          </p>
        </div>
        <span className="text-xs font-mono text-[#E2E8F0] break-all sm:text-right">
          Sumber: {snapshot.sourceFileName}
        </span>
      </div>

      {/* Split KPI Panels: PR Outstanding (7) + Hunting Order (5) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="rounded-xl glass-panel p-5 xl:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-white/12 pb-3.5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Dashboard PR Outstanding Purchasing</h2>
              <p className="text-xs text-[#E2E8F0]">Akumulasi master purchase request</p>
            </div>
            <button
              onClick={() => onOpenModal({ kind: 'prKpi' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#E59A3C] hover:text-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
              Edit KPI
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3 2xl:grid-cols-5">
            <KpiStat label="Total PR" value={formatNum(prSummary.totalPr)} note="Master" />
            <KpiStat label="Done" value={formatNum(prSummary.done)} note={prDonePct} tone="green" />
            <KpiStat
              label="Outstanding"
              value={formatNum(prSummary.outstanding)}
              note={formatPct(prSummary.outstanding, prSummary.totalPr)}
              tone="amber"
            />
            <KpiStat
              label="Belum PIC"
              value={formatNum(prSummary.belumPic)}
              note={prSummary.belumPic > 0 ? 'Perlu assign' : 'Lengkap'}
              tone={prSummary.belumPic > 0 ? 'red' : 'neutral'}
            />
            <KpiStat
              label="ETA Terlambat"
              value={formatNum(prSummary.etaTerlambat)}
              note={prSummary.etaTerlambat > 0 ? 'Cek ETA' : 'Tepat waktu'}
              tone={prSummary.etaTerlambat > 0 ? 'red' : 'neutral'}
            />
          </div>

          <div className="mt-5">
            <CompletionArcGauge
              pct={(prSummary.done / Math.max(1, prSummary.totalPr)) * 100}
              label="Progres Penyelesaian PR"
              sublabel={`${formatNum(prSummary.done)} dari ${formatNum(prSummary.totalPr)} PR`}
              accentStart="#059669"
              accentEnd="#34D399"
              segments={[
                { label: 'Done', value: prSummary.done, color: '#34D399' },
                { label: 'Outstanding', value: prSummary.outstanding, color: '#FBBF24' },
                { label: 'Cancel', value: prSummary.cancel, color: '#64748B' },
              ]}
            />
          </div>
        </section>

        <section className="rounded-xl glass-panel p-5 xl:col-span-5">
          <div className="flex items-center justify-between gap-4 border-b border-white/12 pb-3.5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Dashboard HO Outstanding Purchasing</h2>
              <p className="text-xs text-[#E2E8F0]">Rekap all unit Hunting Order</p>
            </div>
            <button
              onClick={() => onOpenModal({ kind: 'hoKpi' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#E59A3C] hover:text-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
              Edit KPI
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
            <KpiStat label="Total Hunting" value={formatNum(hoSummary.totalHunting)} note="All unit" />
            <KpiStat label="Done" value={formatNum(hoSummary.done)} note={hoDonePct} tone="green" />
            <KpiStat
              label="Outstanding"
              value={formatNum(hoSummary.outstanding)}
              note={`${formatNum(hoSummary.belumStatus)} belum status`}
              tone="amber"
            />
            <KpiStat label="On Progress" value={formatNum(hoSummary.onProgress)} note="Aktif jalan" tone="blue" />
            <KpiStat label="Belum Status" value={formatNum(hoSummary.belumStatus)} note="OP / Done" tone="amber" />
            <KpiStat
              label="Target Terlambat"
              value={formatNum(hoSummary.targetTerlambat)}
              note={hoSummary.targetTerlambat > 0 ? 'Eskalasi' : 'Aman'}
              tone={hoSummary.targetTerlambat > 0 ? 'red' : 'neutral'}
            />
          </div>

          <div className="mt-5">
            <CompletionArcGauge
              pct={(hoSummary.done / Math.max(1, hoSummary.totalHunting)) * 100}
              label="Progres Penyelesaian HO"
              sublabel={`${formatNum(hoSummary.done)} dari ${formatNum(hoSummary.totalHunting)} HO`}
              accentStart="#2563EB"
              accentEnd="#34D399"
              segments={[
                { label: 'Done', value: hoSummary.done, color: '#34D399' },
                { label: 'On Progress', value: hoSummary.onProgress, color: '#60A5FA' },
                { label: 'Terlambat', value: hoSummary.targetTerlambat, color: '#F87171' },
              ]}
            />
          </div>
        </section>
      </div>

      {/* PIC & Koordinator Cards Strip */}
      <section className="rounded-xl glass-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/12 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-white">Beban Kerja per PIC & Koordinator</h2>
            <p className="text-xs text-[#E2E8F0]">
              Klik kartu untuk profil detail atau tekan ikon pensil untuk mengubah angka PR & HO PIC
            </p>
          </div>
          <button
            onClick={() => onOpenModal({ kind: 'pic', picName: null })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E59A3C] px-3.5 py-1.5 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah PIC
          </button>
        </div>

        <div className="grid grid-cols-1 divide-y divide-white/10 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 sm:divide-y-0 sm:divide-x">
          {picPr.map((p) => {
            const ho = picHo.find((h) => h.pic === p.pic);
            const share = formatPct(p.outstanding, prSummary.outstanding);
            return (
              <div
                key={p.pic}
                className="group relative flex flex-col justify-between p-4 sm:p-5 transition-colors hover:bg-white/6 border-b border-white/12 xl:border-b-0"
              >
                <button
                  onClick={() => onSelectPic(p.pic)}
                  className="text-left focus-visible:outline-none cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 pr-7">
                    <span className="text-[15px] font-semibold tracking-tight text-white group-hover:text-[#E59A3C] transition-colors break-words">
                      {p.pic}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#E2E8F0] leading-snug">
                    {p.koordinator ? `KD: ${p.koordinator}` : 'Belum ditugaskan'}
                    {p.unitPenugasan ? ` · ${p.unitPenugasan} unit` : ''}
                  </p>

                  <div className="mt-4 flex items-baseline gap-2">
                    <span
                      className={`text-3xl font-semibold font-mono tabular-nums tracking-tight ${
                        p.pic === 'BELUM PIC' ? 'text-[#F87171]' : 'text-[#F4F5F7]'
                      }`}
                    >
                      {formatNum(p.outstanding)}
                    </span>
                    <span className="text-xs font-mono text-[#CBD5E1]">{share}</span>
                  </div>
                  <p className="mt-1.5 text-xs font-mono tabular-nums text-[#E2E8F0]">
                    PR Out · HO aktif {formatNum(ho?.outstanding ?? 0)}/{formatNum(ho?.total ?? 0)}
                  </p>
                </button>

                <button
                  onClick={() => onOpenModal({ kind: 'pic', picName: p.pic })}
                  aria-label={`Edit ${p.pic}`}
                  className="absolute right-4 top-4 inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[#CBD5E1] hover:border-[#283142] hover:bg-[#0A0D12] hover:text-[#E59A3C] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
          {picPr.length === 0 && (
            <div className="p-6 text-sm text-[#E2E8F0] col-span-full">
              Belum ada data PIC. Klik Tambah PIC untuk memulai.
            </div>
          )}
        </div>
      </section>

      {/* Three Executive Analytical Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <section className="flex flex-col rounded-xl glass-panel p-5 lg:col-span-4">
          <div className="mb-3">
            <h2 className="text-[15px] font-semibold tracking-tight text-white">Status PR Keseluruhan</h2>
            <p className="text-xs text-[#E2E8F0] font-mono tabular-nums">
              Total {formatNum(prSummary.totalPr)} PR tercatat
            </p>
          </div>
          <StatusDonutChart
            data={prStatusData}
            centerValue={prDonePct}
            centerLabel="Selesai (Done)"
            unitLabel="PR"
            footerNote={
              prSummary.totalPr !== prSummary.done + prSummary.outstanding + prSummary.cancel
                ? `Selisih pencatatan: ${formatNum(Math.abs(prSummary.totalPr - (prSummary.done + prSummary.outstanding + prSummary.cancel)))} PR`
                : undefined
            }
          />
        </section>

        <section className="flex flex-col rounded-xl glass-panel p-5 lg:col-span-4">
          <div className="mb-3">
            <h2 className="text-[15px] font-semibold tracking-tight text-white">Proporsi Beban PR per PIC</h2>
            <p className="text-xs text-[#E2E8F0] font-mono tabular-nums">
              Total {formatNum(prSummary.outstanding)} PR outstanding
            </p>
          </div>
          <PicWorkloadBarChart
            data={prPicChartData}
            unitLabel="PR Out"
            onBarClick={onSelectPic}
          />
        </section>

        <section className="flex flex-col rounded-xl glass-panel p-5 lg:col-span-4">
          <div className="mb-3">
            <h2 className="text-[15px] font-semibold tracking-tight text-white">Detail Status Hunting Order</h2>
            <p className="text-xs text-[#E2E8F0] font-mono tabular-nums">
              Total {formatNum(hoSummary.totalHunting)} Hunting Order
            </p>
          </div>
          <StatusDonutChart
            data={hoStatusData}
            centerValue={hoDonePct}
            centerLabel="HO Done"
            unitLabel="HO"
          />
        </section>
      </div>

      {/* Operational Tables Side-by-Side: PR Workload & HO per PIC */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="rounded-xl glass-panel overflow-hidden xl:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-white/12 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Detail Operasional · Beban Kerja & Tahap Hunting PR</h2>
              <p className="text-xs text-[#E2E8F0]">Semua angka distribusi PR per PIC</p>
            </div>
            <button
              onClick={() => onOpenModal({ kind: 'pic', picName: null })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-sm">
              <thead className="border-b border-[#222938] bg-[#090C11]/60 text-[13px] font-semibold text-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3 text-left">PIC</th>
                  <th className="px-3 py-3 text-right">Out</th>
                  <th className="px-3 py-3 text-right">Belum Plan</th>
                  <th className="px-3 py-3 text-right">Lokal/Onl</th>
                  <th className="px-3 py-3 text-right">LN</th>
                  <th className="px-3 py-3 text-right">Temu</th>
                  <th className="px-3 py-3 text-right">Beli/Datang</th>
                  <th className="px-4 py-3 text-right w-14">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {picPr.map((p) => (
                  <tr key={p.pic} className="hover:bg-white/6">
                    <td className={`px-4 py-2.5 font-semibold ${p.pic === 'BELUM PIC' ? 'text-[#F87171]' : 'text-[#F4F5F7]'}`}>
                      {p.pic}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#F4F5F7]">{formatNum(p.outstanding)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${p.belumPlan > 0 ? 'text-[#F59E0B]' : 'text-[#CBD5E1]'}`}>{formatNum(p.belumPlan)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#CBD5E1]">{formatNum(p.lokalOnline)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#CBD5E1]">{formatNum(p.ln)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#22C55E]">{formatNum(p.ditemukan)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#CBD5E1]">
                      {formatNum(p.dibeli)} / {formatNum(p.datang)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => onOpenModal({ kind: 'pic', picName: p.pic })}
                        aria-label={`Edit PR ${p.pic}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#E2E8F0] hover:bg-[#0A0D12] hover:text-[#E59A3C] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-[#222938] bg-[#0D1118] text-xs font-semibold text-[#F4F5F7]">
                <tr>
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatNum(picPr.reduce((s, p) => s + p.outstanding, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#F59E0B]">{formatNum(picPr.reduce((s, p) => s + p.belumPlan, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatNum(picPr.reduce((s, p) => s + p.lokalOnline, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatNum(picPr.reduce((s, p) => s + p.ln, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#22C55E]">{formatNum(picPr.reduce((s, p) => s + p.ditemukan, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatNum(picPr.reduce((s, p) => s + p.dibeli, 0))} / {formatNum(picPr.reduce((s, p) => s + p.datang, 0))}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="rounded-xl glass-panel overflow-hidden xl:col-span-5">
          <div className="flex items-center justify-between gap-3 border-b border-white/12 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Detail Operasional · Hunting Order per PIC</h2>
              <p className="text-xs text-[#E2E8F0]">Status penyelesaian HO setiap PIC</p>
            </div>
            <button
              onClick={() => onOpenModal({ kind: 'pic', picName: null })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-sm">
              <thead className="border-b border-[#222938] bg-[#090C11]/60 text-[13px] font-semibold text-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3 text-left">PIC</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3 text-right">Done</th>
                  <th className="px-3 py-3 text-right">Out</th>
                  <th className="px-3 py-3 text-right">Prog</th>
                  <th className="px-3 py-3 text-right">Telat</th>
                  <th className="px-4 py-3 text-right w-14">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {picHo.map((p) => (
                  <tr key={p.pic} className="hover:bg-white/6">
                    <td className="px-4 py-2.5 font-semibold text-[#F4F5F7]">{p.pic}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#CBD5E1]">{formatNum(p.total)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#22C55E]">{formatNum(p.done)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#F59E0B]">{formatNum(p.outstanding)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#60A5FA]">{formatNum(p.onProgress)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono tabular-nums font-semibold ${p.terlambat > 0 ? 'text-[#F87171]' : 'text-[#CBD5E1]'}`}>
                      {formatNum(p.terlambat)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => onOpenModal({ kind: 'pic', picName: p.pic })}
                        aria-label={`Edit HO ${p.pic}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#E2E8F0] hover:bg-[#0A0D12] hover:text-[#E59A3C] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-[#222938] bg-[#0D1118] text-xs font-semibold text-[#F4F5F7]">
                <tr>
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatNum(picHo.reduce((s, p) => s + p.total, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#22C55E]">{formatNum(picHo.reduce((s, p) => s + p.done, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#F59E0B]">{formatNum(picHo.reduce((s, p) => s + p.outstanding, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#60A5FA]">{formatNum(picHo.reduce((s, p) => s + p.onProgress, 0))}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#F87171]">{formatNum(picHo.reduce((s, p) => s + p.terlambat, 0))}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* Reminders (All 8) & Hunting Stages (All 10) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-xl glass-panel p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-3 border-b border-white/12 pb-3.5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Reminder & Kelengkapan Data</h2>
              <p className="text-xs text-[#E2E8F0]">{reminders.length} indikator pengingat lengkap</p>
            </div>
            <button
              onClick={() => onOpenModal({ kind: 'reminder', index: null })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>
          <ul className="divide-y divide-white/10 mt-1">
            {reminders.map((r, idx) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 group">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#E5E7EB] leading-snug break-words">{r.label}</p>
                  <p className="text-xs text-[#CBD5E1] leading-snug break-words">{r.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono tabular-nums text-base font-semibold ${
                      r.count === 0
                        ? 'text-[#4B5563]'
                        : r.priority === 'high'
                          ? 'text-[#F87171]'
                          : 'text-[#F59E0B]'
                    }`}
                  >
                    {formatNum(r.count)}
                  </span>
                  <button
                    onClick={() => onOpenModal({ kind: 'reminder', index: idx })}
                    aria-label={`Edit ${r.label}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CBD5E1] hover:bg-[#0A0D12] hover:text-[#E59A3C] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl glass-panel p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-white/12 pb-3.5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Kontrol Tahap Hunting</h2>
              <p className="text-xs text-[#E2E8F0]">{huntingStages.length} tahap pipeline pencarian suku cadang</p>
            </div>
            <button
              onClick={() => onOpenModal({ kind: 'stage', index: null })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {(() => {
              const totalStages = Math.max(1, huntingStages.reduce((sum, x) => sum + x.count, 0));
              return huntingStages.map((s, idx) => {
                const palette =
                  s.id === 'belum-mulai'
                    ? { start: '#DC2626', end: '#F87171' }
                    : s.id === 'delegasi-lapangan'
                      ? { start: '#2563EB', end: '#60A5FA' }
                      : s.id === 'ditemukan' || s.id === 'sudah-dibeli' || s.id === 'barang-datang' || s.id === 'selesai-lapangan'
                        ? { start: '#059669', end: '#34D399' }
                        : { start: '#D97706', end: '#FBBF24' };
                const widthPct = (s.count / maxStageCount) * 100;
                const share = formatPct(s.count, totalStages, 1);
                return (
                  <div
                    key={s.id}
                    className="group flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.05]"
                  >
                    <span className="w-36 sm:w-48 text-[13px] font-medium text-[#F1F5F9] leading-snug break-words shrink-0">
                      {s.label}
                    </span>
                    <div className="relative flex-1 h-4 overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: `${Math.max(s.count > 0 ? 3 : 0, widthPct)}%`,
                          background: `linear-gradient(90deg, ${palette.start}, ${palette.end})`,
                          boxShadow: `0 0 10px ${palette.end}44`,
                        }}
                      />
                    </div>
                    <div className="flex w-24 shrink-0 items-baseline justify-end gap-1.5 font-mono tabular-nums">
                      <span className="text-[13px] font-bold text-white">{formatNum(s.count)}</span>
                      <span className="text-[11px] text-[#CBD5E1] w-11 text-right">{share}</span>
                    </div>
                    <button
                      onClick={() => onOpenModal({ kind: 'stage', index: idx })}
                      aria-label={`Edit ${s.label}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CBD5E1] hover:bg-[#0A0D12] hover:text-[#E59A3C] shrink-0 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              });
            })()}
          </div>
        </section>
      </div>

      {/* Top Units Full Lists Side-by-Side (PR 12 + HO 8) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-xl glass-panel p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3.5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Top Unit · PR Outstanding</h2>
              <p className="text-xs text-[#E2E8F0]">
                {displayedPrUnits.length} unit tercatat · Total {formatNum(displayedPrUnits.reduce((s, u) => s + u.count, 0))} PR
              </p>
            </div>
            <div className="flex items-center gap-2">
              {duplicateNames.length > 0 && (
                <button
                  onClick={() => setMergeDuplicates(!mergeDuplicates)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E59A3C]/40 bg-[#E59A3C]/10 px-2.5 py-1.5 text-xs font-medium text-[#E59A3C] hover:bg-[#E59A3C]/20 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {mergeDuplicates ? 'Pisahkan Duplikat' : 'Gabung Duplikat'}
                </button>
              )}
              <button
                onClick={() => onOpenModal({ kind: 'unitPr', index: null })}
                className="inline-flex items-center gap-1 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Unit
              </button>
            </div>
          </div>

          <ul className="mt-3 space-y-2">
            {(() => {
              const totalPrUnits = Math.max(1, displayedPrUnits.reduce((s, x) => s + x.count, 0));
              return displayedPrUnits.map((u, idx) => (
                <li
                  key={`${u.unit}-${idx}`}
                  className="rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.05]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex h-5 w-6 shrink-0 items-center justify-center rounded font-mono text-[10.5px] font-bold tabular-nums ${
                          idx < 3
                            ? 'bg-[#E59A3C]/20 text-[#FCD34D] border border-[#E59A3C]/35'
                            : 'bg-white/10 text-[#CBD5E1]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F8FAFC] leading-snug break-words">
                          {u.unit}
                        </p>
                        {u.mergedNote && (
                          <p className="text-[11px] text-[#CBD5E1]">Gabungan: {u.mergedNote}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-[15px] font-bold text-white">
                        {formatNum(u.count)}
                      </span>
                      <span className="hidden sm:inline-block w-11 text-right font-mono tabular-nums text-[11px] text-[#CBD5E1]">
                        {formatPct(u.count, totalPrUnits, 1)}
                      </span>
                      <button
                        onClick={() => onOpenModal({ kind: 'unitPr', index: u.originalIdx })}
                        aria-label={`Edit ${u.unit}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CBD5E1] hover:bg-[#0A0D12] hover:text-[#E59A3C] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${Math.max(u.count > 0 ? 4 : 0, (u.count / maxUnitPr) * 100)}%`,
                        background:
                          idx < 3
                            ? 'linear-gradient(90deg, #D97706, #FBBF24)'
                            : 'linear-gradient(90deg, #B45309, #E59A3C)',
                        boxShadow: idx < 3 ? '0 0 10px rgba(251,191,36,0.35)' : undefined,
                      }}
                    />
                  </div>
                </li>
              ));
            })()}
          </ul>
        </section>

        <section className="rounded-xl glass-panel p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3.5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Top Unit · HO Outstanding</h2>
              <p className="text-xs text-[#E2E8F0]">
                {topUnitsHo.length} unit aktif · Total {formatNum(topUnitsHo.reduce((s, u) => s + u.count, 0))} HO
              </p>
            </div>
            <button
              onClick={() => onOpenModal({ kind: 'unitHo', index: null })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Unit
            </button>
          </div>

          <ul className="mt-3 space-y-2">
            {(() => {
              const totalHoUnits = Math.max(1, topUnitsHo.reduce((s, x) => s + x.count, 0));
              return topUnitsHo.map((u, idx) => (
                <li
                  key={`${u.unit}-${idx}`}
                  className="rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.05]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex h-5 w-6 shrink-0 items-center justify-center rounded font-mono text-[10.5px] font-bold tabular-nums ${
                          idx < 2
                            ? 'bg-[#EF4444]/20 text-[#FCA5A5] border border-[#EF4444]/35'
                            : 'bg-[#60A5FA]/15 text-[#93C5FD] border border-[#60A5FA]/25'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <p className="text-sm font-semibold text-[#F8FAFC] leading-snug break-words min-w-0">
                        {u.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-[15px] font-bold text-white">
                        {formatNum(u.count)}
                      </span>
                      <span className="hidden sm:inline-block w-11 text-right font-mono tabular-nums text-[11px] text-[#CBD5E1]">
                        {formatPct(u.count, totalHoUnits, 1)}
                      </span>
                      <button
                        onClick={() => onOpenModal({ kind: 'unitHo', index: idx })}
                        aria-label={`Edit ${u.unit}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CBD5E1] hover:bg-[#0A0D12] hover:text-[#E59A3C] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${Math.max(u.count > 0 ? 5 : 0, (u.count / maxUnitHo) * 100)}%`,
                        background:
                          idx < 2
                            ? 'linear-gradient(90deg, #DC2626, #F87171)'
                            : 'linear-gradient(90deg, #2563EB, #60A5FA)',
                        boxShadow: idx < 2 ? '0 0 10px rgba(248,113,113,0.35)' : undefined,
                      }}
                    />
                  </div>
                </li>
              ));
            })()}
          </ul>
        </section>
      </div>

      {/* Kontrol Aktivitas Hunting · Akumulasi Input */}
      <section className="rounded-xl glass-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3.5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-white">Kontrol Aktivitas Hunting · Akumulasi Input</h2>
            <p className="text-xs text-[#E2E8F0]">Volume pencarian Lokal H1–H3, Online H1–H3, LN H1–H6, dan Pembelian per PIC</p>
          </div>
          <button
            onClick={() => onOpenModal({ kind: 'activity', index: null })}
            className="inline-flex items-center gap-1 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah PIC
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
          <div className="xl:col-span-7">
            <ActivityChannelChart data={activityChartData} />
          </div>

          <div className="overflow-x-auto xl:col-span-5">
            <table className="w-full min-w-[400px] text-sm">
              <thead className="border-b border-[#222938] text-xs font-medium text-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 pr-3 text-left">PIC</th>
                  <th className="py-2.5 px-2 text-right">Lokal</th>
                  <th className="py-2.5 px-2 text-right">Online</th>
                  <th className="py-2.5 px-2 text-right">LN</th>
                  <th className="py-2.5 px-2 text-right">Beli</th>
                  <th className="py-2.5 pl-2 text-right w-12">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {huntingActivity.map((a, idx) => (
                  <tr key={`${a.pic}-${idx}`} className="hover:bg-white/6">
                    <td className="py-3 pr-3 font-semibold text-[#F4F5F7]">{a.pic}</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-[#CBD5E1]">{formatNum(a.lokalH1H3)}</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-[#60A5FA]">{formatNum(a.onlineH1H3)}</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-[#A78BFA]">{formatNum(a.lnH1H6)}</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-[#22C55E]">{formatNum(a.pembelian)}</td>
                    <td className="py-3 pl-2 text-right">
                      <button
                        onClick={() => onOpenModal({ kind: 'activity', index: idx })}
                        aria-label={`Edit aktivitas ${a.pic}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#CBD5E1] hover:bg-[#0A0D12] hover:text-[#E59A3C] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-[#222938] text-xs font-semibold text-[#F4F5F7]">
                <tr>
                  <td className="py-3 pr-3">Total</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-[#E59A3C]">
                    {formatNum(huntingActivity.reduce((s, a) => s + a.lokalH1H3, 0))}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-[#60A5FA]">
                    {formatNum(huntingActivity.reduce((s, a) => s + a.onlineH1H3, 0))}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-[#A78BFA]">
                    {formatNum(huntingActivity.reduce((s, a) => s + a.lnH1H6, 0))}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-[#22C55E]">
                    {formatNum(huntingActivity.reduce((s, a) => s + a.pembelian, 0))}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* Sudah Dihunting & Detail PR / HO Section on Main Screen */}
      <section className="rounded-xl glass-panel p-5">
        <div className="flex flex-col gap-3 border-b border-white/12 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-white">
              Detail PR & HO · Sudah Dihunting
            </h2>
            <p className="text-xs text-[#E2E8F0]">
              Rekap item dalam proses/sudah dihunting serta daftar barang per nomor PR/HO di cloud
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onOpenDetails('ALL')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E59A3C] px-3.5 py-1.5 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka Control PR & HO
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 border-b border-white/12 pb-4">
          <div>
            <p className="text-xs text-[#E2E8F0]">PR Sudah / Sedang Hunting</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#E59A3C]">
              {formatNum(prHuntedFromRecap)}
            </p>
            <p className="text-[11px] text-[#CBD5E1]">Lokal/Online, LN, Ditemukan, Dibeli, Delegasi</p>
          </div>
          <div>
            <p className="text-xs text-[#E2E8F0]">Input Aktivitas Hunting</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#60A5FA]">
              {formatNum(totalActivityInputs)}
            </p>
            <p className="text-[11px] text-[#CBD5E1]">Akumulasi H1–H3, LN H1–H6, Beli</p>
          </div>
          <div>
            <p className="text-xs text-[#E2E8F0]">HO Sudah Diproses</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#22C55E]">
              {formatNum(hoSummary.done + hoSummary.onProgress)}
            </p>
            <p className="text-[11px] text-[#CBD5E1]">Done {formatNum(hoSummary.done)} + On Progress {formatNum(hoSummary.onProgress)}</p>
          </div>
          <div>
            <p className="text-xs text-[#E2E8F0]">Baris Detail Terbaca</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#F4F5F7]">
              {formatNum(huntedDetailItems.length)}
            </p>
            <p className="text-[11px] text-[#CBD5E1]">
              dari {formatNum(items.length)} baris detail
            </p>
          </div>
        </div>

        {huntedDetailItems.length > 0 ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-xs">
              <thead className="border-b border-[#222938] text-[#E2E8F0]">
                <tr>
                  <th className="py-2 pr-3 text-left">ID PR / HO</th>
                  <th className="py-2 px-2 text-left">Unit</th>
                  <th className="py-2 px-2 text-left">Nama Part</th>
                  <th className="py-2 px-2 text-left">Qty</th>
                  <th className="py-2 px-2 text-left">PIC</th>
                  <th className="py-2 px-2 text-left">Status Hunting</th>
                  <th className="py-2 pl-2 text-left">Mulai / Tgl Masuk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {huntedDetailItems.slice(0, 8).map((it) => {
                  const hasNotFound = it.lokalH.some((v) => v === 'TIDAK DITEMUKAN');
                  const hasFound =
                    it.lokalH.some((v) => v === 'DITEMUKAN') ||
                    it.onlineH.some((v) => v === 'DITEMUKAN') ||
                    it.lnH.some((v) => v === 'DITEMUKAN');
                  const statusLabel = hasFound
                    ? 'Ditemukan'
                    : hasNotFound
                      ? 'Lokal: Tidak Ditemukan'
                      : it.startHuntingDate
                        ? 'Sudah Ada Plan'
                        : it.stage;
                  const statusTone = hasFound
                    ? 'text-[#22C55E]'
                    : hasNotFound
                      ? 'text-[#FCA5A5]'
                      : 'text-[#E59A3C]';
                  return (
                    <tr key={it.id} className="hover:bg-white/6">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#E59A3C]">
                        {it.refCode} <span className="text-[#CBD5E1] font-normal">({it.recordType})</span>
                      </td>
                      <td className="py-2.5 px-2 text-[#CBD5E1]">{it.unit}</td>
                      <td className="py-2.5 px-2 text-[#F4F5F7]">{it.itemName}</td>
                      <td className="py-2.5 px-2 font-mono text-[#CBD5E1] whitespace-nowrap">{it.qtyText}</td>
                      <td className="py-2.5 px-2 text-[#CBD5E1] font-semibold">{it.pic}</td>
                      <td className={`py-2.5 px-2 font-medium whitespace-nowrap ${statusTone}`}>
                        {statusLabel}
                      </td>
                      <td className="py-2.5 pl-2 font-mono text-[#E2E8F0] whitespace-nowrap">
                        {formatShortIdDate(it.startHuntingDate || it.dateIn)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-[#E2E8F0]">
            <p className="leading-relaxed max-w-2xl">
              Hubungkan langsung ke Google Sheets <span className="text-[#F4F5F7] font-medium">DASHBOARD CONTROL PURCHASING 3</span> di menu <span className="text-[#F4F5F7] font-medium">Control PR & HO</span> agar seluruh baris PR, plan hunting, dan status Lokal/Online/LN tampil otomatis di sini.
            </p>
            <button
              onClick={() => onOpenDetails('ALL')}
              className="rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Hubungkan Spreadsheet
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function KpiStat({
  label,
  value,
  note,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  note: string;
  tone?: 'neutral' | 'green' | 'amber' | 'red' | 'blue';
}) {
  const color =
    tone === 'green'
      ? 'text-[#34D399]'
      : tone === 'amber'
        ? 'text-[#FCD34D]'
        : tone === 'red'
          ? 'text-[#FCA5A5]'
          : tone === 'blue'
            ? 'text-[#93C5FD]'
            : 'text-white';

  return (
    <div className="min-w-0">
      <p className="text-[13px] font-medium text-[#E2E8F0] leading-snug break-words">{label}</p>
      <p className={`mt-1 text-3xl font-bold font-mono tabular-nums tracking-tight ${color}`}>
        {value}
      </p>
      <p className="mt-0.5 text-xs text-[#CBD5E1] leading-snug break-words">{note}</p>
    </div>
  );
}
