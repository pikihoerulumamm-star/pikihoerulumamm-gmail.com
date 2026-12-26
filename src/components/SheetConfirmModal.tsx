import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export interface SheetPendingChange {
  field: string;
  oldValue: string;
  newValue: string;
}

export interface SheetPendingAction {
  kind: 'update' | 'append';
  spreadsheetTitle: string;
  sheetTitle: string;
  rowNumber?: number;
  refCode: string;
  changes: SheetPendingChange[];
  execute: () => Promise<void>;
}

interface SheetConfirmModalProps {
  pending: SheetPendingAction | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function SheetConfirmModal({
  pending,
  busy,
  onCancel,
  onConfirm,
}: SheetConfirmModalProps) {
  if (!pending) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-[2px]" onClick={busy ? undefined : onCancel} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-confirm-title"
        className="relative z-10 w-full max-w-lg rounded-xl border border-[#E59A3C]/40 bg-[#121720] text-[#F4F5F7] shadow-2xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1F2633] px-6 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#E59A3C] shrink-0 mt-0.5" />
            <div>
              <h2 id="sheet-confirm-title" className="text-base font-semibold text-[#F4F5F7]">
                {pending.kind === 'append'
                  ? 'Tambahkan Baris ke Google Spreadsheet?'
                  : 'Perbarui Data di Google Spreadsheet?'}
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Perubahan akan langsung ditulis ke file spreadsheet Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Tutup konfirmasi"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1E2534] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#222938] bg-[#0A0D12] p-3.5 text-xs sm:grid-cols-2">
            <div>
              <span className="text-[#6B7280] block">Spreadsheet</span>
              <span className="font-semibold text-[#F4F5F7] truncate block">
                {pending.spreadsheetTitle}
              </span>
            </div>
            <div>
              <span className="text-[#6B7280] block">Tab Sheet</span>
              <span className="font-semibold text-[#E59A3C] truncate block">
                {pending.sheetTitle}
              </span>
            </div>
            <div>
              <span className="text-[#6B7280] block">ID PR / HO</span>
              <span className="font-mono font-semibold text-[#F4F5F7]">{pending.refCode}</span>
            </div>
            <div>
              <span className="text-[#6B7280] block">Posisi Baris</span>
              <span className="font-mono text-[#CBD5E1]">
                {pending.kind === 'append'
                  ? 'Baris baru di akhir tabel'
                  : `Baris ${pending.rowNumber}`}
              </span>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#9CA3AF] mb-2">
              Rincian perubahan ({pending.changes.length} kolom):
            </p>
            <div className="max-h-52 overflow-y-auto rounded-lg border border-[#222938] divide-y divide-[#1F2633]">
              {pending.changes.map((ch, idx) => (
                <div
                  key={`${ch.field}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-[#CBD5E1]">{ch.field}</span>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    {pending.kind === 'update' && (
                      <>
                        <span className="text-[#9CA3AF] line-through max-w-[130px] truncate">
                          {ch.oldValue || '(kosong)'}
                        </span>
                        <span className="text-[#6B7280]">→</span>
                      </>
                    )}
                    <span className="text-[#E59A3C] font-semibold max-w-[150px] truncate">
                      {ch.newValue || '(kosong)'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#1F2633] px-6 py-4">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-[#283142] bg-[#0F141D] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#19202C] disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {busy ? 'Memperbarui...' : 'Ya, Perbarui Spreadsheet'}
          </button>
        </div>
      </div>
    </div>
  );
}
