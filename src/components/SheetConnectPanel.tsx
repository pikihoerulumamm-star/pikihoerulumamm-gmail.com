import React, { useState } from 'react';
import {
  FileSpreadsheet,
  RefreshCw,
  ExternalLink,
  Link2,
  Unlink,
  Search,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  DriveSpreadsheetFile,
  SpreadsheetMetadata,
  extractSpreadsheetId,
} from '../lib/googleSheetsService';

interface SheetConnectPanelProps {
  hasToken: boolean;
  connecting: boolean;
  loadingFiles: boolean;
  loadingSheet: boolean;
  error: string | null;
  driveFiles: DriveSpreadsheetFile[];
  metadata: SpreadsheetMetadata | null;
  activeSheetTitle: string;
  lastSyncedAt: string | null;
  rowCount: number;
  onConnectAuth: () => Promise<void>;
  onSearchDrive: (query: string) => Promise<void>;
  onSelectSpreadsheet: (spreadsheetId: string) => Promise<void>;
  onSelectTab: (sheetTitle: string) => Promise<void>;
  onRefresh: () => Promise<void>;
  onDisconnect: () => void;
}

export function SheetConnectPanel({
  hasToken,
  connecting,
  loadingFiles,
  loadingSheet,
  error,
  driveFiles,
  metadata,
  activeSheetTitle,
  lastSyncedAt,
  rowCount,
  onConnectAuth,
  onSearchDrive,
  onSelectSpreadsheet,
  onSelectTab,
  onRefresh,
  onDisconnect,
}: SheetConnectPanelProps) {
  const [urlInput, setUrlInput] = useState('');
  const [driveSearch, setDriveSearch] = useState('');
  const [showPicker, setShowPicker] = useState(false);

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(urlInput);
    if (!id) return;
    await onSelectSpreadsheet(id);
    setUrlInput('');
    setShowPicker(false);
  };

  const formatSyncTime = (iso: string | null) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return '—';
    }
  };

  return (
    <section className="rounded-xl glass-panel px-4 py-4 sm:px-5 space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#090C11]/70 text-[#34D399]">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[#F8FAFC] tracking-tight break-words leading-snug">
              {metadata ? metadata.title : 'Koneksi Langsung Google Sheets'}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#E2E8F0] leading-relaxed break-words">
              {metadata
                ? `${rowCount} baris dimuat dari tab ${activeSheetTitle} · Sinkron ${formatSyncTime(lastSyncedAt)}`
                : hasToken
                  ? 'Pilih spreadsheet DASHBOARD CONTROL PURCHASING 3 dari Google Drive atau tempel tautannya.'
                  : 'Hubungkan akun Google Anda untuk membaca dan memperbarui langsung spreadsheet DASHBOARD CONTROL PURCHASING 3.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!hasToken ? (
            <button
              type="button"
              disabled={connecting}
              onClick={() => void onConnectAuth()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#090C11] transition-colors hover:bg-[#EEA952] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {connecting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              {connecting ? 'Menghubungkan...' : 'Hubungkan Google Sheets'}
            </button>
          ) : (
            <>
              {metadata && metadata.sheets.length > 0 && (
                <select
                  value={activeSheetTitle}
                  onChange={(e) => void onSelectTab(e.target.value)}
                  disabled={loadingSheet}
                  aria-label="Pilih tab spreadsheet"
                  className="rounded-lg border border-[#263144] bg-[#090C11] px-3 py-1.5 text-xs font-medium text-[#E5A24C] transition-colors focus:border-[#E59A3C] focus:outline-none max-w-[240px] cursor-pointer"
                >
                  {metadata.sheets.map((s) => (
                    <option key={s.sheetId} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setShowPicker((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#263144] bg-[#090C11] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#3A4861] hover:text-[#F1F5F9] whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#94A3B8]" />
                {metadata ? 'Ganti File' : 'Pilih Spreadsheet'}
              </button>

              {metadata && (
                <>
                  <button
                    type="button"
                    disabled={loadingSheet}
                    onClick={() => void onRefresh()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E59A3C] px-3.5 py-1.5 text-xs font-semibold text-[#090C11] transition-colors hover:bg-[#EEA952] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingSheet ? 'animate-spin' : ''}`} />
                    Muat Ulang
                  </button>
                  <a
                    href={metadata.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#263144] bg-[#090C11] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#3A4861] hover:text-[#F1F5F9] whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-[#94A3B8]" />
                    Buka Sheets
                  </a>
                  <button
                    type="button"
                    onClick={onDisconnect}
                    aria-label="Putuskan koneksi spreadsheet"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#263144] bg-[#090C11] text-[#94A3B8] transition-colors hover:border-[#7F1D1D] hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="flex flex-col gap-2 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5] sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => void onConnectAuth()}
            className="rounded border border-[#FCA5A5]/40 px-2.5 py-1 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#7F1D1D]/40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hubungkan Ulang
          </button>
        </div>
      )}

      {/* Spreadsheet Picker (auto-open when authenticated & no file chosen, or toggled) */}
      {hasToken && (!metadata || showPicker) && (
        <div className="border-t border-[#1F2633] pt-3 space-y-3">
          <form onSubmit={(e) => void handleUrlSubmit(e)} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Tempel tautan Google Sheets atau ID spreadsheet..."
              className="flex-1 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#E59A3C] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!extractSpreadsheetId(urlInput) || loadingSheet}
              className="rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              Hubungkan Link
            </button>
          </form>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="text"
                  value={driveSearch}
                  onChange={(e) => setDriveSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void onSearchDrive(driveSearch);
                    }
                  }}
                  placeholder="Cari di Google Drive (misal: DASHBOARD CONTROL PURCHASING)..."
                  className="w-full rounded-lg border border-[#283142] bg-[#0A0D12] py-1.5 pl-8 pr-3 text-xs text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#E59A3C] focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={loadingFiles}
                onClick={() => void onSearchDrive(driveSearch)}
                className="rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#E59A3C] whitespace-nowrap cursor-pointer"
              >
                {loadingFiles ? 'Mencari...' : 'Cari Drive'}
              </button>
            </div>

            {driveFiles.length > 0 ? (
              <div className="max-h-52 overflow-y-auto rounded-lg border border-[#222938] bg-[#0A0D12] divide-y divide-[#1F2633]">
                {driveFiles.map((f) => {
                  const isCurrent = metadata?.spreadsheetId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      disabled={loadingSheet}
                      onClick={async () => {
                        await onSelectSpreadsheet(f.id);
                        setShowPicker(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#E59A3C]/12 text-[#E59A3C]'
                          : 'hover:bg-[#171E2A] text-[#F4F5F7]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#22C55E] shrink-0" />
                        <span className="font-medium truncate">{f.name}</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#6B7280] shrink-0">
                        {f.modifiedTime
                          ? new Date(f.modifiedTime).toLocaleDateString('id-ID')
                          : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              !loadingFiles && (
                <p className="text-[11px] text-[#6B7280]">
                  Tidak ada file spreadsheet ditemukan. Coba ketik kata kunci lain atau tempel tautan Google Sheets di atas.
                </p>
              )
            )}
          </div>
        </div>
      )}
    </section>
  );
}
