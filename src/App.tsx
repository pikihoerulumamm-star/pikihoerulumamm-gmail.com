import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  History,
  CarFront,
  Users,
  Database,
  Menu,
  X,
  Download,
  Plus,
  LogOut,
  Calendar,
  ListChecks,
} from 'lucide-react';
import { auth, clearCachedAccessToken } from './lib/firebase';
import {
  DEFAULT_SPREADSHEET_ID,
  DriveSpreadsheetFile,
  SheetReadResult,
  SheetsAuthError,
  SpreadsheetMetadata,
  appendSheetRowFromItem,
  connectGoogleSheetsPopup,
  getSpreadsheetMetadata,
  listUserSpreadsheets,
  readSheetRows,
  updateSheetCellsBatch,
} from './lib/googleSheetsService';
import {
  createSnapshotDoc,
  deleteSnapshotDoc,
  ensureUserProfile,
  parseIndoLabelToIso,
  seedInitialSnapshotIfEmpty,
  subscribeUserSnapshots,
  updateSnapshotDoc,
} from './lib/snapshotService';
import {
  batchImportHuntingItems,
  createHuntingItem,
  deleteHuntingItem,
  subscribeHuntingItems,
  updateHuntingItem,
} from './lib/itemService';
import { INITIAL_SNAPSHOT } from './data/initialData';
import {
  HuntingItem,
  HuntingItemInput,
  NavSection,
  PurchasingSnapshot,
  StoredSnapshot,
} from './types/purchasing';
import { LoginView } from './components/LoginView';
import { OverviewView } from './components/OverviewView';
import {
  HuntingDetailsView,
  type DetailFilterMode,
} from './components/HuntingDetailsView';
import { SnapshotHistoryView } from './components/SnapshotHistoryView';
import { UnitsView } from './components/UnitsView';
import { TeamPicView } from './components/TeamPicView';
import { DataManagerView } from './components/DataManagerView';
import { EditorModal, type EditorModalState } from './components/EditorModal';
import { downloadTextFile, exportSummaryCsv } from './utils/csvParser';
import workshopBgImage from './assets/images/login_car_restoration_1798211939858.jpg';
import { RESTORATION_BG_VIDEO } from './lib/media';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Ringkasan Lengkap', icon: LayoutDashboard },
  { id: 'details', label: 'Control PR & HO', icon: ListChecks },
  { id: 'history', label: 'Riwayat Tanggal', icon: History },
  { id: 'units', label: 'Unit Kendaraan', icon: CarFront },
  { id: 'pic', label: 'Tim & PIC', icon: Users },
  { id: 'data', label: 'Kelola Data', icon: Database },
];

const SHEET_PREF_PREFIX = 'sm_sheet_pref_';

function loadSheetPref(uid: string): { spreadsheetId: string; sheetTitle?: string } | null {
  try {
    const raw = window.localStorage.getItem(`${SHEET_PREF_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { spreadsheetId?: string; sheetTitle?: string };
    return parsed.spreadsheetId ? { spreadsheetId: parsed.spreadsheetId, sheetTitle: parsed.sheetTitle } : null;
  } catch {
    return null;
  }
}

function saveSheetPref(uid: string, spreadsheetId: string, sheetTitle?: string) {
  try {
    window.localStorage.setItem(
      `${SHEET_PREF_PREFIX}${uid}`,
      JSON.stringify({ spreadsheetId, sheetTitle })
    );
  } catch {
    // ignore storage errors
  }
}

function clearSheetPref(uid: string) {
  try {
    window.localStorage.removeItem(`${SHEET_PREF_PREFIX}${uid}`);
  } catch {
    // ignore
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [snapshots, setSnapshots] = useState<StoredSnapshot[]>([]);
  const [huntingItems, setHuntingItems] = useState<HuntingItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [detailFilter, setDetailFilter] = useState<DetailFilterMode>('ALL');
  const [detailPic, setDetailPic] = useState<string>('ALL');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [activeSnapshotId, setActiveSnapshotId] = useState<string>('');
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [selectedPic, setSelectedPic] = useState<string>('DWIKI');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modal, setModal] = useState<EditorModalState>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [bgFailed, setBgFailed] = useState(false);
  const seededRef = useRef<string | null>(null);

  // Live Google Sheets state (access token kept strictly in memory)
  const [sheetsToken, setSheetsToken] = useState<string | null>(null);
  const [connectingSheets, setConnectingSheets] = useState(false);
  const [loadingDriveFiles, setLoadingDriveFiles] = useState(false);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [sheetsError, setSheetsError] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [sheetMetadata, setSheetMetadata] = useState<SpreadsheetMetadata | null>(null);
  const [activeSheetTitle, setActiveSheetTitle] = useState<string>('');
  const [liveSheet, setLiveSheet] = useState<SheetReadResult | null>(null);
  const autoDiscoveredRef = useRef<string | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        clearCachedAccessToken();
        setSheetsToken(null);
        setSheetMetadata(null);
        setActiveSheetTitle('');
        setLiveSheet(null);
        setDriveFiles([]);
        setSheetsError(null);
        setSnapshots([]);
        setHuntingItems([]);
        setActiveSnapshotId('');
        setDataError(null);
        seededRef.current = null;
        autoDiscoveredRef.current = null;
      }
    });
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid || !user) return;
    setLoadingData(true);
    setDataError(null);

    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    const bootstrap = async () => {
      try {
        await ensureUserProfile(user);
        if (seededRef.current !== uid) {
          await seedInitialSnapshotIfEmpty(uid, INITIAL_SNAPSHOT);
          seededRef.current = uid;
        }
        if (cancelled) return;
        unsubscribe = subscribeUserSnapshots(
          uid,
          (items) => {
            setSnapshots(items);
            setActiveSnapshotId((prev) => {
              if (prev && items.some((s) => s.id === prev)) return prev;
              return items[0]?.id ?? '';
            });
            setLoadingData(false);
          },
          (err) => {
            setLoadingData(false);
            setDataError(
              err instanceof Error
                ? err.message
                : 'Gagal menyinkronkan data dari Cloud Firestore.'
            );
          }
        );
      } catch (err) {
        if (!cancelled) {
          setLoadingData(false);
          setDataError(
            err instanceof Error
              ? err.message
              : 'Gagal menghubungkan ke Cloud Firestore.'
          );
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [authReady, uid, user]);

  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingItems(true);
    const unsub = subscribeHuntingItems(
      uid,
      (rows) => {
        setHuntingItems(rows);
        setLoadingItems(false);
      },
      () => {
        setLoadingItems(false);
      }
    );
    return unsub;
  }, [authReady, uid]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeSnapshot =
    snapshots.find((s) => s.id === activeSnapshotId) ?? snapshots[0] ?? null;

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPic = (picName: string) => {
    setSelectedPic(picName);
    handleNavigate('pic');
  };

  const handleOpenDetails = (filter: DetailFilterMode = 'ALL', pic = 'ALL') => {
    setDetailFilter(filter);
    setDetailPic(pic);
    handleNavigate('details');
  };

  const handleSheetsApiError = (err: unknown) => {
    if (err instanceof SheetsAuthError) {
      if (err.status === 401) {
        clearCachedAccessToken();
        setSheetsToken(null);
      }
      setSheetsError(err.message);
      return;
    }
    setSheetsError(
      err instanceof Error ? err.message : 'Gagal mengakses Google Sheets.'
    );
  };

  const loadSpreadsheet = async (
    token: string,
    spreadsheetId: string,
    preferredTab?: string
  ) => {
    if (!uid) return;
    setLoadingSheet(true);
    setSheetsError(null);
    try {
      const meta = await getSpreadsheetMetadata(token, spreadsheetId);
      setSheetMetadata(meta);
      const chosenTab =
        (preferredTab && meta.sheets.some((s) => s.title === preferredTab)
          ? preferredTab
          : undefined) ||
        meta.sheets.find((s) => s.title.toUpperCase().includes('HUNTING MAHEN'))?.title ||
        meta.sheets.find((s) => s.title.toUpperCase().includes('HUNTING DWIKI'))?.title ||
        meta.sheets.find((s) => s.title.toUpperCase().includes('HUNTING'))?.title ||
        meta.sheets[0]?.title ||
        'Sheet1';
      setActiveSheetTitle(chosenTab);
      const sheetData = await readSheetRows(token, meta.spreadsheetId, chosenTab);
      setLiveSheet(sheetData);
      saveSheetPref(uid, meta.spreadsheetId, chosenTab);
      setToast(`Tersambung ke "${meta.title}" · tab ${chosenTab} (${sheetData.rows.length} baris).`);
    } catch (err) {
      handleSheetsApiError(err);
    } finally {
      setLoadingSheet(false);
    }
  };

  const searchDrive = async (token: string, q: string) => {
    setLoadingDriveFiles(true);
    setSheetsError(null);
    try {
      const files = await listUserSpreadsheets(token, q);
      setDriveFiles(files);
      return files;
    } catch (err) {
      handleSheetsApiError(err);
      return [];
    } finally {
      setLoadingDriveFiles(false);
    }
  };

  useEffect(() => {
    if (!uid || !sheetsToken) return;
    if (autoDiscoveredRef.current === `${uid}:${sheetsToken.slice(-8)}`) return;
    autoDiscoveredRef.current = `${uid}:${sheetsToken.slice(-8)}`;

    const runDiscovery = async () => {
      void searchDrive(sheetsToken, '');
      const saved = loadSheetPref(uid);
      const targetId = saved?.spreadsheetId || DEFAULT_SPREADSHEET_ID;
      await loadSpreadsheet(sheetsToken, targetId, saved?.sheetTitle);
    };
    void runDiscovery();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, sheetsToken]);

  const handleConnectSheetsAuth = async () => {
    setConnectingSheets(true);
    setSheetsError(null);
    try {
      const token = await connectGoogleSheetsPopup();
      setSheetsToken(token);
      setToast('Google Sheets berhasil terhubung.');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setSheetsError('Koneksi dibatalkan. Silakan tekan Hubungkan Google Sheets untuk mencoba lagi.');
      } else if (code === 'auth/popup-blocked') {
        setSheetsError('Popup diblokir browser. Izinkan popup untuk situs ini lalu coba kembali.');
      } else {
        setSheetsError(
          err instanceof Error ? err.message : 'Gagal menghubungkan akun Google Sheets.'
        );
      }
    } finally {
      setConnectingSheets(false);
    }
  };

  const handleSelectSheetTab = async (tabTitle: string) => {
    if (!sheetsToken || !sheetMetadata || !uid) return;
    setLoadingSheet(true);
    setSheetsError(null);
    try {
      setActiveSheetTitle(tabTitle);
      const sheetData = await readSheetRows(sheetsToken, sheetMetadata.spreadsheetId, tabTitle);
      setLiveSheet(sheetData);
      saveSheetPref(uid, sheetMetadata.spreadsheetId, tabTitle);
      setToast(`Tab "${tabTitle}" dimuat (${sheetData.rows.length} baris).`);
    } catch (err) {
      handleSheetsApiError(err);
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleRefreshSheet = async () => {
    if (!sheetsToken || !sheetMetadata || !activeSheetTitle) return;
    setLoadingSheet(true);
    setSheetsError(null);
    try {
      const sheetData = await readSheetRows(
        sheetsToken,
        sheetMetadata.spreadsheetId,
        activeSheetTitle
      );
      setLiveSheet(sheetData);
      setToast(`Data tab "${activeSheetTitle}" diperbarui dari Google Sheets.`);
    } catch (err) {
      handleSheetsApiError(err);
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleDisconnectSheets = () => {
    if (uid) clearSheetPref(uid);
    setSheetMetadata(null);
    setActiveSheetTitle('');
    setLiveSheet(null);
    setSheetsError(null);
    setToast('Koneksi spreadsheet diputuskan.');
  };

  const handleWriteSheetCells = async (
    rowNumber: number,
    updates: Array<{ colIndex: number; value: string }>
  ) => {
    if (!sheetsToken || !sheetMetadata || !activeSheetTitle) {
      throw new Error('Google Sheets belum terhubung.');
    }
    try {
      await updateSheetCellsBatch(
        sheetsToken,
        sheetMetadata.spreadsheetId,
        activeSheetTitle,
        rowNumber,
        updates
      );
      const fresh = await readSheetRows(
        sheetsToken,
        sheetMetadata.spreadsheetId,
        activeSheetTitle
      );
      setLiveSheet(fresh);
      setToast(`Perubahan baris ${rowNumber} tersimpan di Google Sheets.`);
    } catch (err) {
      handleSheetsApiError(err);
      throw err;
    }
  };

  const handleAppendSheetRow = async (item: HuntingItemInput) => {
    if (!sheetsToken || !sheetMetadata || !activeSheetTitle || !liveSheet) {
      throw new Error('Google Sheets belum terhubung.');
    }
    try {
      await appendSheetRowFromItem(
        sheetsToken,
        sheetMetadata.spreadsheetId,
        activeSheetTitle,
        liveSheet.columnMap,
        liveSheet.headers.length,
        item
      );
      const fresh = await readSheetRows(
        sheetsToken,
        sheetMetadata.spreadsheetId,
        activeSheetTitle
      );
      setLiveSheet(fresh);
      setToast(`Baris baru ${item.refCode} ditambahkan ke Google Sheets.`);
    } catch (err) {
      handleSheetsApiError(err);
      throw err;
    }
  };

  const handleCreateItem = async (input: HuntingItemInput) => {
    if (!uid) return;
    await createHuntingItem(uid, input);
    setToast('Item detail PR/HO tersimpan ke cloud.');
  };

  const handleUpdateItem = async (itemId: string, input: HuntingItemInput) => {
    if (!uid) return;
    await updateHuntingItem(uid, itemId, input);
    setToast('Status & detail item diperbarui.');
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!uid) return;
    await deleteHuntingItem(uid, itemId);
    setToast('Item detail dihapus dari cloud.');
  };

  const handleBatchImportItems = async (inputs: HuntingItemInput[]) => {
    if (!uid) return 0;
    const count = await batchImportHuntingItems(uid, inputs);
    setToast(`${count} item detail berhasil diimpor ke cloud.`);
    return count;
  };

  const handleSaveSnapshot = async (next: PurchasingSnapshot, message: string) => {
    if (!uid || !activeSnapshot) return;
    await updateSnapshotDoc(
      uid,
      activeSnapshot.id,
      next,
      activeSnapshot.reportIsoDate,
      activeSnapshot.notes
    );
    setToast(`${message} Tersinkron ke cloud.`);
  };

  const handleCreateSnapshot = async (
    next: PurchasingSnapshot,
    isoDate: string,
    notes: string,
    label: string
  ) => {
    if (!uid) return;
    const newId = `snap-${isoDate}-${Date.now().toString(36)}`;
    const createdId = await createSnapshotDoc(
      uid,
      { ...next, reportDate: label },
      newId,
      isoDate,
      notes
    );
    setActiveSnapshotId(createdId);
    setActiveNav('overview');
    setToast(`Snapshot ${label} berhasil dibuat di cloud.`);
  };

  const handleCreateSnapshotFromCsv = async (
    next: PurchasingSnapshot,
    notes: string
  ) => {
    const iso = parseIndoLabelToIso(next.reportDate);
    await handleCreateSnapshot(next, iso, notes, next.reportDate);
  };

  const handleDuplicateSnapshot = (source: StoredSnapshot) => {
    setActiveSnapshotId(source.id);
    setModal({ kind: 'newSnapshot' });
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    if (!uid) return;
    if (snapshots.length <= 1) {
      setToast('Minimal harus tersisa satu snapshot aktif.');
      return;
    }
    await deleteSnapshotDoc(uid, snapshotId);
    if (activeSnapshotId === snapshotId) {
      const remaining = snapshots.find((s) => s.id !== snapshotId);
      setActiveSnapshotId(remaining?.id ?? '');
    }
    setToast('Snapshot berhasil dihapus dari cloud.');
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleQuickExport = () => {
    if (!activeSnapshot) return;
    downloadTextFile(
      exportSummaryCsv(activeSnapshot),
      `purchasing_control_${activeSnapshot.reportDate.replace(/\s+/g, '_').toLowerCase()}.csv`,
      'text/csv;charset=utf-8'
    );
    setToast('Laporan CSV berhasil diunduh.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0A0D12] text-[#F4F5F7] flex items-center justify-center">
        <div className="text-center space-y-3">
          <p className="font-display text-2xl font-semibold text-[#F4F5F7]">Stanley Marthin</p>
          <p className="text-xs text-[#9CA3AF]">Memuat sesi akun...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onAccessToken={(tok) => setSheetsToken(tok)} />;
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#090C11] text-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col glass-sidebar sticky top-0 h-screen z-20">
        <div className="px-5 py-5 border-b border-white/12">
          <button
            onClick={() => handleNavigate('overview')}
            className="flex items-center gap-3 text-left focus-visible:outline-none cursor-pointer group"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E59A3C]/55 bg-[#12100C]/90 font-display text-xl font-bold tracking-wider text-[#F5B763] transition-colors group-hover:border-[#E59A3C]">
              SM
            </div>
            <div className="min-w-0">
              <span className="block font-display text-lg font-semibold leading-tight tracking-tight text-[#F8FAFC] whitespace-nowrap">
                Stanley Marthin
              </span>
              <span className="block text-xs font-medium text-[#E2E8F0] mt-0.5 whitespace-nowrap">
                Purchasing Control
              </span>
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-3 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#E59A3C]/22 text-[#FDE68A] font-semibold ring-1 ring-inset ring-[#E59A3C]/45'
                    : 'text-[#E2E8F0] font-medium hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#F5B763]' : 'text-[#CBD5E1]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Signed-in User Footer */}
        <div className="border-t border-[#1F2633] p-4 space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Foto pengguna'}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full border border-[#283142] object-cover shrink-0"
              />
            ) : (
              <div className="h-8 w-8 rounded-full border border-[#283142] bg-[#171E2A] flex items-center justify-center text-xs font-semibold text-[#E59A3C] shrink-0">
                {(user.displayName || user.email || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#F4F5F7] truncate">
                {user.displayName || 'Pengguna'}
              </p>
              <p className="text-[11px] text-[#6B7280] truncate">{user.email}</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#7F1D1D] hover:text-[#FCA5A5] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative flex w-64 max-w-[80vw] flex-col bg-[#0D1118] border-r border-[#1F2633] h-full">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2633]">
              <div>
                <p className="font-display text-lg font-semibold text-[#F4F5F7]">Stanley Marthin</p>
                <p className="text-[11px] text-[#E59A3C]">Purchasing Control</p>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#171E2A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#E59A3C]/12 text-[#F5B763] font-semibold ring-1 ring-inset ring-[#E59A3C]/25'
                        : 'text-[#94A3B8] font-medium hover:bg-[#131926] hover:text-[#F1F5F9]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#E59A3C]' : 'text-[#64748B]'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#1F2633] p-4 space-y-3">
              <p className="text-xs text-[#9CA3AF] truncate">{user.email}</p>
              <button
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-xs font-medium text-[#CBD5E1] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Viewport Column */}
      <div className="relative flex-1 min-w-0 flex flex-col">
        {/* Full-Viewport Looping Classic Car Restoration Video Backdrop */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#090C11]" aria-hidden="true">
          {!bgFailed ? (
            <video
              src={RESTORATION_BG_VIDEO}
              poster={workshopBgImage}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              onError={() => setBgFailed(true)}
              className="h-full w-full object-cover object-center opacity-88"
            />
          ) : (
            <img
              src={workshopBgImage}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center opacity-80"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#090C11]/55 via-[#090C11]/50 to-[#090C11]/72" />
        </div>

        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 glass-header px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#E2E8F0] hover:bg-white/10 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden md:flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#CBD5E1] whitespace-nowrap">Purchasing</span>
              <span className="text-white/40" aria-hidden="true">/</span>
              <span className="font-semibold text-[#F8FAFC] whitespace-nowrap">
                {NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Dashboard'}
              </span>
            </div>

            <span className="hidden md:inline-block h-4 w-px bg-white/20" aria-hidden="true" />

            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="h-4 w-4 text-[#F5B763] shrink-0 hidden sm:block" />
              <select
                aria-label="Pilih tanggal snapshot"
                value={activeSnapshot?.id ?? ''}
                onChange={(e) => setActiveSnapshotId(e.target.value)}
                disabled={snapshots.length === 0}
                className="rounded-lg border border-white/20 bg-[#090C11]/75 px-3 py-1.5 text-sm font-mono font-semibold text-[#F8FAFC] transition-colors focus:border-[#E59A3C] focus:outline-none cursor-pointer max-w-[175px] sm:max-w-none"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#0B0F17]">
                    {s.reportDate}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setModal({ kind: 'newSnapshot' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#090C11]/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#FDE68A] transition-colors hover:border-[#E59A3C] hover:bg-[#141A25]/85 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Snapshot Baru</span>
              <span className="sm:hidden">Baru</span>
            </button>
            <button
              onClick={handleQuickExport}
              disabled={!activeSnapshot}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E59A3C] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#090C11] transition-colors hover:bg-[#F5B763] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Ekspor CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="relative z-10 flex-1 w-full max-w-full min-w-0 px-4 py-6 sm:px-6 lg:px-8">
          {loadingData && !activeSnapshot && (
            <div className="space-y-4">
              <div className="h-10 w-72 rounded-lg bg-[#121720] animate-pulse" />
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                <div className="h-48 rounded-xl bg-[#121720] xl:col-span-7 animate-pulse" />
                <div className="h-48 rounded-xl bg-[#121720] xl:col-span-5 animate-pulse" />
              </div>
              <div className="h-64 rounded-xl bg-[#121720] animate-pulse" />
            </div>
          )}

          {dataError && (
            <div className="mb-6 rounded-xl border border-[#7F1D1D] bg-[#450A0A]/40 px-5 py-4 text-sm text-[#FCA5A5]">
              {dataError}
            </div>
          )}

          {activeSnapshot && (
            <>
              {activeNav === 'overview' && (
                <OverviewView
                  snapshot={activeSnapshot}
                  items={liveSheet?.rows ?? huntingItems}
                  onSelectPic={handleSelectPic}
                  onOpenModal={setModal}
                  onOpenDetails={handleOpenDetails}
                />
              )}
              {activeNav === 'details' && (
                <HuntingDetailsView
                  key={`${detailFilter}-${detailPic}`}
                  snapshot={activeSnapshot}
                  snapshots={snapshots}
                  items={huntingItems}
                  loading={loadingItems}
                  initialFilter={detailFilter}
                  initialPic={detailPic}
                  onCreateItem={handleCreateItem}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleDeleteItem}
                  onBatchImport={handleBatchImportItems}
                  hasSheetsToken={Boolean(sheetsToken)}
                  connectingSheets={connectingSheets}
                  loadingDriveFiles={loadingDriveFiles}
                  loadingSheet={loadingSheet}
                  sheetsError={sheetsError}
                  driveFiles={driveFiles}
                  sheetMetadata={sheetMetadata}
                  activeSheetTitle={activeSheetTitle}
                  liveSheet={liveSheet}
                  onConnectSheetsAuth={handleConnectSheetsAuth}
                  onSearchDriveFiles={async (q) => {
                    if (!sheetsToken) return;
                    await searchDrive(sheetsToken, q);
                  }}
                  onSelectSpreadsheet={async (id) => {
                    if (!sheetsToken) return;
                    await loadSpreadsheet(sheetsToken, id);
                  }}
                  onSelectSheetTab={handleSelectSheetTab}
                  onRefreshSheet={handleRefreshSheet}
                  onDisconnectSheets={handleDisconnectSheets}
                  onWriteSheetCells={handleWriteSheetCells}
                  onAppendSheetRow={handleAppendSheetRow}
                />
              )}
              {activeNav === 'history' && (
                <SnapshotHistoryView
                  snapshots={snapshots}
                  activeSnapshotId={activeSnapshot.id}
                  onSelectSnapshot={(id) => {
                    setActiveSnapshotId(id);
                    handleNavigate('overview');
                  }}
                  onCreateNew={() => setModal({ kind: 'newSnapshot' })}
                  onDuplicate={handleDuplicateSnapshot}
                  onDelete={(id, label) =>
                    setModal({ kind: 'confirmDeleteSnapshot', snapshotId: id, label })
                  }
                />
              )}
              {activeNav === 'units' && (
                <UnitsView snapshot={activeSnapshot} onOpenModal={setModal} />
              )}
              {activeNav === 'pic' && (
                <TeamPicView
                  snapshot={activeSnapshot}
                  selectedPic={selectedPic}
                  onSelectPic={setSelectedPic}
                  onOpenModal={setModal}
                />
              )}
              {activeNav === 'data' && (
                <DataManagerView
                  snapshot={activeSnapshot}
                  onUpdateSnapshot={handleSaveSnapshot}
                  onCreateSnapshotFromCsv={handleCreateSnapshotFromCsv}
                  onOpenNewSnapshot={() => setModal({ kind: 'newSnapshot' })}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Editor Modal for Direct Add/Edit/Delete across all sections */}
      {activeSnapshot && (
        <EditorModal
          modal={modal}
          snapshot={activeSnapshot}
          onClose={() => setModal(null)}
          onSaveSnapshot={handleSaveSnapshot}
          onCreateSnapshot={handleCreateSnapshot}
          onConfirmDeleteSnapshot={handleDeleteSnapshot}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 rounded-xl border border-[#2E3A4F] bg-[#131926] px-4 py-3 text-xs font-medium text-[#F1F5F9] shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
