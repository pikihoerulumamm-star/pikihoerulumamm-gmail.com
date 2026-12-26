import { Plus, Copy, Trash2, CheckCircle2, Calendar } from 'lucide-react';
import { StoredSnapshot } from '../types/purchasing';
import { formatNum, formatPct } from '../data/initialData';

interface SnapshotHistoryViewProps {
  snapshots: StoredSnapshot[];
  activeSnapshotId: string;
  onSelectSnapshot: (id: string) => void;
  onCreateNew: () => void;
  onDuplicate: (source: StoredSnapshot) => void;
  onDelete: (snapshotId: string, label: string) => void;
}

export function SnapshotHistoryView({
  snapshots,
  activeSnapshotId,
  onSelectSnapshot,
  onCreateNew,
  onDuplicate,
  onDelete,
}: SnapshotHistoryViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#E59A3C]">
            Arsip Cloud Firestore · {snapshots.length} Snapshot Tersimpan
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#F4F5F7]">
            Riwayat Snapshot per Tanggal
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Bandingkan perkembangan angka dari tanggal ke tanggal dan buka atau duplikat arsip kapan saja.
          </p>
        </div>

        <button
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Snapshot Baru
        </button>
      </div>

      <section className="rounded-xl glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-white/15 bg-[#090C11]/60 text-[13px] font-semibold text-[#E2E8F0]">
              <tr>
                <th className="px-5 py-3.5 text-left">Tanggal Laporan</th>
                <th className="px-4 py-3.5 text-left">Sumber / Catatan</th>
                <th className="px-4 py-3.5 text-right">Total PR</th>
                <th className="px-4 py-3.5 text-right">PR Done</th>
                <th className="px-4 py-3.5 text-right">PR Out</th>
                <th className="px-4 py-3.5 text-right">HO Total</th>
                <th className="px-4 py-3.5 text-right">HO Done</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2633]">
              {snapshots.map((snap, idx) => {
                const prev = snapshots[idx + 1];
                const isActive = snap.id === activeSnapshotId;
                const prOutDelta = prev ? snap.prSummary.outstanding - prev.prSummary.outstanding : 0;
                const hoOutDelta = prev ? snap.hoSummary.outstanding - prev.hoSummary.outstanding : 0;

                return (
                  <tr
                    key={snap.id}
                    className={`transition-colors ${
                      isActive ? 'bg-[#E59A3C]/8' : 'hover:bg-[#171E2A]'
                    }`}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-[#E59A3C] shrink-0" />
                        <span className="font-mono font-semibold text-[#F4F5F7]">
                          {snap.reportDate}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-mono text-[#6B7280] pl-5">
                        {snap.reportIsoDate}
                        {isActive ? ' · Sedang Dibuka' : ''}
                      </p>
                    </td>
                    <td className="px-4 py-4 max-w-xs">
                      <p className="text-xs font-medium text-[#CBD5E1] truncate">
                        {snap.sourceFileName}
                      </p>
                      {snap.notes && (
                        <p className="mt-0.5 text-xs text-[#6B7280] truncate">{snap.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#F4F5F7]">
                      {formatNum(snap.prSummary.totalPr)}
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#22C55E]">
                      {formatNum(snap.prSummary.done)}
                      <span className="block text-[11px] text-[#6B7280]">
                        {formatPct(snap.prSummary.done, snap.prSummary.totalPr, 1)}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#F59E0B] font-semibold">
                      {formatNum(snap.prSummary.outstanding)}
                      {prev && prOutDelta !== 0 && (
                        <span
                          className={`block text-[11px] ${
                            prOutDelta > 0 ? 'text-[#F87171]' : 'text-[#22C55E]'
                          }`}
                        >
                          {prOutDelta > 0 ? `+${formatNum(prOutDelta)}` : formatNum(prOutDelta)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#F4F5F7]">
                      {formatNum(snap.hoSummary.totalHunting)}
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#22C55E]">
                      {formatNum(snap.hoSummary.done)}
                      {prev && hoOutDelta !== 0 && (
                        <span
                          className={`block text-[11px] ${
                            hoOutDelta > 0 ? 'text-[#F87171]' : 'text-[#22C55E]'
                          }`}
                        >
                          {hoOutDelta > 0 ? `+${formatNum(hoOutDelta)}` : formatNum(hoOutDelta)} HO Out
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#E59A3C] px-2.5 py-1.5 whitespace-nowrap">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Aktif
                          </span>
                        ) : (
                          <button
                            onClick={() => onSelectSnapshot(snap.id)}
                            className="rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#F4F5F7] hover:border-[#E59A3C] hover:text-[#E59A3C] whitespace-nowrap cursor-pointer"
                          >
                            Buka
                          </button>
                        )}
                        <button
                          onClick={() => onDuplicate(snap)}
                          title="Duplikat ke tanggal baru"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#283142] bg-[#0A0D12] text-[#9CA3AF] hover:text-[#F4F5F7] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => onDelete(snap.id, snap.reportDate)}
                          disabled={snapshots.length <= 1}
                          title={
                            snapshots.length <= 1
                              ? 'Minimal harus tersisa satu snapshot'
                              : 'Hapus snapshot'
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#283142] bg-[#0A0D12] text-[#9CA3AF] hover:border-[#7F1D1D] hover:text-[#F87171] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
