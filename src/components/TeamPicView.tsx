import { PicComparisonBarChart } from './DashboardCharts';
import { Pencil, Plus } from 'lucide-react';
import { PurchasingSnapshot } from '../types/purchasing';
import { formatNum, formatPct } from '../data/initialData';
import type { EditorModalState } from './EditorModal';

interface TeamPicViewProps {
  snapshot: PurchasingSnapshot;
  selectedPic: string;
  onSelectPic: (picName: string) => void;
  onOpenModal: (modal: EditorModalState) => void;
}

export function TeamPicView({
  snapshot,
  selectedPic,
  onSelectPic,
  onOpenModal,
}: TeamPicViewProps) {
  const { picPr, picHo, huntingActivity, prSummary } = snapshot;

  const activePr = picPr.find((p) => p.pic === selectedPic) ?? picPr[0];

  if (!activePr) {
    return (
      <div className="rounded-xl glass-panel p-10 text-center space-y-4">
        <p className="text-sm text-[#E2E8F0]">Belum ada data PIC pada snapshot ini.</p>
        <button
          onClick={() => onOpenModal({ kind: 'pic', picName: null })}
          className="inline-flex items-center gap-2 rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah PIC Pertama
        </button>
      </div>
    );
  }

  const activeHo = picHo.find((h) => h.pic === activePr.pic);
  const activeActivity = huntingActivity.find((a) => a.pic === activePr.pic);

  const plannedCount = Math.max(0, activePr.outstanding - activePr.belumPlan);
  const planCoverage = formatPct(plannedCount, activePr.outstanding, 1);

  const comparisonData = picPr.map((p) => {
    const ho = picHo.find((h) => h.pic === p.pic);
    const planned = Math.max(0, p.outstanding - p.belumPlan);
    const coveragePct = p.outstanding > 0 ? Number(((planned / p.outstanding) * 100).toFixed(1)) : 0;
    return {
      pic: p.pic,
      'PR Outstanding': p.outstanding,
      'Belum Plan': p.belumPlan,
      'HO Aktif': ho?.outstanding ?? 0,
      'Cakupan Plan %': coveragePct,
    };
  });

  const stageBreakdown = [
    { label: 'Belum Ada Plan', value: activePr.belumPlan, color: 'bg-[#F87171]' },
    { label: 'Hunting Lokal / Online', value: activePr.lokalOnline, color: 'bg-[#60A5FA]' },
    { label: 'Hunting LN', value: activePr.ln, color: 'bg-[#E59A3C]' },
    { label: 'Ditemukan', value: activePr.ditemukan, color: 'bg-[#22C55E]' },
    { label: 'Sudah Dibeli', value: activePr.dibeli, color: 'bg-[#10B981]' },
    { label: 'Barang Datang', value: activePr.datang, color: 'bg-[#94A3B8]' },
  ];

  const maxStage = Math.max(1, ...stageBreakdown.map((s) => s.value));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#E59A3C]">
            Tim Purchasing & Koordinator · {snapshot.reportDate}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#F4F5F7]">
            Profil Beban Kerja PIC
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#222938] bg-[#121720] p-1">
            {picPr.map((p) => (
              <button
                key={p.pic}
                onClick={() => onSelectPic(p.pic)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePr.pic === p.pic
                    ? 'bg-[#E59A3C] text-[#0A0D12]'
                    : 'text-[#9CA3AF] hover:text-[#F4F5F7]'
                }`}
              >
                {p.pic}
              </button>
            ))}
          </div>
          <button
            onClick={() => onOpenModal({ kind: 'pic', picName: null })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#283142] bg-[#121720] px-3 py-2 text-xs font-semibold text-[#E59A3C] hover:border-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah PIC
          </button>
        </div>
      </div>

      {/* Focused PIC Profile */}
      <section className="rounded-xl glass-panel p-6">
        <div className="flex flex-col gap-4 border-b border-white/12 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-display text-2xl font-semibold text-[#F4F5F7]">{activePr.pic}</h2>
              <button
                onClick={() => onOpenModal({ kind: 'pic', picName: activePr.pic })}
                className="inline-flex items-center gap-1 rounded-md border border-[#283142] bg-[#0A0D12] px-2.5 py-1 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
                Edit PIC
              </button>
            </div>
            <p className="mt-1 text-sm text-[#9CA3AF]">
              {activePr.koordinator ? `Koordinator: ${activePr.koordinator}` : 'Belum memiliki Koordinator'}
              {activePr.unitPenugasan ? ` · ${activePr.unitPenugasan} unit penugasan` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-xs text-[#9CA3AF]">Porsi Beban PR</p>
              <p className="font-mono tabular-nums text-lg font-semibold text-[#F4F5F7]">
                {formatPct(activePr.outstanding, prSummary.outstanding, 1)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF]">Cakupan Plan</p>
              <p className={`font-mono tabular-nums text-lg font-semibold ${activePr.belumPlan > 0 ? 'text-[#F59E0B]' : 'text-[#22C55E]'}`}>
                {planCoverage}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF]">Penyelesaian HO</p>
              <p className="font-mono tabular-nums text-lg font-semibold text-[#22C55E]">
                {formatPct(activeHo?.done ?? 0, activeHo?.total ?? 0, 1)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h3 className="text-sm font-semibold text-[#F4F5F7]">Rincian Tahap PR Outstanding</h3>
            <p className="text-xs text-[#9CA3AF] font-mono tabular-nums">
              Total {formatNum(activePr.outstanding)} PR aktif
            </p>
            <div className="mt-4 space-y-3">
              {stageBreakdown.map((item) => (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#CBD5E1] font-medium">{item.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#F4F5F7]">
                      {formatNum(item.value)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#1C2330]">
                    <div
                      className={`h-full ${item.color} transition-all duration-300`}
                      style={{ width: `${(item.value / maxStage) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6">
            <div>
              <h3 className="text-sm font-semibold text-[#F4F5F7]">Hunting Order (HO)</h3>
              <div className="mt-3 grid grid-cols-3 gap-4 border-t border-[#1F2633] pt-3 sm:grid-cols-5">
                {[
                  { label: 'Total', val: activeHo?.total ?? 0, cls: 'text-[#F4F5F7]' },
                  { label: 'Done', val: activeHo?.done ?? 0, cls: 'text-[#22C55E]' },
                  { label: 'Out', val: activeHo?.outstanding ?? 0, cls: 'text-[#F59E0B]' },
                  { label: 'Progress', val: activeHo?.onProgress ?? 0, cls: 'text-[#60A5FA]' },
                  { label: 'Terlambat', val: activeHo?.terlambat ?? 0, cls: (activeHo?.terlambat ?? 0) > 0 ? 'text-[#F87171]' : 'text-[#4B5563]' },
                ].map((m) => (
                  <div key={m.label}>
                    <p className="text-xs text-[#9CA3AF]">{m.label}</p>
                    <p className={`mt-1 text-xl font-semibold font-mono tabular-nums ${m.cls}`}>
                      {formatNum(m.val)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#F4F5F7]">Akumulasi Input Aktivitas Hunting</h3>
              {activeActivity ? (
                <div className="mt-3 grid grid-cols-2 gap-4 border-t border-[#1F2633] pt-3 sm:grid-cols-4">
                  {[
                    { label: 'Lokal H1–H3', val: activeActivity.lokalH1H3, cls: 'text-[#E59A3C]' },
                    { label: 'Online H1–H3', val: activeActivity.onlineH1H3, cls: 'text-[#60A5FA]' },
                    { label: 'LN H1–H6', val: activeActivity.lnH1H6, cls: 'text-[#A78BFA]' },
                    { label: 'Pembelian', val: activeActivity.pembelian, cls: 'text-[#22C55E]' },
                  ].map((m) => (
                    <div key={m.label}>
                      <p className="text-xs text-[#9CA3AF]">{m.label}</p>
                      <p className={`mt-1 text-xl font-semibold font-mono tabular-nums ${m.cls}`}>
                        {formatNum(m.val)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 border-t border-[#1F2633] pt-3 text-xs text-[#6B7280]">
                  Belum ada catatan akumulasi aktivitas hunting untuk PIC ini.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl glass-panel p-5">
        <div className="border-b border-white/12 pb-3.5">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Perbandingan Beban Semua PIC</h2>
          <p className="text-[13px] text-[#E2E8F0]">PR Outstanding, PR Belum Ada Plan, dan Hunting Order Aktif</p>
        </div>
        <div className="mt-4">
          <PicComparisonBarChart data={comparisonData} />
        </div>
      </section>
    </div>
  );
}
