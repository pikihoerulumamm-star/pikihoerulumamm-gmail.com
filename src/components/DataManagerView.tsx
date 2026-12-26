import React, { useRef, useState } from 'react';
import { Upload, Download, RotateCcw, Plus } from 'lucide-react';
import { PurchasingSnapshot } from '../types/purchasing';
import { formatNum, INITIAL_SNAPSHOT } from '../data/initialData';
import { downloadTextFile, exportSummaryCsv, parseDashboardCsv } from '../utils/csvParser';

interface DataManagerViewProps {
  snapshot: PurchasingSnapshot;
  onUpdateSnapshot: (next: PurchasingSnapshot, message: string) => Promise<void>;
  onCreateSnapshotFromCsv: (next: PurchasingSnapshot, notes: string) => Promise<void>;
  onOpenNewSnapshot: () => void;
}

export function DataManagerView({
  snapshot,
  onUpdateSnapshot,
  onCreateSnapshotFromCsv,
  onOpenNewSnapshot,
}: DataManagerViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<PurchasingSnapshot | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseDashboardCsv(String(reader.result || ''), file.name);
        setImportPreview(parsed);
      } catch {
        setImportError('Format file CSV tidak dapat dibaca. Pastikan memakai template Stanley Marthin.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyAsUpdate = async () => {
    if (!importPreview) return;
    setBusy(true);
    try {
      await onUpdateSnapshot(importPreview, `Snapshot aktif diperbarui dari ${importPreview.sourceFileName}.`);
      setImportPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const applyAsNew = async () => {
    if (!importPreview) return;
    setBusy(true);
    try {
      await onCreateSnapshotFromCsv(importPreview, `Impor CSV: ${importPreview.sourceFileName}`);
      setImportPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const handleResetToMaster = async () => {
    setBusy(true);
    try {
      await onUpdateSnapshot(
        structuredClone(INITIAL_SNAPSHOT),
        'Snapshot aktif dikembalikan ke data awal 25 DES 2026.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#E59A3C]">
            Sumber Aktif: {snapshot.sourceFileName} · {snapshot.reportDate}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#F4F5F7]">
            Kelola Data & Impor CSV
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Unggah file CSV terbaru, ekspor laporan, atau buat arsip snapshot baru yang langsung tersimpan di Cloud Firestore.
          </p>
        </div>

        <button
          onClick={onOpenNewSnapshot}
          className="inline-flex items-center gap-2 rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Snapshot Baru
        </button>
      </div>

      {/* CSV Import Panel */}
      <section className="rounded-xl glass-panel p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">Impor File CSV Purchasing</h2>
            <p className="text-[13px] text-[#E2E8F0] mt-1">
              Anda dapat menerapkan CSV sebagai pembaruan snapshot saat ini atau menyimpannya sebagai arsip tanggal baru.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#283142] bg-[#0A0D12] px-4 py-2.5 text-xs font-semibold text-[#F4F5F7] hover:border-[#E59A3C] hover:text-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Pilih File CSV
            </button>
          </div>
        </div>

        {importError && (
          <p className="mt-4 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/50 px-4 py-2.5 text-xs text-[#FCA5A5]">
            {importError}
          </p>
        )}

        {importPreview && (
          <div className="mt-5 rounded-xl border border-[#E59A3C]/40 bg-[#E59A3C]/8 p-5 space-y-4">
            <div>
              <p className="text-sm font-semibold text-[#F4F5F7]">
                Pratinjau: {importPreview.sourceFileName} ({importPreview.reportDate})
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-[#CBD5E1]">
                PR Total {formatNum(importPreview.prSummary.totalPr)} · Done {formatNum(importPreview.prSummary.done)} · Outstanding {formatNum(importPreview.prSummary.outstanding)} · HO Total {formatNum(importPreview.hoSummary.totalHunting)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                disabled={busy}
                onClick={applyAsNew}
                className="rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] disabled:opacity-60 cursor-pointer"
              >
                Simpan sebagai Snapshot Baru
              </button>
              <button
                disabled={busy}
                onClick={applyAsUpdate}
                className="rounded-lg border border-[#283142] bg-[#0A0D12] px-4 py-2 text-xs font-semibold text-[#F4F5F7] hover:border-[#E59A3C] disabled:opacity-60 cursor-pointer"
              >
                Timpa Snapshot Aktif
              </button>
              <button
                disabled={busy}
                onClick={() => setImportPreview(null)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-[#9CA3AF] hover:text-[#F4F5F7] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Export & Restore */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-xl glass-panel p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F4F5F7]">Ekspor Laporan CSV</h3>
            <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
              Unduh ringkasan lengkap PR, Hunting Order, PIC, dan daftar unit dalam format spreadsheet CSV.
            </p>
          </div>
          <button
            onClick={() =>
              downloadTextFile(
                exportSummaryCsv(snapshot),
                `purchasing_control_${snapshot.reportDate.replace(/\s+/g, '_').toLowerCase()}.csv`,
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#283142] bg-[#0A0D12] px-4 py-2 text-xs font-semibold text-[#F4F5F7] hover:border-[#E59A3C] hover:text-[#E59A3C] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>
        </div>

        <div className="rounded-xl glass-panel p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F4F5F7]">Backup Data JSON</h3>
            <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
              Simpan cadangan struktur utuh snapshot aktif termasuk seluruh catatan, tahap, dan pengingat.
            </p>
          </div>
          <button
            onClick={() =>
              downloadTextFile(
                JSON.stringify(snapshot, null, 2),
                `purchasing_control_${snapshot.reportDate.replace(/\s+/g, '_').toLowerCase()}.json`,
                'application/json'
              )
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#283142] bg-[#0A0D12] px-4 py-2 text-xs font-semibold text-[#F4F5F7] hover:border-[#E59A3C] hover:text-[#E59A3C] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh JSON
          </button>
        </div>

        <div className="rounded-xl glass-panel p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F4F5F7]">Reset Data Awal</h3>
            <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
              Kembalikan angka pada snapshot aktif ke data asli file DASHBOARD_CONTROL_PURCHASING_3 tanggal 25 DES 2026.
            </p>
          </div>
          <button
            disabled={busy}
            onClick={handleResetToMaster}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/40 px-4 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#450A0A]/70 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset 25 Des 2026
          </button>
        </div>
      </section>
    </div>
  );
}
