import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth, googleProvider, setCachedAccessToken } from './firebase';
import { HuntingCheckStatus, HuntingItem, HuntingItemInput } from '../types/purchasing';
import { deriveIsHunted, normalizeStage } from './itemService';

/**
 * Default Spreadsheet ID from user's attached screenshot (image_eafc24c8.png):
 * https://docs.google.com/spreadsheets/d/12uJuZxD-TODqbGYIE4NIY2O1ICtyBzuceiGSPysQH4Q/edit
 */
export const DEFAULT_SPREADSHEET_ID = '12uJuZxD-TODqbGYIE4NIY2O1ICtyBzuceiGSPysQH4Q';

export const DEFAULT_SHEET_TABS = [
  'DASHBOARD PURCHASING',
  'HUNTING IQBAL',
  'HUNTING DERI',
  'HUNTING DWIKI',
  'HUNTING MAHEN',
  'HUNTING BELUM PIC',
];

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabInfo[];
}

export interface SheetColumnMap {
  refCode: number;
  dateIn: number;
  unit: number;
  division: number;
  itemName: number;
  partNumber: number;
  statusPr: number;
  qtyText: number;
  ageDays: number;
  pic: number;
  startHuntingDate: number;
  targetLocalOnline: number;
  targetLn: number;
  lokalH: [number, number, number];
  onlineH: [number, number, number];
  lnH: [number, number, number, number, number, number];
  persamaanPart: number;
  tindakLanjutPurchasing: number;
  delegasiMulaiDate: number;
  delegasiSelesaiDate: number;
  tanggalPembelian: number;
  estimasiKedatangan: number;
  aktualKedatangan: number;
  supplier: number;
  notes: number;
  tahapHuntingLabel: number;
  notifikasiKontrolWaktu: number;
  kepalaDivisi: number;
  kepalaProyek: number;
}

export interface SheetRowItem extends HuntingItem {
  sheetRowNumber: number; // 1-indexed row inside Google Sheets
  ageDaysRaw: string;
  persamaanPart: string;
  tindakLanjutPurchasing: string;
  delegasiMulaiDate: string;
  delegasiSelesaiDate: string;
  tanggalPembelian: string;
  estimasiKedatangan: string;
  aktualKedatangan: string;
  tahapHuntingLabel: string;
  notifikasiKontrolWaktu: string;
  kepalaDivisi: string;
  kepalaProyek: string;
}

export interface SheetBannerStats {
  title?: string;
  picTitle?: string;
  outstanding?: number;
  belumPlan?: number;
  ditemukan?: number;
  terlambat?: number;
  hoOutstanding?: number;
  hoBelumPlan?: number;
  hoDitemukan?: number;
  huntingHariIni?: number;
  targetHariIni?: number;
  targetLewat?: number;
  tindakLanjut?: number;
  etaLewat?: number;
  etaHariIni?: number;
  dateLabel?: string;
}

export interface SheetReadResult {
  spreadsheetId: string;
  sheetTitle: string;
  headerRowNumber: number;
  columnMap: SheetColumnMap;
  headers: string[];
  rows: SheetRowItem[];
  bannerStats: SheetBannerStats;
  fetchedAt: string;
}

export interface SheetCellUpdate {
  colIndex: number;
  value: string;
  label: string;
  oldValue: string;
}

export class SheetsAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsAuthError';
    this.status = status;
  }
}

export async function connectGoogleSheetsPopup(): Promise<string> {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Tidak mendapatkan izin akses Google Sheets. Silakan coba kembali.');
  }
  setCachedAccessToken(credential.accessToken);
  return credential.accessToken;
}

export function extractSpreadsheetId(raw: string): string {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return '';
}

export function colIndexToLetter(index: number): string {
  let n = index + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

async function fetchGoogleApi<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new SheetsAuthError(
      'Sesi Google Sheets berakhir. Silakan hubungkan ulang akun Google Anda.',
      401
    );
  }
  if (res.status === 403) {
    let detail = '';
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      detail = json.error?.message || '';
    } catch {
      // ignore
    }
    throw new SheetsAuthError(
      detail
        ? `Akses ditolak (${detail}). Pastikan spreadsheet ini dapat diakses oleh akun Google Anda.`
        : 'Akses ke spreadsheet ditolak. Pastikan izin Google Sheets & Drive telah diberikan.',
      403
    );
  }
  if (!res.ok) {
    let msg = `Gagal mengakses Google Sheets (${res.status}).`;
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      if (json.error?.message) msg = json.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export async function listUserSpreadsheets(
  token: string,
  searchQuery = ''
): Promise<DriveSpreadsheetFile[]> {
  const clauses = [
    "mimeType = 'application/vnd.google-apps.spreadsheet'",
    'trashed = false',
  ];
  const escaped = searchQuery.trim().replace(/['\\]/g, '\\$&');
  if (escaped) {
    clauses.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '30',
  });
  const data = await fetchGoogleApi<{ files?: DriveSpreadsheetFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  return data.files ?? [];
}

export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const params = new URLSearchParams({
    fields: 'spreadsheetId,properties.title,spreadsheetUrl,sheets(properties(sheetId,title,gridProperties))',
  });
  const data = await fetchGoogleApi<{
    spreadsheetId: string;
    properties?: { title?: string };
    spreadsheetUrl?: string;
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?${params.toString()}`,
    token
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Spreadsheet Tanpa Judul',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets: (data.sheets ?? []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? 'Sheet1',
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 40,
    })),
  };
}

function normalizeDateToIso(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const months: Record<string, string> = {
    JAN: '01',
    FEB: '02',
    MAR: '03',
    APR: '04',
    MEI: '05',
    MAY: '05',
    JUN: '06',
    JUL: '07',
    AGU: '08',
    AUG: '08',
    SEP: '09',
    OKT: '10',
    OCT: '10',
    NOV: '11',
    DES: '12',
    DEC: '12',
  };
  const txt = trimmed.toUpperCase().match(/^(\d{1,2})\s+([A-Z]{3,})\s+(\d{4})$/);
  if (txt) {
    const mon = months[txt[2].slice(0, 3)];
    if (mon) return `${txt[3]}-${mon}-${txt[1].padStart(2, '0')}`;
  }
  return '';
}

export function isoToSheetDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function normalizeCheck(raw: string | undefined): HuntingCheckStatus {
  const u = (raw ?? '').trim().toUpperCase();
  if (!u) return '';
  if (u.includes('TIDAK')) return 'TIDAK DITEMUKAN';
  if (u.includes('DITEMUKAN') || u.includes('ADA') || u === 'OK') return 'DITEMUKAN';
  if (u.includes('PROSES') || u.includes('CEK')) return 'PROSES';
  return '';
}

function cleanHeader(text: string | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function detectColumnMap(headerRow: string[], groupRow: string[]): SheetColumnMap {
  const headers = headerRow.map(cleanHeader);
  const groups = groupRow.map(cleanHeader);

  const findCol = (keywords: string[], startAt = 0): number => {
    for (let i = startAt; i < headers.length; i++) {
      const h = headers[i];
      if (!h) continue;
      if (keywords.some((kw) => h.includes(kw))) return i;
    }
    return -1;
  };

  const findGroupedCheck = (groupKw: string[], hNum: number): number => {
    const token = `h${hNum}`;
    for (let i = 0; i < headers.length; i++) {
      const h = headers[i];
      if (
        groupKw.some((g) => h.includes(g)) &&
        (h.endsWith(token) ||
          h.includes(` ${token}`) ||
          h.includes(`· ${token}`) ||
          h.includes(`• ${token}`) ||
          h.includes(`-${token}`))
      ) {
        return i;
      }
    }
    let activeGroup = '';
    for (let i = 0; i < Math.max(headers.length, groups.length); i++) {
      if (groups[i]) activeGroup = groups[i];
      if (groupKw.some((g) => activeGroup.includes(g)) && headers[i] && headers[i].includes(token)) {
        return i;
      }
    }
    return -1;
  };

  const lokalBase = findGroupedCheck(['lokal'], 1);
  const onlineBase = findGroupedCheck(['online'], 1);
  const lnBase = findGroupedCheck(['ln', 'luar negeri'], 1);

  return {
    refCode: findCol(['id pr', 'id ho', 'no pr', 'no ho', 'kode pr', 'ref']),
    dateIn: findCol(['tanggal pr', 'tgl masuk', 'tgl pr', 'date in', 'tanggal masuk']),
    unit: findCol(['unit', 'kendaraan', 'mobil']),
    division: findCol(['divisi', 'division', 'mekanik']),
    itemName: findCol(['nama part', 'nama barang', 'part name', 'deskripsi']),
    partNumber: findCol(['part number', 'no part', 'pn']),
    statusPr: findCol(['status pr', 'status']),
    qtyText: findCol(['qty item', 'qty', 'jumlah']),
    ageDays: findCol(['umur pr', 'umur', 'age']),
    pic: findCol(['pic purchasing', 'pic']),
    startHuntingDate: findCol(['mulai hunting', 'start hunting']),
    targetLocalOnline: findCol(['target lokal', 'target local']),
    targetLn: findCol(['target ln']),
    lokalH: [
      lokalBase,
      findGroupedCheck(['lokal'], 2) !== -1
        ? findGroupedCheck(['lokal'], 2)
        : lokalBase !== -1
          ? lokalBase + 1
          : -1,
      findGroupedCheck(['lokal'], 3) !== -1
        ? findGroupedCheck(['lokal'], 3)
        : lokalBase !== -1
          ? lokalBase + 2
          : -1,
    ],
    onlineH: [
      onlineBase,
      findGroupedCheck(['online'], 2) !== -1
        ? findGroupedCheck(['online'], 2)
        : onlineBase !== -1
          ? onlineBase + 1
          : -1,
      findGroupedCheck(['online'], 3) !== -1
        ? findGroupedCheck(['online'], 3)
        : onlineBase !== -1
          ? onlineBase + 2
          : -1,
    ],
    lnH: [
      lnBase,
      findGroupedCheck(['ln', 'luar negeri'], 2) !== -1
        ? findGroupedCheck(['ln', 'luar negeri'], 2)
        : lnBase !== -1
          ? lnBase + 1
          : -1,
      findGroupedCheck(['ln', 'luar negeri'], 3) !== -1
        ? findGroupedCheck(['ln', 'luar negeri'], 3)
        : lnBase !== -1
          ? lnBase + 2
          : -1,
      findGroupedCheck(['ln', 'luar negeri'], 4) !== -1
        ? findGroupedCheck(['ln', 'luar negeri'], 4)
        : lnBase !== -1
          ? lnBase + 3
          : -1,
      findGroupedCheck(['ln', 'luar negeri'], 5) !== -1
        ? findGroupedCheck(['ln', 'luar negeri'], 5)
        : lnBase !== -1
          ? lnBase + 4
          : -1,
      findGroupedCheck(['ln', 'luar negeri'], 6) !== -1
        ? findGroupedCheck(['ln', 'luar negeri'], 6)
        : lnBase !== -1
          ? lnBase + 5
          : -1,
    ],
    persamaanPart: findCol(['persamaan part', 'persamaan']),
    tindakLanjutPurchasing: findCol(['tindak lanjut purchasing', 'tindak lanjut']),
    delegasiMulaiDate: findCol(['tanggal delegasi', 'tgl delegasi', 'delegasi ke']),
    delegasiSelesaiDate: findCol(['selesai delegasi', 'tanggal selesai']),
    tanggalPembelian: findCol(['tanggal pembelian', 'tgl pembelian', 'tgl beli']),
    estimasiKedatangan: findCol(['estimasi kedatangan', 'eta']),
    aktualKedatangan: findCol(['aktual kedatangan', 'actual']),
    supplier: findCol(['supplier', 'vendor', 'toko', 'bukti']),
    notes: findCol(['catatan', 'keterangan', 'note']),
    tahapHuntingLabel: findCol(['tahap hunting', 'tahap']),
    notifikasiKontrolWaktu: findCol(['notifikasi', 'kontrol waktu']),
    kepalaDivisi: findCol(['kepala divisi', 'kadiv']),
    kepalaProyek: findCol(['kepala proyek', 'kpro', 'project']),
  };
}

function parseBannerStats(topRows: string[][]): SheetBannerStats {
  const stats: SheetBannerStats = {};
  const extractNum = (txt: string): number | undefined => {
    const m = txt.replace(/\./g, '').replace(/,/g, '').match(/-?\d+/);
    return m ? Number(m[0]) : undefined;
  };
  for (let r = 0; r < topRows.length; r++) {
    const row = topRows[r] ?? [];
    for (let c = 0; c < row.length; c++) {
      const cell = (row[c] ?? '').replace(/\s+/g, ' ').trim();
      const upper = cell.toUpperCase();
      if (!cell) continue;
      if (upper.includes('CONTROL PR') && upper.includes('OUTSTANDING')) {
        stats.title = cell;
      }
      if (upper.includes('PR OUTSTANDING') && !upper.includes('CONTROL')) {
        const below = topRows[r + 1]?.[c];
        if (below) stats.outstanding = extractNum(below);
      } else if (upper === 'PR BELUM PLAN' || upper.startsWith('PR BELUM PLAN')) {
        const below = topRows[r + 1]?.[c];
        if (below) stats.belumPlan = extractNum(below);
      } else if (upper.startsWith('PR DITEMUKAN')) {
        const below = topRows[r + 1]?.[c];
        if (below) stats.ditemukan = extractNum(below);
      } else if (upper.startsWith('PR TERLAMBAT')) {
        const below = topRows[r + 1]?.[c];
        if (below) stats.terlambat = extractNum(below);
      } else if (upper.startsWith('HO OUTSTANDING')) {
        const below = topRows[r + 1]?.[c];
        if (below) stats.hoOutstanding = extractNum(below);
      } else if (upper.startsWith('HO BELUM PLAN') && stats.hoBelumPlan === undefined) {
        const below = topRows[r + 1]?.[c];
        if (below) stats.hoBelumPlan = extractNum(below);
      } else if (upper.startsWith('HO DITEMUKAN')) {
        const below = topRows[r + 1]?.[c];
        if (below) stats.hoDitemukan = extractNum(below);
      }

      if (
        upper.includes('BELUM PLAN') &&
        !upper.startsWith('PR ') &&
        !upper.startsWith('HO ') &&
        (upper.includes('•') || upper.includes('·') || upper.includes('-'))
      ) {
        stats.belumPlan = stats.belumPlan ?? extractNum(cell);
      }
      if (upper.includes('HUNTING HARI INI')) {
        stats.huntingHariIni = extractNum(cell);
      }
      if (upper.includes('TARGET HARI INI')) {
        stats.targetHariIni = extractNum(cell);
      }
      if (upper.includes('TARGET LEWAT')) {
        stats.targetLewat = extractNum(cell);
      }
      if (
        upper.includes('TINDAK LANJUT') &&
        (upper.includes('•') || upper.includes('·') || upper.includes('-'))
      ) {
        stats.tindakLanjut = extractNum(cell);
      }
      if (upper.includes('ETA LEWAT')) {
        stats.etaLewat = extractNum(cell);
      }
      if (upper.includes('ETA H-1') || upper.includes('ETA HARI INI')) {
        stats.etaHariIni = extractNum(cell);
      }
      if (/\b20\d{2}\b/.test(cell) && /JAN|FEB|MAR|APR|MEI|JUN|JUL|AGU|SEP|OKT|NOV|DES/i.test(cell)) {
        stats.dateLabel = cell;
      }
    }
  }
  return stats;
}

export async function readSheetRows(
  token: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<SheetReadResult> {
  const escapedTab =
    sheetTitle.includes(' ') || /[^a-zA-Z0-9_]/.test(sheetTitle)
      ? `'${sheetTitle.replace(/'/g, "''")}'`
      : sheetTitle;
  const range = `${escapedTab}!A1:AZ3500`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`;

  const data = await fetchGoogleApi<{ values?: string[][] }>(url, token);
  const values = data.values ?? [];

  if (values.length === 0) {
    return {
      spreadsheetId,
      sheetTitle,
      headerRowNumber: 1,
      columnMap: detectColumnMap([], []),
      headers: [],
      rows: [],
      bannerStats: {},
      fetchedAt: new Date().toISOString(),
    };
  }

  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(15, values.length); i++) {
    const joined = (values[i] ?? []).join(' ').toLowerCase();
    if (
      (joined.includes('id pr') || joined.includes('id ho') || joined.includes('no pr')) &&
      (joined.includes('nama part') || joined.includes('unit') || joined.includes('status'))
    ) {
      headerRowIdx = i;
      break;
    }
    if (joined.includes('nama part') && joined.includes('unit')) {
      headerRowIdx = i;
      break;
    }
  }

  const headerRow = values[headerRowIdx] ?? [];
  const groupRow = headerRowIdx > 0 ? values[headerRowIdx - 1] ?? [] : [];
  const columnMap = detectColumnMap(headerRow, groupRow);
  const bannerStats = parseBannerStats(values.slice(0, headerRowIdx));

  const getCell = (row: string[], idx: number): string =>
    idx >= 0 && idx < row.length ? String(row[idx] ?? '').trim() : '';

  const rows: SheetRowItem[] = [];
  for (let i = headerRowIdx + 1; i < values.length; i++) {
    const row = values[i] ?? [];
    const refCode = getCell(row, columnMap.refCode);
    const itemName = getCell(row, columnMap.itemName);
    const unit = getCell(row, columnMap.unit);

    if (!refCode && !itemName) continue;
    if (!refCode && !unit) continue;

    const statusPrRaw = getCell(row, columnMap.statusPr).replace(/^[●•◦🔵🟢🟡🔴⚪]\s*/, '').trim();
    const statusPr = (statusPrRaw || 'OP / DALAM PROSES').toUpperCase();
    const startHuntingDate = normalizeDateToIso(getCell(row, columnMap.startHuntingDate));
    const lokalH: HuntingCheckStatus[] = [
      normalizeCheck(getCell(row, columnMap.lokalH[0])),
      normalizeCheck(getCell(row, columnMap.lokalH[1])),
      normalizeCheck(getCell(row, columnMap.lokalH[2])),
    ];
    const onlineH: HuntingCheckStatus[] = [
      normalizeCheck(getCell(row, columnMap.onlineH[0])),
      normalizeCheck(getCell(row, columnMap.onlineH[1])),
      normalizeCheck(getCell(row, columnMap.onlineH[2])),
    ];
    const lnH: HuntingCheckStatus[] = [
      normalizeCheck(getCell(row, columnMap.lnH[0])),
      normalizeCheck(getCell(row, columnMap.lnH[1])),
      normalizeCheck(getCell(row, columnMap.lnH[2])),
      normalizeCheck(getCell(row, columnMap.lnH[3])),
      normalizeCheck(getCell(row, columnMap.lnH[4])),
      normalizeCheck(getCell(row, columnMap.lnH[5])),
    ];

    const tindakLanjutPurchasing = getCell(row, columnMap.tindakLanjutPurchasing);
    const tahapHuntingLabel = getCell(row, columnMap.tahapHuntingLabel);
    const notifikasiKontrolWaktu = getCell(row, columnMap.notifikasiKontrolWaktu);

    const isHunted =
      deriveIsHunted({ startHuntingDate, lokalH, onlineH, lnH, statusPr }) ||
      Boolean(tindakLanjutPurchasing) ||
      Boolean(tahapHuntingLabel);

    let stage = normalizeStage(tahapHuntingLabel);
    if (statusPr === 'DONE') stage = 'SELESAI';
    else if (statusPr === 'BARANG DATANG') stage = 'BARANG DATANG';
    else if (statusPr === 'SUDAH DIBELI') stage = 'SUDAH DIBELI';
    else if (
      statusPr === 'DITEMUKAN' ||
      lokalH.includes('DITEMUKAN') ||
      onlineH.includes('DITEMUKAN') ||
      lnH.includes('DITEMUKAN')
    ) {
      stage = 'DITEMUKAN';
    } else if (lnH.some(Boolean)) stage = 'HUNTING LN';
    else if (onlineH.some(Boolean)) stage = 'HUNTING ONLINE';
    else if (lokalH.some(Boolean) || startHuntingDate) stage = 'HUNTING LOKAL';

    const sheetRowNumber = i + 1;
    rows.push({
      id: `sheet-r${sheetRowNumber}-${refCode || i}`,
      ownerId: 'google-sheets',
      sheetRowNumber,
      recordType: refCode.toUpperCase().startsWith('HO') ? 'HO' : 'PR',
      refCode: refCode || `ROW-${sheetRowNumber}`,
      dateIn: normalizeDateToIso(getCell(row, columnMap.dateIn)),
      unit: unit || '—',
      division: getCell(row, columnMap.division),
      itemName: itemName || '—',
      partNumber: getCell(row, columnMap.partNumber),
      statusPr,
      qtyText: getCell(row, columnMap.qtyText) || '1 pc',
      ageDaysRaw: getCell(row, columnMap.ageDays),
      pic: (getCell(row, columnMap.pic) || 'BELUM PIC').toUpperCase(),
      startHuntingDate,
      targetLocalOnline: normalizeDateToIso(getCell(row, columnMap.targetLocalOnline)),
      targetLn: normalizeDateToIso(getCell(row, columnMap.targetLn)),
      lokalH,
      onlineH,
      lnH,
      persamaanPart: getCell(row, columnMap.persamaanPart),
      tindakLanjutPurchasing,
      delegasiMulaiDate: normalizeDateToIso(getCell(row, columnMap.delegasiMulaiDate)),
      delegasiSelesaiDate: normalizeDateToIso(getCell(row, columnMap.delegasiSelesaiDate)),
      tanggalPembelian: normalizeDateToIso(getCell(row, columnMap.tanggalPembelian)),
      estimasiKedatangan: normalizeDateToIso(getCell(row, columnMap.estimasiKedatangan)),
      aktualKedatangan: normalizeDateToIso(getCell(row, columnMap.aktualKedatangan)),
      tahapHuntingLabel,
      notifikasiKontrolWaktu,
      kepalaDivisi: getCell(row, columnMap.kepalaDivisi),
      kepalaProyek: getCell(row, columnMap.kepalaProyek),
      stage,
      isHunted,
      supplier: getCell(row, columnMap.supplier),
      etaDate: normalizeDateToIso(getCell(row, columnMap.estimasiKedatangan)),
      priceEstimate: 0,
      notes: getCell(row, columnMap.notes),
    });
  }

  return {
    spreadsheetId,
    sheetTitle,
    headerRowNumber: headerRowIdx + 1,
    columnMap,
    headers: headerRow.map((h) => String(h ?? '').trim()),
    rows,
    bannerStats,
    fetchedAt: new Date().toISOString(),
  };
}

export async function updateSheetCellsBatch(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowNumber: number,
  updates: Array<{ colIndex: number; value: string }>
): Promise<void> {
  const valid = updates.filter((u) => u.colIndex >= 0);
  if (valid.length === 0) return;

  const escapedTab =
    sheetTitle.includes(' ') || /[^a-zA-Z0-9_]/.test(sheetTitle)
      ? `'${sheetTitle.replace(/'/g, "''")}'`
      : sheetTitle;

  const data = valid.map((u) => ({
    range: `${escapedTab}!${colIndexToLetter(u.colIndex)}${rowNumber}`,
    values: [[u.value]],
  }));

  await fetchGoogleApi(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data,
      }),
    }
  );
}

export async function appendSheetRowFromItem(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  columnMap: SheetColumnMap,
  headerLength: number,
  item: HuntingItemInput
): Promise<void> {
  const maxCol = Math.max(
    headerLength - 1,
    columnMap.refCode,
    columnMap.dateIn,
    columnMap.unit,
    columnMap.division,
    columnMap.itemName,
    columnMap.statusPr,
    columnMap.qtyText,
    columnMap.pic,
    columnMap.startHuntingDate,
    columnMap.targetLocalOnline,
    columnMap.targetLn,
    ...columnMap.lokalH,
    ...columnMap.onlineH,
    ...columnMap.lnH,
    columnMap.supplier,
    columnMap.notes,
    columnMap.tahapHuntingLabel,
    columnMap.kepalaDivisi,
    columnMap.kepalaProyek,
    0
  );

  const rowValues = Array<string>(maxCol + 1).fill('');
  const set = (idx: number, val: string) => {
    if (idx >= 0) rowValues[idx] = val;
  };

  set(columnMap.refCode, item.refCode);
  set(columnMap.dateIn, item.dateIn ? isoToSheetDate(item.dateIn) : '');
  set(columnMap.unit, item.unit);
  set(columnMap.division, item.division);
  set(columnMap.itemName, item.itemName);
  set(columnMap.partNumber, item.partNumber);
  set(columnMap.statusPr, item.statusPr);
  set(columnMap.qtyText, item.qtyText);
  set(columnMap.pic, item.pic);
  set(columnMap.startHuntingDate, item.startHuntingDate ? isoToSheetDate(item.startHuntingDate) : '');
  set(columnMap.targetLocalOnline, item.targetLocalOnline ? isoToSheetDate(item.targetLocalOnline) : '');
  set(columnMap.targetLn, item.targetLn ? isoToSheetDate(item.targetLn) : '');
  columnMap.lokalH.forEach((idx, i) => set(idx, item.lokalH[i] ?? ''));
  columnMap.onlineH.forEach((idx, i) => set(idx, item.onlineH[i] ?? ''));
  columnMap.lnH.forEach((idx, i) => set(idx, item.lnH[i] ?? ''));
  set(columnMap.supplier, item.supplier);
  set(columnMap.notes, item.notes);

  const escapedTab =
    sheetTitle.includes(' ') || /[^a-zA-Z0-9_]/.test(sheetTitle)
      ? `'${sheetTitle.replace(/'/g, "''")}'`
      : sheetTitle;

  await fetchGoogleApi(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${escapedTab}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
}
