import React, { useMemo, useState } from 'react';
import {
  Search,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  CloudUpload,
} from 'lucide-react';
import {
  HUNTING_CHECK_OPTIONS,
  HuntingCheckStatus,
  HuntingItem,
  HuntingItemInput,
  PR_STATUS_OPTIONS,
  PurchasingSnapshot,
  StoredSnapshot,
} from '../types/purchasing';
import { formatNum } from '../data/initialData';
import {
  buildPreviewItems,
  computeAgeDays,
  formatShortIdDate,
  SCREENSHOT_PR_ROWS,
} from '../data/screenshotItems';
import { ProgressTrendChart, TrendSeriesPoint } from './DashboardCharts';
import {
  DriveSpreadsheetFile,
  SheetReadResult,
  SheetRowItem,
  SpreadsheetMetadata,
  isoToSheetDate,
} from '../lib/googleSheetsService';
import { SheetConnectPanel } from './SheetConnectPanel';
import {
  SheetConfirmModal,
  SheetPendingAction,
  SheetPendingChange,
} from './SheetConfirmModal';

export type DetailFilterMode =
  | 'ALL'
  | 'HUNTED'
  | 'FOUND_BOUGHT'
  | 'NOT_HUNTED'
  | 'PR'
  | 'HO';

interface HuntingDetailsViewProps {
  snapshot: PurchasingSnapshot;
  snapshots?: StoredSnapshot[];
  items: HuntingItem[];
  loading: boolean;
  initialFilter?: DetailFilterMode;
  initialPic?: string;
  onCreateItem: (input: HuntingItemInput) => Promise<void>;
  onUpdateItem: (itemId: string, input: HuntingItemInput) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onBatchImport: (inputs: HuntingItemInput[]) => Promise<number>;
  // Live Google Sheets props
  hasSheetsToken: boolean;
  connectingSheets: boolean;
  loadingDriveFiles: boolean;
  loadingSheet: boolean;
  sheetsError: string | null;
  driveFiles: DriveSpreadsheetFile[];
  sheetMetadata: SpreadsheetMetadata | null;
  activeSheetTitle: string;
  liveSheet: SheetReadResult | null;
  onConnectSheetsAuth: () => Promise<void>;
  onSearchDriveFiles: (query: string) => Promise<void>;
  onSelectSpreadsheet: (spreadsheetId: string) => Promise<void>;
  onSelectSheetTab: (sheetTitle: string) => Promise<void>;
  onRefreshSheet: () => Promise<void>;
  onDisconnectSheets: () => void;
  onWriteSheetCells: (
    rowNumber: number,
    updates: Array<{ colIndex: number; value: string }>
  ) => Promise<void>;
  onAppendSheetRow: (item: HuntingItemInput) => Promise<void>;
}

const CHECK_CLASS: Record<HuntingCheckStatus, string> = {
  '': 'bg-[#0B0F17] text-[#64748B] border-[#1F2735]',
  'TIDAK DITEMUKAN': 'bg-[#3B1219] text-[#FCA5A5] border-[#7F1D1D]/70',
  PROSES: 'bg-[#3B260A] text-[#FCD34D] border-[#92400E]/70',
  DITEMUKAN: 'bg-[#0A2E1E] text-[#6EE7B7] border-[#065F46]/80',
};

const ROW_PAGE_SIZE = 100;

function toInput(it: HuntingItem): HuntingItemInput {
  return {
    recordType: it.recordType,
    refCode: it.refCode,
    dateIn: it.dateIn,
    unit: it.unit,
    division: it.division,
    itemName: it.itemName,
    partNumber: it.partNumber,
    statusPr: it.statusPr,
    qtyText: it.qtyText,
    pic: it.pic,
    startHuntingDate: it.startHuntingDate,
    targetLocalOnline: it.targetLocalOnline,
    targetLn: it.targetLn,
    lokalH: [...it.lokalH],
    onlineH: [...it.onlineH],
    lnH: [...it.lnH],
    stage: it.stage,
    supplier: it.supplier,
    etaDate: it.etaDate,
    priceEstimate: it.priceEstimate,
    notes: it.notes,
  };
}

function isSheetRow(it: HuntingItem): it is SheetRowItem {
  return typeof (it as SheetRowItem).sheetRowNumber === 'number';
}

function asSheetField(it: HuntingItem, key: keyof SheetRowItem): string {
  if (!isSheetRow(it)) return '';
  const v = it[key];
  return typeof v === 'string' ? v : '';
}

export function HuntingDetailsView({
  snapshot,
  snapshots = [],
  items,
  loading,
  initialFilter = 'ALL',
  initialPic = 'ALL',
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  onBatchImport,
  hasSheetsToken,
  connectingSheets,
  loadingDriveFiles,
  loadingSheet,
  sheetsError,
  driveFiles,
  sheetMetadata,
  activeSheetTitle,
  liveSheet,
  onConnectSheetsAuth,
  onSearchDriveFiles,
  onSelectSpreadsheet,
  onSelectSheetTab,
  onRefreshSheet,
  onDisconnectSheets,
  onWriteSheetCells,
  onAppendSheetRow,
}: HuntingDetailsViewProps) {
  const isLiveSheetMode = liveSheet !== null && sheetMetadata !== null;
  const isPreviewMode = !isLiveSheetMode && items.length === 0;
  const previewRows = useMemo(() => buildPreviewItems(), []);
  const workingRows: HuntingItem[] = isLiveSheetMode
    ? liveSheet.rows
    : isPreviewMode
      ? previewRows
      : items;

  const [filterMode, setFilterMode] = useState<DetailFilterMode>(initialFilter);
  const [picFilter, setPicFilter] = useState<string>(initialPic);
  const [viewMode, setViewMode] = useState<'sheet' | 'comfort' | 'compact'>('sheet');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(ROW_PAGE_SIZE);
  const [editingItem, setEditingItem] = useState<HuntingItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<SheetPendingAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const picOptions = useMemo(() => {
    const set = new Set<string>(['MAHEN', 'DWIKI', 'DERI', 'IQBAL', 'BELUM PIC']);
    snapshot.picPr.forEach((p) => set.add(p.pic));
    workingRows.forEach((r) => set.add(r.pic));
    return Array.from(set);
  }, [snapshot.picPr, workingRows]);

  const unitSuggestions = useMemo(() => {
    const set = new Set<string>();
    snapshot.topUnitsPr.forEach((u) => set.add(u.unit));
    snapshot.topUnitsHo.forEach((u) => set.add(u.unit));
    workingRows.forEach((r) => set.add(r.unit));
    return Array.from(set);
  }, [snapshot.topUnitsPr, snapshot.topUnitsHo, workingRows]);

  const selectedPicRecap =
    picFilter !== 'ALL' ? snapshot.picPr.find((p) => p.pic === picFilter) : undefined;
  const selectedPicHoRecap =
    picFilter !== 'ALL' ? snapshot.picHo.find((p) => p.pic === picFilter) : undefined;

  const liveStats = useMemo(() => {
    if (!isLiveSheetMode) return null;
    const rows = liveSheet.rows;
    const scoped = picFilter !== 'ALL' ? rows.filter((r) => r.pic === picFilter) : rows;
    const belumPlan = scoped.filter((r) => !r.isHunted).length;
    const ditemukan = scoped.filter(
      (r) =>
        ['DITEMUKAN', 'SUDAH DIBELI', 'BARANG DATANG', 'DONE'].includes(r.statusPr) ||
        r.lokalH.includes('DITEMUKAN') ||
        r.onlineH.includes('DITEMUKAN') ||
        r.lnH.includes('DITEMUKAN')
    ).length;
    const huntingActive = scoped.filter((r) => r.isHunted).length;
    const hoRows = scoped.filter((r) => r.recordType === 'HO');
    const hoBelum = hoRows.filter((r) => !r.isHunted).length;
    const hoFound = hoRows.filter((r) =>
      ['DITEMUKAN', 'SUDAH DIBELI', 'BARANG DATANG', 'DONE'].includes(r.statusPr)
    ).length;
    const tindakLanjutCount = scoped.filter((r) => Boolean(r.tindakLanjutPurchasing)).length;
    return {
      outstanding:
        picFilter === 'ALL' && liveSheet.bannerStats.outstanding !== undefined
          ? liveSheet.bannerStats.outstanding
          : scoped.length,
      belumPlan:
        picFilter === 'ALL' && liveSheet.bannerStats.belumPlan !== undefined
          ? liveSheet.bannerStats.belumPlan
          : belumPlan,
      ditemukan:
        picFilter === 'ALL' && liveSheet.bannerStats.ditemukan !== undefined
          ? liveSheet.bannerStats.ditemukan
          : ditemukan,
      terlambat:
        picFilter === 'ALL' && liveSheet.bannerStats.terlambat !== undefined
          ? liveSheet.bannerStats.terlambat
          : liveSheet.bannerStats.targetLewat ?? 0,
      hoOutstanding:
        picFilter === 'ALL' && liveSheet.bannerStats.hoOutstanding !== undefined
          ? liveSheet.bannerStats.hoOutstanding
          : hoRows.length,
      hoBelumPlan:
        picFilter === 'ALL' && liveSheet.bannerStats.hoBelumPlan !== undefined
          ? liveSheet.bannerStats.hoBelumPlan
          : hoBelum,
      hoDitemukan:
        picFilter === 'ALL' && liveSheet.bannerStats.hoDitemukan !== undefined
          ? liveSheet.bannerStats.hoDitemukan
          : hoFound,
      huntingHariIni: liveSheet.bannerStats.huntingHariIni ?? huntingActive,
      targetHariIni: liveSheet.bannerStats.targetHariIni ?? 0,
      targetLewat: liveSheet.bannerStats.targetLewat ?? 0,
      tindakLanjut: liveSheet.bannerStats.tindakLanjut ?? tindakLanjutCount,
      etaLewat: liveSheet.bannerStats.etaLewat ?? 0,
      etaHariIni: liveSheet.bannerStats.etaHariIni ?? 0,
      dateLabel: liveSheet.bannerStats.dateLabel || snapshot.reportDate,
    };
  }, [isLiveSheetMode, liveSheet, picFilter, snapshot.reportDate]);

  const bannerPrOut =
    liveStats?.outstanding ??
    (selectedPicRecap ? selectedPicRecap.outstanding : snapshot.prSummary.outstanding);
  const bannerPrBelumPlan =
    liveStats?.belumPlan ??
    (selectedPicRecap ? selectedPicRecap.belumPlan : snapshot.prSummary.belumAdaPlan);
  const bannerPrDitemukan =
    liveStats?.ditemukan ??
    (selectedPicRecap
      ? selectedPicRecap.ditemukan
      : snapshot.picPr.reduce((s, p) => s + p.ditemukan, 0));
  const bannerPrTerlambat =
    liveStats?.terlambat ?? snapshot.prSummary.etaTerlambat;
  const bannerHoOut =
    liveStats?.hoOutstanding ??
    (selectedPicHoRecap ? selectedPicHoRecap.outstanding : snapshot.hoSummary.outstanding);
  const bannerHoBelumPlan =
    liveStats?.hoBelumPlan ??
    (selectedPicHoRecap ? selectedPicHoRecap.outstanding - selectedPicHoRecap.onProgress : snapshot.hoSummary.belumStatus);
  const bannerHoDitemukan =
    liveStats?.hoDitemukan ?? 0;

  const huntedCount = workingRows.filter((r) => r.isHunted).length;
  const notHuntedCount = workingRows.filter((r) => !r.isHunted).length;
  const foundCount = workingRows.filter(
    (r) =>
      ['DITEMUKAN', 'SUDAH DIBELI', 'BARANG DATANG', 'DONE'].includes(r.statusPr) ||
      r.lokalH.includes('DITEMUKAN') ||
      r.onlineH.includes('DITEMUKAN') ||
      r.lnH.includes('DITEMUKAN')
  ).length;

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workingRows.filter((it) => {
      if (filterMode === 'HUNTED' && !it.isHunted) return false;
      if (filterMode === 'NOT_HUNTED' && it.isHunted) return false;
      if (
        filterMode === 'FOUND_BOUGHT' &&
        !['DITEMUKAN', 'SUDAH DIBELI', 'BARANG DATANG', 'DONE'].includes(it.statusPr) &&
        !it.lokalH.includes('DITEMUKAN') &&
        !it.onlineH.includes('DITEMUKAN') &&
        !it.lnH.includes('DITEMUKAN')
      ) {
        return false;
      }
      if (filterMode === 'PR' && it.recordType !== 'PR') return false;
      if (filterMode === 'HO' && it.recordType !== 'HO') return false;
      if (picFilter !== 'ALL' && it.pic !== picFilter) return false;
      if (q) {
        const hay = `${it.refCode} ${it.unit} ${it.division} ${it.itemName} ${it.statusPr} ${it.pic} ${it.supplier} ${it.notes} ${asSheetField(it, 'tahapHuntingLabel')} ${asSheetField(it, 'tindakLanjutPurchasing')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workingRows, filterMode, picFilter, query]);

  const displayedRows = filteredRows.slice(0, visibleLimit);

  const handleSeedFromScreenshot = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const count = await onBatchImport(SCREENSHOT_PR_ROWS);
      setNotice(
        `${count} baris PR berhasil disimpan ke Cloud Firestore dan kini bisa diedit langsung.`
      );
    } finally {
      setBusy(false);
    }
  };

  const guardPreviewWrite = async (fn: () => Promise<void>) => {
    if (isPreviewMode) {
      setNotice(
        'Hubungkan Google Sheets di atas atau klik "Simpan 16 Data ke Cloud" terlebih dahulu agar perubahan dapat tersimpan.'
      );
      return;
    }
    await fn();
  };

  const queueSheetPatch = (
    item: SheetRowItem,
    updates: Array<{ colIndex: number; value: string; field: string; oldValue: string }>
  ) => {
    if (!liveSheet || !sheetMetadata) return;
    const valid = updates.filter((u) => u.colIndex >= 0 && u.value !== u.oldValue);
    if (valid.length === 0) {
      setNotice('Kolom tersebut tidak ditemukan pada header tab spreadsheet ini.');
      return;
    }
    const changes: SheetPendingChange[] = valid.map((u) => ({
      field: u.field,
      oldValue: u.oldValue,
      newValue: u.value,
    }));
    setPendingAction({
      kind: 'update',
      spreadsheetTitle: sheetMetadata.title,
      sheetTitle: activeSheetTitle,
      rowNumber: item.sheetRowNumber,
      refCode: item.refCode,
      changes,
      execute: async () => {
        await onWriteSheetCells(
          item.sheetRowNumber,
          valid.map((u) => ({ colIndex: u.colIndex, value: u.value }))
        );
        setNotice(`Baris ${item.refCode} (baris ${item.sheetRowNumber}) berhasil diperbarui di Google Sheets.`);
      },
    });
  };

  const handleInlineCheck = async (
    item: HuntingItem,
    group: 'lokalH' | 'onlineH' | 'lnH',
    idx: number,
    value: HuntingCheckStatus
  ) => {
    if (isLiveSheetMode && liveSheet && isSheetRow(item)) {
      const colIndex = liveSheet.columnMap[group][idx];
      const groupLabel = group === 'lokalH' ? 'LOKAL' : group === 'onlineH' ? 'ONLINE' : 'LN';
      queueSheetPatch(item, [
        {
          colIndex,
          value,
          field: `${groupLabel} · H${idx + 1}`,
          oldValue: item[group][idx] ?? '',
        },
      ]);
      return;
    }
    await guardPreviewWrite(async () => {
      const next = toInput(item);
      next[group] = [...next[group]];
      next[group][idx] = value;
      await onUpdateItem(item.id, next);
    });
  };

  const handleInlineField = async (
    item: HuntingItem,
    patch: Partial<HuntingItemInput>
  ) => {
    if (isLiveSheetMode && liveSheet && isSheetRow(item)) {
      const cm = liveSheet.columnMap;
      const updates: Array<{ colIndex: number; value: string; field: string; oldValue: string }> = [];
      if (patch.statusPr !== undefined) {
        updates.push({ colIndex: cm.statusPr, value: patch.statusPr, field: 'STATUS PR', oldValue: item.statusPr });
      }
      if (patch.pic !== undefined) {
        updates.push({ colIndex: cm.pic, value: patch.pic, field: 'PIC PURCHASING', oldValue: item.pic });
      }
      if (patch.startHuntingDate !== undefined) {
        updates.push({
          colIndex: cm.startHuntingDate,
          value: patch.startHuntingDate ? isoToSheetDate(patch.startHuntingDate) : '',
          field: 'MULAI HUNTING',
          oldValue: item.startHuntingDate ? isoToSheetDate(item.startHuntingDate) : '',
        });
      }
      if (patch.targetLocalOnline !== undefined) {
        updates.push({
          colIndex: cm.targetLocalOnline,
          value: patch.targetLocalOnline ? isoToSheetDate(patch.targetLocalOnline) : '',
          field: 'TARGET LOKAL & ONL',
          oldValue: item.targetLocalOnline ? isoToSheetDate(item.targetLocalOnline) : '',
        });
      }
      if (patch.targetLn !== undefined) {
        updates.push({
          colIndex: cm.targetLn,
          value: patch.targetLn ? isoToSheetDate(patch.targetLn) : '',
          field: 'TARGET LN',
          oldValue: item.targetLn ? isoToSheetDate(item.targetLn) : '',
        });
      }
      queueSheetPatch(item, updates);
      return;
    }
    await guardPreviewWrite(async () => {
      await onUpdateItem(item.id, { ...toInput(item), ...patch });
    });
  };

  const handleModalSubmit = async (payload: HuntingItemInput) => {
    if (isLiveSheetMode && liveSheet && sheetMetadata) {
      if (editingItem && isSheetRow(editingItem)) {
        const cm = liveSheet.columnMap;
        const candidates = [
          { colIndex: cm.refCode, value: payload.refCode, field: 'ID PR', oldValue: editingItem.refCode },
          {
            colIndex: cm.dateIn,
            value: payload.dateIn ? isoToSheetDate(payload.dateIn) : '',
            field: 'TGL MASUK',
            oldValue: editingItem.dateIn ? isoToSheetDate(editingItem.dateIn) : '',
          },
          { colIndex: cm.unit, value: payload.unit, field: 'UNIT', oldValue: editingItem.unit },
          { colIndex: cm.division, value: payload.division, field: 'DIVISI', oldValue: editingItem.division },
          { colIndex: cm.itemName, value: payload.itemName, field: 'NAMA PART', oldValue: editingItem.itemName },
          { colIndex: cm.statusPr, value: payload.statusPr, field: 'STATUS PR', oldValue: editingItem.statusPr },
          { colIndex: cm.qtyText, value: payload.qtyText, field: 'QTY ITEM', oldValue: editingItem.qtyText },
          { colIndex: cm.pic, value: payload.pic, field: 'PIC', oldValue: editingItem.pic },
          {
            colIndex: cm.startHuntingDate,
            value: payload.startHuntingDate ? isoToSheetDate(payload.startHuntingDate) : '',
            field: 'MULAI HUNTING',
            oldValue: editingItem.startHuntingDate ? isoToSheetDate(editingItem.startHuntingDate) : '',
          },
          {
            colIndex: cm.targetLocalOnline,
            value: payload.targetLocalOnline ? isoToSheetDate(payload.targetLocalOnline) : '',
            field: 'TARGET LOKAL & ONL',
            oldValue: editingItem.targetLocalOnline ? isoToSheetDate(editingItem.targetLocalOnline) : '',
          },
          {
            colIndex: cm.targetLn,
            value: payload.targetLn ? isoToSheetDate(payload.targetLn) : '',
            field: 'TARGET LN',
            oldValue: editingItem.targetLn ? isoToSheetDate(editingItem.targetLn) : '',
          },
          { colIndex: cm.supplier, value: payload.supplier, field: 'SUPPLIER', oldValue: editingItem.supplier },
          { colIndex: cm.notes, value: payload.notes, field: 'CATATAN', oldValue: editingItem.notes },
        ];
        setFormOpen(false);
        setEditingItem(null);
        queueSheetPatch(editingItem, candidates);
        return;
      }

      const changes: SheetPendingChange[] = [
        { field: 'ID PR', oldValue: '', newValue: payload.refCode },
        { field: 'UNIT', oldValue: '', newValue: payload.unit },
        { field: 'NAMA PART', oldValue: '', newValue: payload.itemName },
        { field: 'QTY ITEM', oldValue: '', newValue: payload.qtyText },
        { field: 'STATUS PR', oldValue: '', newValue: payload.statusPr },
        { field: 'PIC PURCHASING', oldValue: '', newValue: payload.pic },
      ];
      setFormOpen(false);
      setEditingItem(null);
      setPendingAction({
        kind: 'append',
        spreadsheetTitle: sheetMetadata.title,
        sheetTitle: activeSheetTitle,
        refCode: payload.refCode,
        changes,
        execute: async () => {
          await onAppendSheetRow(payload);
          setNotice(`Baris baru ${payload.refCode} berhasil ditambahkan ke Google Sheets.`);
        },
      });
      return;
    }

    if (editingItem) {
      await onUpdateItem(editingItem.id, payload);
    } else {
      await onCreateItem(payload);
    }
    setFormOpen(false);
    setEditingItem(null);
  };

  const handleConfirmPending = async () => {
    if (!pendingAction) return;
    setConfirmBusy(true);
    try {
      await pendingAction.execute();
      setPendingAction(null);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menulis perubahan ke Google Sheets.');
      setPendingAction(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const trendSnapshotPoints = useMemo<TrendSeriesPoint[]>(() => {
    return [...snapshots]
      .sort((a, b) => (a.reportIsoDate || '').localeCompare(b.reportIsoDate || ''))
      .map((s) => ({
        label: s.reportDate || s.reportIsoDate || 'Snapshot',
        primary: s.prSummary.outstanding,
        secondary: s.prSummary.belumAdaPlan,
        tertiary: s.hoSummary.outstanding,
      }));
  }, [snapshots]);

  const trendRowTimelinePoints = useMemo<TrendSeriesPoint[]>(() => {
    const bucket = new Map<string, { sortKey: string; primary: number; secondary: number; tertiary: number }>();
    workingRows.forEach((row) => {
      const rawDate = row.dateIn || row.startHuntingDate;
      if (!rawDate || !/^\d{4}-\d{2}-\d{2}/.test(rawDate)) return;
      const key = rawDate.slice(0, 10);
      const existing = bucket.get(key) ?? { sortKey: key, primary: 0, secondary: 0, tertiary: 0 };
      existing.primary += 1;
      if (row.isHunted) existing.secondary += 1;
      const isDoneOrFound =
        ['DITEMUKAN', 'SUDAH DIBELI', 'BARANG DATANG', 'DONE'].includes(row.statusPr) ||
        row.lokalH.includes('DITEMUKAN') ||
        row.onlineH.includes('DITEMUKAN') ||
        row.lnH.includes('DITEMUKAN');
      if (isDoneOrFound) existing.tertiary += 1;
      bucket.set(key, existing);
    });

    const sortedDays = Array.from(bucket.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    // If many distinct days, group cleanly by month (YYYY-MM) so the curve is smooth and readable
    if (sortedDays.length > 18) {
      const monthly = new Map<string, { sortKey: string; primary: number; secondary: number; tertiary: number }>();
      sortedDays.forEach((d) => {
        const mk = d.sortKey.slice(0, 7);
        const existing = monthly.get(mk) ?? { sortKey: mk, primary: 0, secondary: 0, tertiary: 0 };
        existing.primary += d.primary;
        existing.secondary += d.secondary;
        existing.tertiary += d.tertiary;
        monthly.set(mk, existing);
      });
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      return Array.from(monthly.values())
        .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
        .map((m) => {
          const [y, mo] = m.sortKey.split('-');
          const label = `${monthNames[Math.max(0, Number(mo) - 1)] ?? mo} ${y.slice(2)}`;
          return { label, primary: m.primary, secondary: m.secondary, tertiary: m.tertiary };
        });
    }

    return sortedDays.map((d) => {
      const [, mo, da] = d.sortKey.split('-');
      return {
        label: `${da}/${mo}`,
        primary: d.primary,
        secondary: d.secondary,
        tertiary: d.tertiary,
      };
    });
  }, [workingRows]);

  const dense = viewMode === 'sheet';

  return (
    <div className="space-y-4">
      {/* Direct Google Sheets Live Connection Panel */}
      <SheetConnectPanel
        hasToken={hasSheetsToken}
        connecting={connectingSheets}
        loadingFiles={loadingDriveFiles}
        loadingSheet={loadingSheet}
        error={sheetsError}
        driveFiles={driveFiles}
        metadata={sheetMetadata}
        activeSheetTitle={activeSheetTitle}
        lastSyncedAt={liveSheet?.fetchedAt ?? null}
        rowCount={liveSheet?.rows.length ?? 0}
        onConnectAuth={onConnectSheetsAuth}
        onSearchDrive={onSearchDriveFiles}
        onSelectSpreadsheet={onSelectSpreadsheet}
        onSelectTab={onSelectSheetTab}
        onRefresh={onRefreshSheet}
        onDisconnect={onDisconnectSheets}
      />

      {/* Executive SM Control Header (Balanced Horizontal Layout + Dual PR/HO Visual Panels) */}
      <section className="rounded-2xl glass-panel-strong overflow-hidden border border-white/18 shadow-2xl">
        {/* Top Row: SM Emblem + Title + Actions */}
        <div className="flex flex-col gap-4 border-b border-white/14 bg-gradient-to-r from-[#12100C]/90 via-[#0B0F17]/82 to-[#090C11]/78 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-[#E59A3C]/65 bg-gradient-to-br from-[#231B10] to-[#0E0D0B] shadow-[0_0_20px_rgba(229,154,60,0.22)]">
              <span className="font-display text-3xl font-bold tracking-wider text-[#F5B763] leading-none">
                SM
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold tracking-[0.08em] text-[#F5B763]">
                <span>{isLiveSheetMode ? activeSheetTitle : 'CONTROL SHEET'}</span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span className="text-[#CBD5E1] font-mono font-medium">
                  {liveStats?.dateLabel || snapshot.reportDate}
                </span>
              </div>
              <h1 className="mt-0.5 text-lg sm:text-xl font-bold tracking-tight text-white leading-snug break-words">
                {isLiveSheetMode && liveSheet.bannerStats.title
                  ? liveSheet.bannerStats.title
                  : `CONTROL PR OUTSTANDING PURCHASING · ${isLiveSheetMode ? activeSheetTitle : picFilter === 'ALL' ? 'ALL PIC' : picFilter}`}
              </h1>
              <p className="mt-0.5 text-xs text-[#E2E8F0]">
                {isLiveSheetMode
                  ? `Sumber langsung Google Sheets · ${formatNum(liveSheet.rows.length)} baris aktif`
                  : isPreviewMode
                    ? 'Pratinjau 16 baris DWIKI · Hubungkan Google Sheets untuk seluruh data'
                    : `Data Cloud Firestore · ${formatNum(workingRows.length)} baris tersimpan`}
              </p>
            </div>
          </div>

        </div>

        {/* Middle Row: Balanced Split Panels (PR 4 KPIs + HO 3 KPIs with mini proportion bars) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-white/14 glass-sub">
          {/* PR Control Group (4 symmetric tiles) */}
          <div className="xl:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-[0.1em] text-[#FCD34D]">
                RINGKASAN PR PURCHASING
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[#CBD5E1]">
                Sudah berencana{' '}
                <strong className="text-white">
                  {bannerPrOut > 0
                    ? `${Math.max(0, Math.min(100, ((bannerPrOut - bannerPrBelumPlan) / bannerPrOut) * 100)).toFixed(0)}%`
                    : '0%'}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <BannerCounter label="PR Outstanding" value={bannerPrOut} tone="amber" sub="Aktif" />
              <BannerCounter label="PR Belum Plan" value={bannerPrBelumPlan} tone="gold" sub="Perlu plan" />
              <BannerCounter label="PR Ditemukan" value={bannerPrDitemukan} tone="green" pad sub="Siap proses" />
              <BannerCounter label="PR Terlambat" value={bannerPrTerlambat} tone="red" sub="Lewat target" />
            </div>
            {/* PR Visual Bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10 flex">
              <div
                className="h-full bg-gradient-to-r from-[#059669] to-[#34D399] transition-all duration-500"
                style={{ width: `${Math.min(100, (bannerPrDitemukan / Math.max(1, bannerPrOut)) * 100)}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-all duration-500"
                style={{
                  width: `${Math.min(100, (Math.max(0, bannerPrOut - bannerPrBelumPlan - bannerPrDitemukan) / Math.max(1, bannerPrOut)) * 100)}%`,
                }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#D97706] to-[#FBBF24] transition-all duration-500"
                style={{ width: `${Math.min(100, (bannerPrBelumPlan / Math.max(1, bannerPrOut)) * 100)}%` }}
              />
            </div>
          </div>

          {/* HO Control Group (3 symmetric tiles) */}
          <div className="xl:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-[0.1em] text-[#93C5FD]">
                RINGKASAN HUNTING ORDER (HO)
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[#CBD5E1]">
                Sudah berencana{' '}
                <strong className="text-white">
                  {bannerHoOut > 0
                    ? `${Math.max(0, Math.min(100, ((bannerHoOut - bannerHoBelumPlan) / bannerHoOut) * 100)).toFixed(0)}%`
                    : '0%'}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <BannerCounter label="HO Outstanding" value={bannerHoOut} tone="neutral" sub="Aktif" />
              <BannerCounter label="HO Belum Plan" value={bannerHoBelumPlan} tone="gold" sub="Perlu plan" />
              <BannerCounter label="HO Ditemukan" value={bannerHoDitemukan} tone="green" pad sub="Siap proses" />
            </div>
            {/* HO Visual Bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10 flex">
              <div
                className="h-full bg-gradient-to-r from-[#059669] to-[#34D399] transition-all duration-500"
                style={{ width: `${Math.min(100, (bannerHoDitemukan / Math.max(1, bannerHoOut)) * 100)}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-all duration-500"
                style={{
                  width: `${Math.min(100, (Math.max(0, bannerHoOut - bannerHoBelumPlan - bannerHoDitemukan) / Math.max(1, bannerHoOut)) * 100)}%`,
                }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#D97706] to-[#FBBF24] transition-all duration-500"
                style={{ width: `${Math.min(100, (bannerHoBelumPlan / Math.max(1, bannerHoOut)) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Real Rising / Falling Progress Trend Chart */}
        <ProgressTrendChart
          snapshotPoints={trendSnapshotPoints}
          rowTimelinePoints={trendRowTimelinePoints}
        />

        {/* Bottom Row: Symmetric 7-Metric Telemetry Strip (Zero Orphan Wrap) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 divide-x divide-y lg:divide-y-0 divide-white/10 border-t border-white/14 bg-[#090C11]/72">
          {[
            { label: 'Belum Plan', val: bannerPrBelumPlan, cls: 'text-[#FCD34D]' },
            { label: 'Hunting Hari Ini', val: liveStats?.huntingHariIni ?? huntedCount, cls: 'text-[#93C5FD]' },
            { label: 'Target Hari Ini', val: liveStats?.targetHariIni ?? 0, cls: 'text-white' },
            { label: 'Target Lewat', val: liveStats?.targetLewat ?? 0, cls: (liveStats?.targetLewat ?? 0) > 0 ? 'text-[#FCA5A5]' : 'text-[#CBD5E1]' },
            { label: 'Tindak Lanjut', val: liveStats?.tindakLanjut ?? 0, cls: 'text-[#FDE68A]' },
            { label: 'ETA Lewat', val: liveStats?.etaLewat ?? 0, cls: (liveStats?.etaLewat ?? 0) > 0 ? 'text-[#FCA5A5]' : 'text-[#CBD5E1]' },
            { label: 'ETA H-1 / Hari Ini', val: liveStats?.etaHariIni ?? 0, cls: 'text-[#6EE7B7]' },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
              <span className="text-[11px] font-medium text-[#CBD5E1] leading-tight whitespace-nowrap truncate">
                {stat.label}
              </span>
              <span className={`font-mono text-sm font-bold tabular-nums shrink-0 ${stat.cls}`}>
                {formatNum(stat.val)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {isPreviewMode && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#E59A3C]/40 bg-[#E59A3C]/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#F4F5F7] leading-relaxed">
            Klik <span className="font-semibold text-[#E59A3C]">Hubungkan Google Sheets</span> di atas untuk langsung menarik seluruh tab asli dari spreadsheet <span className="font-mono">DASHBOARD CONTROL PURCHASING 3</span> (<span className="font-mono">HUNTING MAHEN</span>, <span className="font-mono">DWIKI</span>, <span className="font-mono">IQBAL</span>, <span className="font-mono">DERI</span>, <span className="font-mono">BELUM PIC</span>).
          </p>
          <button
            disabled={busy}
            onClick={() => void handleSeedFromScreenshot()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E59A3C] px-3.5 py-1.5 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CloudUpload className="h-3.5 w-3.5" />
            {busy ? 'Menyimpan...' : 'Simpan 16 Data Contoh'}
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E59A3C]/35 bg-[#121720] px-4 py-2 text-xs text-[#E59A3C]">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} aria-label="Tutup pemberitahuan" className="text-[#9CA3AF] hover:text-[#F4F5F7] cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Refined Glass Toolbar: Filters + Search + View Density */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg glass-panel p-1">
          {[
            { id: 'ALL', label: `Semua (${workingRows.length})` },
            { id: 'HUNTED', label: `Dihunting (${huntedCount})` },
            { id: 'NOT_HUNTED', label: `Belum Plan (${notHuntedCount})` },
            { id: 'FOUND_BOUGHT', label: `Ditemukan (${foundCount})` },
            { id: 'PR', label: 'PR' },
            { id: 'HO', label: 'HO' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setFilterMode(tab.id as DetailFilterMode);
                setVisibleLimit(ROW_PAGE_SIZE);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === tab.id
                  ? 'bg-[#E59A3C] text-[#090C11] font-bold'
                  : 'text-[#E2E8F0] hover:bg-white/10 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#CBD5E1]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(ROW_PAGE_SIZE);
              }}
              placeholder="Cari ID PR, unit, part, tahap..."
              className="w-full rounded-lg border border-white/20 bg-[#090C11]/75 backdrop-blur-md py-2 pl-9 pr-3 text-[13px] text-white placeholder:text-[#94A3B8] transition-colors focus:border-[#E59A3C] focus:outline-none"
            />
          </div>
          <select
            value={picFilter}
            onChange={(e) => {
              setPicFilter(e.target.value);
              setVisibleLimit(ROW_PAGE_SIZE);
            }}
            className="rounded-lg border border-white/20 bg-[#090C11]/75 backdrop-blur-md px-3 py-2 text-[13px] font-medium text-white transition-colors focus:border-[#E59A3C] focus:outline-none cursor-pointer"
          >
            <option value="ALL" className="bg-[#0B0F17]">Semua PIC</option>
            {picOptions.map((p) => (
              <option key={p} value={p} className="bg-[#0B0F17]">
                {p}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded-lg glass-panel p-1 shrink-0">
            {[
              { id: 'sheet', label: 'Sheet Padat' },
              { id: 'comfort', label: 'Nyaman' },
              { id: 'compact', label: 'Kartu' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id as 'sheet' | 'comfort' | 'compact')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === m.id
                    ? 'bg-[#E59A3C]/25 text-[#FDE68A] font-bold'
                    : 'text-[#E2E8F0] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Sheet Matrix OR Card View + Bottom Sheet Tab Bar */}
      <section className="rounded-xl glass-panel-strong overflow-hidden">
        {(loading && items.length === 0 && !isLiveSheetMode) || (loadingSheet && !isLiveSheetMode) ? (
          <div className="p-10 text-center text-sm text-[#E2E8F0]">Memuat baris data...</div>
        ) : viewMode === 'compact' ? (
          <div className="divide-y divide-[#1F2633]">
            {displayedRows.map((it) => {
              const ageRaw = asSheetField(it, 'ageDaysRaw');
              const age = ageRaw || String(computeAgeDays(it.dateIn, snapshot.reportIsoDate || '2026-12-25') ?? '—');
              const tahap = asSheetField(it, 'tahapHuntingLabel');
              const notif = asSheetField(it, 'notifikasiKontrolWaktu');
              const kadiv = asSheetField(it, 'kepalaDivisi');
              const kpro = asSheetField(it, 'kepalaProyek');
              return (
                <div key={it.id} className="p-4 hover:bg-[#171E2A] transition-colors">
                  <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        <span className="font-mono font-bold text-[#E59A3C]">{it.refCode}</span>
                        <span className="font-mono text-[#9CA3AF]">Masuk {formatShortIdDate(it.dateIn)} ({age} hr)</span>
                        <span className="text-[#93C5FD] font-medium">{it.statusPr}</span>
                        <span className="text-[#F4F5F7] font-semibold">PIC: {it.pic}</span>
                      </div>
                      <p className="text-sm font-semibold text-[#F4F5F7] break-words">
                        {it.itemName} <span className="font-mono text-xs text-[#E59A3C] ml-2">{it.qtyText}</span>
                      </p>
                      <p className="text-xs text-[#CBD5E1] break-words">
                        {it.unit}{it.division ? ` · ${it.division}` : ''}
                      </p>
                      {(tahap || notif || kadiv || kpro) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-bold">
                          {tahap && <span className="rounded bg-[#B87A14] px-2 py-0.5 text-[#0A0D12]">{tahap}</span>}
                          {notif && <span className="rounded bg-[#C98B1E] px-2 py-0.5 text-[#0A0D12]">{notif}</span>}
                          {kadiv && <span className="rounded bg-[#9E670E] px-2 py-0.5 text-[#F4F5F7]">Kadiv: {kadiv}</span>}
                          {kpro && <span className="rounded bg-[#9E670E] px-2 py-0.5 text-[#F4F5F7]">Kpro: {kpro}</span>}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewMode('sheet')}
                        className="rounded border border-[#2C3444] bg-[#0A0D12] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:border-[#E59A3C] hover:text-[#E59A3C] cursor-pointer"
                      >
                        Lihat di Sheet
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isPreviewMode) {
                            setNotice('Hubungkan Google Sheets terlebih dahulu untuk mengedit baris.');
                            return;
                          }
                          setEditingItem(it);
                          setFormOpen(true);
                        }}
                        aria-label={`Edit ${it.refCode}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#2C3444] bg-[#0A0D12] text-[#9CA3AF] hover:border-[#E59A3C] hover:text-[#E59A3C] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/14 bg-[#090C11]/60 px-4 py-2 text-xs text-[#E2E8F0]">
              <span>
                10 Grup Kolom · <strong className="font-mono tabular-nums text-white">{filteredRows.length}</strong> baris ditampilkan
              </span>
              <span className="text-[#FDE68A] font-medium">
                Geser horizontal untuk Persamaan, Delegasi, Pembelian/ETA & Kontrol Status →
              </span>
            </div>
            <div className="overflow-x-auto w-full">
              <table
                className={`w-max min-w-full border-collapse ${
                  dense ? 'text-[11.5px]' : 'text-[13px]'
                }`}
              >
                <thead>
                  {/* Row 4: Refined Executive Group Header Bands */}
                  <tr className="border-b border-[#263144] text-[10px] font-semibold tracking-[0.08em]">
                    <th colSpan={3} className="bg-[#161410] text-[#E5A24C] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      IDENTITAS PR
                    </th>
                    <th colSpan={6} className="bg-[#121824] text-[#CBD5E1] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      IDENTITAS PART
                    </th>
                    <th colSpan={3} className="bg-[#101A28] text-[#93C5FD] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      PLAN & TARGET
                    </th>
                    <th colSpan={3} className="bg-[#1D1217] text-[#FCA5A5] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      LOKAL
                    </th>
                    <th colSpan={3} className="bg-[#101B29] text-[#7DD3FC] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      ONLINE
                    </th>
                    <th colSpan={6} className="bg-[#171326] text-[#C4B5FD] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      LUAR NEGERI
                    </th>
                    <th colSpan={2} className="bg-[#19170F] text-[#FCD34D] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      PERSAMAAN
                    </th>
                    <th colSpan={2} className="bg-[#0F1E20] text-[#5EEAD4] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      DELEGASI
                    </th>
                    <th colSpan={4} className="bg-[#0F1E17] text-[#6EE7B7] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      PEMBELIAN & ETA
                    </th>
                    <th colSpan={4} className="bg-[#2B1D08] text-[#FBBF24] border-r border-[#263144] px-2.5 py-2 text-center whitespace-nowrap">
                      KONTROL STATUS
                    </th>
                    <th className="bg-[#0A0E14] text-[#94A3B8] px-2.5 py-2 text-center whitespace-nowrap">
                      AKSI
                    </th>
                  </tr>

                  {/* Row 5: High-Contrast Column Headers */}
                  <tr className="border-b border-white/16 bg-[#090C11]/75 text-[11px] font-semibold text-[#F1F5F9]">
                    <th className={`sticky left-0 z-20 bg-[#090C11]/95 sticky-col-shadow border-r border-white/15 px-2.5 py-2.5 text-left whitespace-nowrap text-white ${dense ? 'min-w-[104px]' : 'min-w-[126px]'}`}>
                      ID PR
                    </th>
                    <th className={`border-r border-[#1A2230] px-2 py-2 text-center whitespace-nowrap ${dense ? 'min-w-[78px]' : 'min-w-[96px]'}`}>
                      TGL PR MASUK
                    </th>
                    <th className={`border-r border-[#263144] px-2.5 py-2 text-left whitespace-nowrap ${dense ? 'min-w-[130px]' : 'min-w-[175px]'}`}>
                      UNIT
                    </th>
                    <th className={`border-r border-[#222938] px-2 py-1.5 text-left whitespace-nowrap ${dense ? 'min-w-[92px]' : 'min-w-[124px]'}`}>
                      DIVISI
                    </th>
                    <th className={`border-r border-[#222938] px-2 py-1.5 text-left whitespace-nowrap ${dense ? 'min-w-[130px]' : 'min-w-[190px]'}`}>
                      NAMA PART
                    </th>
                    <th className={`border-r border-[#222938] px-2 py-1.5 text-center whitespace-nowrap ${dense ? 'min-w-[116px]' : 'min-w-[158px]'}`}>
                      STATUS PR
                    </th>
                    <th className="border-r border-[#222938] px-1.5 py-1.5 text-center min-w-[62px] whitespace-nowrap">
                      QTY ITEM
                    </th>
                    <th className="border-r border-[#222938] px-1.5 py-1.5 text-center min-w-[54px] whitespace-nowrap">
                      UMUR
                    </th>
                    <th className={`border-r border-[#374151] px-2 py-1.5 text-center whitespace-nowrap ${dense ? 'min-w-[76px]' : 'min-w-[110px]'}`}>
                      PIC PURCHASING
                    </th>
                    <th className={`border-r border-[#222938] px-1.5 py-1.5 text-center whitespace-nowrap ${dense ? 'min-w-[104px]' : 'min-w-[136px]'}`}>
                      MULAI HUNTING
                    </th>
                    <th className={`border-r border-[#222938] px-1.5 py-1.5 text-center whitespace-nowrap ${dense ? 'min-w-[104px]' : 'min-w-[140px]'}`}>
                      TARGET LOKAL & ONL
                    </th>
                    <th className={`border-r border-[#374151] px-1.5 py-1.5 text-center whitespace-nowrap ${dense ? 'min-w-[104px]' : 'min-w-[136px]'}`}>
                      TARGET LN
                    </th>
                    {['H1', 'H2', 'H3'].map((h) => (
                      <th key={`lh-${h}`} className={`border-r border-[#222938] px-1 py-1.5 text-center whitespace-nowrap ${dense ? 'min-w-[78px]' : 'min-w-[132px]'}`}>
                        LOKAL · {h}
                      </th>
                    ))}
                    {['H1', 'H2', 'H3'].map((h) => (
                      <th key={`oh-${h}`} className={`border-r border-[#222938] px-1 py-1.5 text-center whitespace-nowrap ${dense ? 'min-w-[78px]' : 'min-w-[132px]'}`}>
                        ONLINE · {h}
                      </th>
                    ))}
                    {['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].map((h) => (
                      <th key={`nh-${h}`} className={`border-r border-[#222938] px-1 py-1.5 text-center whitespace-nowrap ${dense ? 'min-w-[74px]' : 'min-w-[132px]'}`}>
                        LN · {h}
                      </th>
                    ))}
                    <th className="border-r border-[#222938] px-2 py-1.5 text-center min-w-[96px] whitespace-nowrap">
                      PERSAMAAN PART
                    </th>
                    <th className="border-r border-[#374151] px-2 py-1.5 text-center min-w-[126px] whitespace-nowrap">
                      TINDAK LANJUT
                    </th>
                    <th className="border-r border-[#222938] px-2 py-1.5 text-center min-w-[92px] whitespace-nowrap">
                      TGL DELEGASI
                    </th>
                    <th className="border-r border-[#374151] px-2 py-1.5 text-center min-w-[92px] whitespace-nowrap">
                      SELESAI DELEGASI
                    </th>
                    <th className="border-r border-[#222938] px-2 py-1.5 text-center min-w-[88px] whitespace-nowrap">
                      TGL BELI
                    </th>
                    <th className="border-r border-[#222938] px-2 py-1.5 text-center min-w-[88px] whitespace-nowrap">
                      ESTIMASI ETA
                    </th>
                    <th className="border-r border-[#222938] px-2 py-1.5 text-center min-w-[88px] whitespace-nowrap">
                      AKTUAL DATANG
                    </th>
                    <th className="border-r border-[#374151] px-2 py-1.5 text-left min-w-[128px] whitespace-nowrap">
                      SUPPLIER / CATATAN
                    </th>
                    <th className="border-r border-[#5E3E0B]/60 bg-[#3B2608] text-[#FCD34D] px-2.5 py-2 text-center min-w-[130px] whitespace-nowrap">
                      TAHAP HUNTING
                    </th>
                    <th className="border-r border-[#5E3E0B]/60 bg-[#3B2608] text-[#FCD34D] px-2.5 py-2 text-center min-w-[130px] whitespace-nowrap">
                      NOTIFIKASI / KONTROL
                    </th>
                    <th className="border-r border-[#5E3E0B]/60 bg-[#3B2608] text-[#FCD34D] px-2.5 py-2 text-center min-w-[88px] whitespace-nowrap">
                      KEPALA DIVISI
                    </th>
                    <th className="border-r border-[#263144] bg-[#3B2608] text-[#FCD34D] px-2.5 py-2 text-center min-w-[88px] whitespace-nowrap">
                      KEPALA PROYEK
                    </th>
                    <th className="px-2 py-2 text-center min-w-[56px] whitespace-nowrap">
                      EDIT
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {displayedRows.map((it) => {
                    const ageRaw = asSheetField(it, 'ageDaysRaw');
                    const age = ageRaw || String(computeAgeDays(it.dateIn, snapshot.reportIsoDate || '2026-12-25') ?? '—');
                    const statusOptions: string[] = (PR_STATUS_OPTIONS as readonly string[]).includes(it.statusPr)
                      ? [...PR_STATUS_OPTIONS]
                      : [it.statusPr, ...PR_STATUS_OPTIONS];
                    const persamaan = asSheetField(it, 'persamaanPart');
                    const tindak = asSheetField(it, 'tindakLanjutPurchasing');
                    const delStart = asSheetField(it, 'delegasiMulaiDate');
                    const delEnd = asSheetField(it, 'delegasiSelesaiDate');
                    const tglBeli = asSheetField(it, 'tanggalPembelian');
                    const estEta = asSheetField(it, 'estimasiKedatangan') || it.etaDate;
                    const actEta = asSheetField(it, 'aktualKedatangan');
                    const tahapLbl = asSheetField(it, 'tahapHuntingLabel') || (it.isHunted ? it.stage : '');
                    const notifLbl = asSheetField(it, 'notifikasiKontrolWaktu');
                    const kadiv = asSheetField(it, 'kepalaDivisi');
                    const kpro = asSheetField(it, 'kepalaProyek');
                    const py = dense ? 'py-1' : 'py-1.5';

                    return (
                      <tr key={it.id} className="group odd:bg-[#090D15]/78 even:bg-[#0E1420]/78 hover:bg-[#19243A]/90 transition-colors">
                        <td className={`sticky left-0 z-10 sticky-col-shadow bg-[#0A0E16]/95 group-even:bg-[#0E1420]/95 group-hover:bg-[#19243A] border-r border-white/15 px-2.5 ${py} font-mono font-bold text-[#F5B763] whitespace-nowrap transition-colors`}>
                          {it.refCode}
                        </td>
                        <td className={`border-r border-white/10 px-2 ${py} text-center font-mono tabular-nums text-[#F1F5F9] whitespace-nowrap`}>
                          {formatShortIdDate(it.dateIn)}
                        </td>
                        <td className={`border-r border-white/15 px-2.5 ${py} font-semibold text-white leading-tight`}>
                          {it.unit}
                        </td>
                        <td className={`border-r border-[#222938] px-2 ${py} text-[#CBD5E1] leading-tight`}>
                          {it.division || '—'}
                        </td>
                        <td className={`border-r border-[#222938] px-2 ${py} font-semibold text-[#F4F5F7] leading-tight`}>
                          {it.itemName}
                        </td>
                        <td className={`border-r border-[#222938] px-1 ${py}`}>
                          <select
                            value={it.statusPr}
                            onChange={(e) => void handleInlineField(it, { statusPr: e.target.value })}
                            aria-label={`Status PR ${it.refCode}`}
                            className={`w-full rounded border border-[#283142] bg-[#0A0D12] px-1 ${dense ? 'py-0.5 text-[9.5px]' : 'py-1 text-[11px]'} font-medium text-[#93C5FD] focus:border-[#E59A3C] focus:outline-none cursor-pointer`}
                          >
                            {statusOptions.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        </td>
                        <td className={`border-r border-[#222938] px-1.5 ${py} text-center font-mono tabular-nums text-[#F4F5F7] whitespace-nowrap`}>
                          {it.qtyText}
                        </td>
                        <td className={`border-r border-[#222938] px-1.5 ${py} text-center font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap`}>
                          {age}
                        </td>
                        <td className={`border-r border-[#374151] px-1 ${py}`}>
                          <select
                            value={it.pic}
                            onChange={(e) => void handleInlineField(it, { pic: e.target.value })}
                            aria-label={`PIC ${it.refCode}`}
                            className={`w-full rounded border border-[#283142] bg-[#0A0D12] px-1 ${dense ? 'py-0.5 text-[9.5px]' : 'py-1 text-[11px]'} font-semibold text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none cursor-pointer`}
                          >
                            {picOptions.map((p) => (
                              <option key={p} value={p}>{p}</option>
                            ))}
                          </select>
                        </td>
                        <td className={`border-r border-[#222938] px-1 ${py} text-center`}>
                          <input
                            type="date"
                            value={it.startHuntingDate}
                            onChange={(e) => void handleInlineField(it, { startHuntingDate: e.target.value })}
                            className={`w-full rounded border border-[#222938] bg-[#0A0D12] px-1 py-0.5 font-mono focus:border-[#E59A3C] focus:outline-none ${it.startHuntingDate ? 'text-[#E59A3C] font-semibold' : 'text-[#4B5563]'}`}
                          />
                        </td>
                        <td className={`border-r border-[#222938] px-1 ${py} text-center`}>
                          <input
                            type="date"
                            value={it.targetLocalOnline}
                            onChange={(e) => void handleInlineField(it, { targetLocalOnline: e.target.value })}
                            className={`w-full rounded border border-[#222938] bg-[#0A0D12] px-1 py-0.5 font-mono focus:border-[#E59A3C] focus:outline-none ${it.targetLocalOnline ? 'text-[#F59E0B] font-semibold' : 'text-[#4B5563]'}`}
                          />
                        </td>
                        <td className={`border-r border-[#374151] px-1 ${py} text-center`}>
                          <input
                            type="date"
                            value={it.targetLn}
                            onChange={(e) => void handleInlineField(it, { targetLn: e.target.value })}
                            className={`w-full rounded border border-[#222938] bg-[#0A0D12] px-1 py-0.5 font-mono focus:border-[#E59A3C] focus:outline-none ${it.targetLn ? 'text-[#E59A3C] font-semibold' : 'text-[#4B5563]'}`}
                          />
                        </td>
                        {[0, 1, 2].map((i) => {
                          const val = it.lokalH[i] ?? '';
                          return (
                            <td key={`l-${i}`} className={`border-r border-[#222938] p-0.5`}>
                              <select
                                value={val}
                                onChange={(e) => void handleInlineCheck(it, 'lokalH', i, e.target.value as HuntingCheckStatus)}
                                aria-label={`Lokal H${i + 1} ${it.refCode}`}
                                className={`w-full rounded border px-1 py-0.5 font-semibold focus:outline-none cursor-pointer ${CHECK_CLASS[val]}`}
                              >
                                {HUNTING_CHECK_OPTIONS.map((opt) => (
                                  <option key={opt || 'e'} value={opt} className="bg-[#0A0D12] text-[#F4F5F7]">
                                    {opt || '—'}
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        })}
                        {[0, 1, 2].map((i) => {
                          const val = it.onlineH[i] ?? '';
                          return (
                            <td key={`o-${i}`} className={`border-r border-[#222938] p-0.5`}>
                              <select
                                value={val}
                                onChange={(e) => void handleInlineCheck(it, 'onlineH', i, e.target.value as HuntingCheckStatus)}
                                aria-label={`Online H${i + 1} ${it.refCode}`}
                                className={`w-full rounded border px-1 py-0.5 font-semibold focus:outline-none cursor-pointer ${CHECK_CLASS[val]}`}
                              >
                                {HUNTING_CHECK_OPTIONS.map((opt) => (
                                  <option key={opt || 'e'} value={opt} className="bg-[#0A0D12] text-[#F4F5F7]">
                                    {opt || '—'}
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        })}
                        {[0, 1, 2, 3, 4, 5].map((i) => {
                          const val = it.lnH[i] ?? '';
                          return (
                            <td key={`n-${i}`} className={`border-r border-[#222938] p-0.5`}>
                              <select
                                value={val}
                                onChange={(e) => void handleInlineCheck(it, 'lnH', i, e.target.value as HuntingCheckStatus)}
                                aria-label={`LN H${i + 1} ${it.refCode}`}
                                className={`w-full rounded border px-1 py-0.5 font-semibold focus:outline-none cursor-pointer ${CHECK_CLASS[val]}`}
                              >
                                {HUNTING_CHECK_OPTIONS.map((opt) => (
                                  <option key={opt || 'e'} value={opt} className="bg-[#0A0D12] text-[#F4F5F7]">
                                    {opt || '—'}
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        })}
                        <td className={`border-r border-[#222938] px-1.5 ${py} text-center text-[#CBD5E1]`}>
                          {persamaan || '—'}
                        </td>
                        <td className={`border-r border-[#374151] px-1.5 ${py} text-center font-medium text-[#F4F5F7] leading-tight`}>
                          {tindak || '—'}
                        </td>
                        <td className={`border-r border-[#222938] px-1.5 ${py} text-center font-mono text-[#CBD5E1] whitespace-nowrap`}>
                          {delStart ? formatShortIdDate(delStart) : '—'}
                        </td>
                        <td className={`border-r border-[#374151] px-1.5 ${py} text-center font-mono text-[#CBD5E1] whitespace-nowrap`}>
                          {delEnd ? formatShortIdDate(delEnd) : '—'}
                        </td>
                        <td className={`border-r border-[#222938] px-1.5 ${py} text-center font-mono text-[#CBD5E1] whitespace-nowrap`}>
                          {tglBeli ? formatShortIdDate(tglBeli) : '—'}
                        </td>
                        <td className={`border-r border-[#222938] px-1.5 ${py} text-center font-mono text-[#CBD5E1] whitespace-nowrap`}>
                          {estEta ? formatShortIdDate(estEta) : '—'}
                        </td>
                        <td className={`border-r border-[#222938] px-1.5 ${py} text-center font-mono text-[#22C55E] whitespace-nowrap`}>
                          {actEta ? formatShortIdDate(actEta) : '—'}
                        </td>
                        <td className={`border-r border-[#374151] px-2 ${py} text-[#CBD5E1] leading-tight`}>
                          {[it.supplier, it.notes].filter(Boolean).join(' · ') || '—'}
                        </td>
                        {/* Refined Burnished Bronze-Gold Kontrol Status Cells */}
                        <td className={`border-r border-[#5E3E0B]/60 px-2.5 ${py} text-center font-semibold whitespace-nowrap ${tahapLbl ? 'bg-[#B87D1D] text-[#0B0F17]' : 'text-[#475569]'}`}>
                          {tahapLbl || '—'}
                        </td>
                        <td className={`border-r border-[#5E3E0B]/60 px-2.5 ${py} text-center font-semibold whitespace-nowrap ${notifLbl ? 'bg-[#CA8E25] text-[#0B0F17]' : 'text-[#475569]'}`}>
                          {notifLbl || '—'}
                        </td>
                        <td className={`border-r border-[#5E3E0B]/60 px-2.5 ${py} text-center font-semibold whitespace-nowrap ${kadiv ? 'bg-[#8F5F11] text-[#FEF3C7]' : 'text-[#475569]'}`}>
                          {kadiv || '—'}
                        </td>
                        <td className={`border-r border-[#263144] px-2.5 ${py} text-center font-semibold whitespace-nowrap ${kpro ? 'bg-[#8F5F11] text-[#FEF3C7]' : 'text-[#475569]'}`}>
                          {kpro || '—'}
                        </td>
                        <td className={`px-1 ${py} text-center`}>
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              onClick={() => {
                                if (isPreviewMode) {
                                  setNotice('Hubungkan Google Sheets terlebih dahulu untuk mengedit baris.');
                                  return;
                                }
                                setEditingItem(it);
                                setFormOpen(true);
                              }}
                              aria-label={`Edit ${it.refCode}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-[#9CA3AF] hover:bg-[#0A0D12] hover:text-[#E59A3C] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            {!isLiveSheetMode && (
                              <button
                                onClick={() => void guardPreviewWrite(() => onDeleteItem(it.id))}
                                aria-label={`Hapus ${it.refCode}`}
                                className="inline-flex h-6 w-6 items-center justify-center rounded text-[#9CA3AF] hover:bg-[#450A0A]/60 hover:text-[#F87171] cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={37} className="px-6 py-10 text-center text-sm text-[#6B7280]">
                        Tidak ada baris PR/HO yang cocok dengan filter saat ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {filteredRows.length > visibleLimit && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#222938] bg-[#0D1118] px-4 py-2.5 text-xs text-[#9CA3AF]">
            <span>
              Menampilkan {formatNum(displayedRows.length)} dari {formatNum(filteredRows.length)} baris
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setVisibleLimit((prev) => prev + ROW_PAGE_SIZE)}
                className="rounded border border-[#283142] bg-[#121720] px-2.5 py-1 text-xs font-medium text-[#E59A3C] hover:border-[#E59A3C] cursor-pointer"
              >
                +{ROW_PAGE_SIZE} Lagi
              </button>
              <button
                onClick={() => setVisibleLimit(filteredRows.length)}
                className="rounded border border-[#283142] bg-[#121720] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] hover:border-[#E59A3C] cursor-pointer"
              >
                Semua ({formatNum(filteredRows.length)})
              </button>
            </div>
          </div>
        )}

      </section>

      {formOpen && (
        <ItemEditorModal
          initial={editingItem}
          picOptions={picOptions}
          unitSuggestions={unitSuggestions}
          onClose={() => {
            setFormOpen(false);
            setEditingItem(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}

      <SheetConfirmModal
        pending={pendingAction}
        busy={confirmBusy}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleConfirmPending}
      />
    </div>
  );
}

function BannerCounter({
  label,
  value,
  tone,
  pad = false,
  sub,
}: {
  label: string;
  value: number;
  tone: 'amber' | 'gold' | 'green' | 'orange' | 'red' | 'neutral';
  pad?: boolean;
  sub?: string;
}) {
  const valueColor =
    tone === 'green'
      ? 'text-[#34D399]'
      : tone === 'red'
        ? 'text-[#FCA5A5]'
        : tone === 'orange'
          ? 'text-[#FDBA74]'
          : tone === 'gold'
            ? 'text-[#FDE68A]'
            : tone === 'neutral'
              ? 'text-white'
              : 'text-[#FBBF24]';
  const tileBg =
    tone === 'red' && value > 0
      ? 'bg-[#EF4444]/10 border-[#EF4444]/30'
      : tone === 'green' && value > 0
        ? 'bg-[#10B981]/10 border-[#10B981]/25'
        : 'bg-white/[0.04] border-white/10';
  const display = pad ? String(Math.max(0, value)).padStart(2, '0') : formatNum(value);

  return (
    <div
      className={`rounded-xl border px-3 py-3 text-left min-w-0 transition-colors hover:bg-white/[0.08] ${tileBg}`}
    >
      <p className="text-[11px] font-semibold tracking-wide text-[#E2E8F0] leading-tight truncate">
        {label}
      </p>
      <p className={`mt-1.5 text-2xl sm:text-[26px] font-bold leading-none font-mono tabular-nums tracking-tight ${valueColor}`}>
        {display}
      </p>
      {sub && (
        <p className="mt-1 text-[10.5px] text-[#CBD5E1] leading-none truncate">
          {sub}
        </p>
      )}
    </div>
  );
}

function ItemEditorModal({
  initial,
  picOptions,
  unitSuggestions,
  onClose,
  onSubmit,
}: {
  initial: HuntingItem | null;
  picOptions: string[];
  unitSuggestions: string[];
  onClose: () => void;
  onSubmit: (payload: HuntingItemInput) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<HuntingItemInput>(() =>
    initial
      ? toInput(initial)
      : {
          recordType: 'PR',
          refCode: 'PR-ALL-',
          dateIn: new Date().toISOString().slice(0, 10),
          unit: unitSuggestions[0] ?? '',
          division: 'MECHANIC ARIES',
          itemName: '',
          partNumber: '',
          statusPr: 'OP / DALAM PROSES',
          qtyText: '1 pc',
          pic: picOptions[0] ?? 'MAHEN',
          startHuntingDate: '',
          targetLocalOnline: '',
          targetLn: '',
          lokalH: ['', '', ''],
          onlineH: ['', '', ''],
          lnH: ['', '', '', '', '', ''],
          stage: 'BELUM MULAI',
          supplier: '',
          etaDate: '',
          priceEstimate: 0,
          notes: '',
        }
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.refCode.trim() || !form.itemName.trim() || !form.unit.trim()) return;
    setSaving(true);
    try {
      await onSubmit(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#283142] bg-[#121720] text-[#F4F5F7] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1F2633] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#F4F5F7]">
              {initial ? `Edit ${initial.refCode}` : 'Tambah Baris Control PR / HO'}
            </h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Lengkap dengan Identitas PR, Part, Plan & Target, Lokal, Online, LN & Catatan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1E2534] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Jenis</span>
              <select
                value={form.recordType}
                onChange={(e) => setForm({ ...form, recordType: e.target.value as 'PR' | 'HO' })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              >
                <option value="PR">PR</option>
                <option value="HO">HO</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">ID PR / HO</span>
              <input
                type="text"
                required
                value={form.refCode}
                onChange={(e) => setForm({ ...form, refCode: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs font-mono text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Tanggal PR Masuk</span>
              <input
                type="date"
                value={form.dateIn}
                onChange={(e) => setForm({ ...form, dateIn: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs font-mono text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">PIC Purchasing</span>
              <input
                type="text"
                list="pic-opts"
                required
                value={form.pic}
                onChange={(e) => setForm({ ...form, pic: e.target.value.toUpperCase() })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
              <datalist id="pic-opts">
                {picOptions.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Unit Kendaraan</span>
              <input
                type="text"
                list="unit-opts"
                required
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
              <datalist id="unit-opts">
                {unitSuggestions.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Divisi</span>
              <input
                type="text"
                value={form.division}
                onChange={(e) => setForm({ ...form, division: e.target.value.toUpperCase() })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#9CA3AF]">Nama Part</span>
              <input
                type="text"
                required
                value={form.itemName}
                onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Qty Item</span>
              <input
                type="text"
                value={form.qtyText}
                onChange={(e) => setForm({ ...form, qtyText: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs font-mono text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Status PR</span>
              <select
                value={form.statusPr}
                onChange={(e) => setForm({ ...form, statusPr: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              >
                {PR_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Mulai Hunting</span>
              <input
                type="date"
                value={form.startHuntingDate}
                onChange={(e) => setForm({ ...form, startHuntingDate: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-2.5 py-2 text-xs font-mono text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Target Lokal & Onl</span>
              <input
                type="date"
                value={form.targetLocalOnline}
                onChange={(e) => setForm({ ...form, targetLocalOnline: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-2.5 py-2 text-xs font-mono text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Target LN</span>
              <input
                type="date"
                value={form.targetLn}
                onChange={(e) => setForm({ ...form, targetLn: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-2.5 py-2 text-xs font-mono text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Supplier (Opsional)</span>
              <input
                type="text"
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#9CA3AF]">Catatan</span>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#1F2633] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#283142] bg-[#0F141D] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#19202C] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Baris'}
          </button>
        </div>
      </form>
    </div>
  );
}
