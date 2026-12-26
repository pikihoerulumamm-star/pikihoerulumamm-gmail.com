import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  HUNTING_ITEM_STAGES,
  HuntingCheckStatus,
  HuntingItem,
  HuntingItemInput,
  HuntingItemStage,
} from '../types/purchasing';

function clampStr(value: string | undefined | null, maxLen: number, fallback = ''): string {
  const safe = (value ?? fallback).toString().trim();
  return safe.length > maxLen ? safe.slice(0, maxLen) : safe;
}

function clampNum(value: unknown, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.round(n));
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

function normalizeCheck(raw: string | undefined): HuntingCheckStatus {
  const u = (raw ?? '').trim().toUpperCase();
  if (u.includes('TIDAK')) return 'TIDAK DITEMUKAN';
  if (u.includes('DITEMUKAN') || u.includes('ADA') || u === 'OK') return 'DITEMUKAN';
  if (u.includes('PROSES') || u.includes('CEK')) return 'PROSES';
  return '';
}

function normalizeCheckArray(arr: unknown, length: number): HuntingCheckStatus[] {
  const src = Array.isArray(arr) ? arr : [];
  return Array.from({ length }, (_, idx) => normalizeCheck(String(src[idx] ?? '')));
}

export function normalizeStage(raw: string | undefined): HuntingItemStage {
  const s = (raw ?? '').trim().toUpperCase();
  if ((HUNTING_ITEM_STAGES as string[]).includes(s)) return s as HuntingItemStage;
  if (s.includes('DATANG') || s.includes('TIBA')) return 'BARANG DATANG';
  if (s.includes('SELESAI') || s.includes('DONE')) return 'SELESAI';
  if (s.includes('BELI') || s.includes('PO')) return 'SUDAH DIBELI';
  if (s.includes('TEMU') && !s.includes('TIDAK')) return 'DITEMUKAN';
  if (s.includes('SETUJU')) return 'PERSAMAAN DISETUJUI';
  if (s.includes('PERSAMAAN')) return 'CARI PERSAMAAN';
  if (s.includes('DELEGASI') || s.includes('LAPANGAN')) return 'DELEGASI LAPANGAN';
  if (s.includes('LN') || s.includes('LUAR')) return 'HUNTING LN';
  if (s.includes('ONLINE')) return 'HUNTING ONLINE';
  if (s.includes('LOKAL') || s.includes('HUNTING')) return 'HUNTING LOKAL';
  return 'BELUM MULAI';
}

export function deriveIsHunted(item: {
  startHuntingDate: string;
  lokalH: HuntingCheckStatus[];
  onlineH: HuntingCheckStatus[];
  lnH: HuntingCheckStatus[];
  statusPr: string;
}): boolean {
  if (item.startHuntingDate) return true;
  if (item.lokalH.some(Boolean)) return true;
  if (item.onlineH.some(Boolean)) return true;
  if (item.lnH.some(Boolean)) return true;
  if (['DITEMUKAN', 'SUDAH DIBELI', 'BARANG DATANG', 'DONE'].includes(item.statusPr.toUpperCase())) {
    return true;
  }
  return false;
}

export function sanitizeItemInput(input: HuntingItemInput): HuntingItemInput & { isHunted: boolean } {
  const lokalH = normalizeCheckArray(input.lokalH, 3);
  const onlineH = normalizeCheckArray(input.onlineH, 3);
  const lnH = normalizeCheckArray(input.lnH, 6);
  const startHuntingDate = clampStr(input.startHuntingDate, 20, '');
  const statusPr = clampStr(input.statusPr, 40, 'OP / DALAM PROSES').toUpperCase();
  const isHunted = deriveIsHunted({ startHuntingDate, lokalH, onlineH, lnH, statusPr });

  let derivedStage: HuntingItemStage = normalizeStage(input.stage);
  if (statusPr === 'DONE') derivedStage = 'SELESAI';
  else if (statusPr === 'BARANG DATANG') derivedStage = 'BARANG DATANG';
  else if (statusPr === 'SUDAH DIBELI') derivedStage = 'SUDAH DIBELI';
  else if (statusPr === 'DITEMUKAN' || lokalH.includes('DITEMUKAN') || onlineH.includes('DITEMUKAN') || lnH.includes('DITEMUKAN')) {
    derivedStage = 'DITEMUKAN';
  } else if (lnH.some(Boolean)) derivedStage = 'HUNTING LN';
  else if (onlineH.some(Boolean)) derivedStage = 'HUNTING ONLINE';
  else if (lokalH.some(Boolean) || startHuntingDate) derivedStage = 'HUNTING LOKAL';

  return {
    recordType: input.recordType === 'HO' ? 'HO' : 'PR',
    refCode: clampStr(input.refCode, 60, `PR-ALL-${Date.now().toString().slice(-5)}`),
    dateIn: clampStr(input.dateIn, 20, ''),
    unit: clampStr(input.unit, 120, 'UNIT'),
    division: clampStr(input.division, 80, ''),
    itemName: clampStr(input.itemName, 200, 'PART'),
    partNumber: clampStr(input.partNumber, 80, ''),
    statusPr,
    qtyText: clampStr(input.qtyText, 30, '1 pc'),
    pic: clampStr(input.pic, 60, 'BELUM PIC').toUpperCase(),
    startHuntingDate,
    targetLocalOnline: clampStr(input.targetLocalOnline, 20, ''),
    targetLn: clampStr(input.targetLn, 20, ''),
    lokalH,
    onlineH,
    lnH,
    stage: derivedStage,
    isHunted,
    supplier: clampStr(input.supplier, 120, ''),
    etaDate: clampStr(input.etaDate, 20, ''),
    priceEstimate: clampNum(input.priceEstimate, 100000000000),
    notes: clampStr(input.notes, 400, ''),
  };
}

export function subscribeHuntingItems(
  uid: string,
  onData: (items: HuntingItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `users/${uid}/items`;
  const q = query(
    collection(db, 'users', uid, 'items'),
    where('ownerId', '==', uid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: HuntingItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            ...(data as HuntingItem),
            id: d.id,
            lokalH: normalizeCheckArray(data.lokalH, 3),
            onlineH: normalizeCheckArray(data.onlineH, 3),
            lnH: normalizeCheckArray(data.lnH, 6),
            dateIn: String(data.dateIn ?? ''),
            division: String(data.division ?? ''),
            statusPr: String(data.statusPr ?? 'OP / DALAM PROSES'),
            qtyText: String(data.qtyText ?? '1 pc'),
            startHuntingDate: String(data.startHuntingDate ?? ''),
            targetLocalOnline: String(data.targetLocalOnline ?? ''),
            targetLn: String(data.targetLn ?? ''),
          };
        })
        .sort((a, b) => a.refCode.localeCompare(b.refCode, 'en', { numeric: true }));
      onData(rows);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createHuntingItem(
  uid: string,
  input: HuntingItemInput
): Promise<string> {
  if (!auth.currentUser) throw new Error('User is not authenticated.');
  const id = sanitizeId(`itm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const path = `users/${uid}/items/${id}`;
  const clean = sanitizeItemInput(input);
  try {
    await setDoc(doc(db, 'users', uid, 'items', id), {
      id,
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateHuntingItem(
  uid: string,
  itemId: string,
  input: HuntingItemInput
): Promise<void> {
  if (!auth.currentUser) throw new Error('User is not authenticated.');
  const safeId = sanitizeId(itemId);
  const path = `users/${uid}/items/${safeId}`;
  const clean = sanitizeItemInput(input);
  try {
    await updateDoc(doc(db, 'users', uid, 'items', safeId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHuntingItem(uid: string, itemId: string): Promise<void> {
  if (!auth.currentUser) throw new Error('User is not authenticated.');
  const safeId = sanitizeId(itemId);
  const path = `users/${uid}/items/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'items', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchImportHuntingItems(
  uid: string,
  inputs: HuntingItemInput[]
): Promise<number> {
  if (!auth.currentUser) throw new Error('User is not authenticated.');
  const capped = inputs.slice(0, 100);
  if (capped.length === 0) return 0;
  const path = `users/${uid}/items`;
  try {
    const batch = writeBatch(db);
    capped.forEach((raw, idx) => {
      const id = sanitizeId(
        `itm-${raw.refCode.toLowerCase()}-${idx}-${Math.random().toString(36).slice(2, 5)}`
      );
      const clean = sanitizeItemInput(raw);
      batch.set(doc(db, 'users', uid, 'items', id), {
        id,
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return capped.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function parseLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === ';') && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function normalizeDateToIso(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return '';
}

export function parseDetailItemsCsv(csvText: string): HuntingItemInput[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  // Find header row (supports Google Sheet rows with title banner above row 5)
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(10, lines.length); i++) {
    const lower = lines[i].toLowerCase();
    if (lower.includes('id pr') || lower.includes('nama part') || lower.includes('nama barang')) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = parseLine(lines[headerRowIdx]).map((h) => h.toLowerCase());
  const findCol = (keywords: string[]) =>
    headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));

  const refIdx = findCol(['id pr', 'id ho', 'no pr', 'no ho', 'ref', 'kode']);
  const dateInIdx = findCol(['tanggal pr', 'tgl masuk', 'date in', 'tanggal masuk']);
  const unitIdx = findCol(['unit', 'mobil', 'kendaraan']);
  const divIdx = findCol(['divisi', 'division']);
  const nameIdx = findCol(['nama part', 'nama barang', 'barang', 'item', 'deskripsi']);
  const statusIdx = findCol(['status pr', 'status']);
  const qtyIdx = findCol(['qty item', 'qty', 'jumlah']);
  const picIdx = findCol(['pic purchasing', 'pic']);
  const startIdx = findCol(['mulai hunting', 'start hunting']);
  const tgtLoIdx = findCol(['target lokal', 'target local']);
  const tgtLnIdx = findCol(['target ln']);
  const l1 = findCol(['lokal · h1', 'lokal h1', 'lokal • h1']);
  const l2 = findCol(['lokal · h2', 'lokal h2', 'lokal • h2']);
  const l3 = findCol(['lokal · h3', 'lokal h3', 'lokal • h3']);
  const o1 = findCol(['online · h1', 'online h1', 'online • h1']);
  const o2 = findCol(['online · h2', 'online h2', 'online • h2']);
  const o3 = findCol(['online · h3', 'online h3', 'online • h3']);
  const n1 = findCol(['ln · h1', 'ln h1', 'ln • h1']);
  const n2 = findCol(['ln · h2', 'ln h2', 'ln • h2']);
  const n3 = findCol(['ln · h3', 'ln h3', 'ln • h3']);
  const n4 = findCol(['ln · h4', 'ln h4', 'ln • h4']);
  const n5 = findCol(['ln · h5', 'ln h5', 'ln • h5']);
  const n6 = findCol(['ln · h6', 'ln h6', 'ln • h6']);
  const supIdx = findCol(['supplier', 'toko', 'vendor']);
  const noteIdx = findCol(['catatan', 'note', 'keterangan']);

  const parsed: HuntingItemInput[] = [];
  for (let i = headerRowIdx + 1; i < lines.length && parsed.length < 100; i++) {
    const cols = parseLine(lines[i]);
    const itemName = nameIdx !== -1 ? cols[nameIdx] : '';
    const refCode = refIdx !== -1 ? cols[refIdx] : '';
    if (!itemName && !refCode) continue;

    const lokalH: HuntingCheckStatus[] = [
      l1 !== -1 ? normalizeCheck(cols[l1]) : '',
      l2 !== -1 ? normalizeCheck(cols[l2]) : '',
      l3 !== -1 ? normalizeCheck(cols[l3]) : '',
    ];
    const onlineH: HuntingCheckStatus[] = [
      o1 !== -1 ? normalizeCheck(cols[o1]) : '',
      o2 !== -1 ? normalizeCheck(cols[o2]) : '',
      o3 !== -1 ? normalizeCheck(cols[o3]) : '',
    ];
    const lnH: HuntingCheckStatus[] = [
      n1 !== -1 ? normalizeCheck(cols[n1]) : '',
      n2 !== -1 ? normalizeCheck(cols[n2]) : '',
      n3 !== -1 ? normalizeCheck(cols[n3]) : '',
      n4 !== -1 ? normalizeCheck(cols[n4]) : '',
      n5 !== -1 ? normalizeCheck(cols[n5]) : '',
      n6 !== -1 ? normalizeCheck(cols[n6]) : '',
    ];

    parsed.push({
      recordType: refCode.toUpperCase().startsWith('HO') ? 'HO' : 'PR',
      refCode: refCode || `PR-IMP-${i}`,
      dateIn: dateInIdx !== -1 ? normalizeDateToIso(cols[dateInIdx]) : '',
      unit: unitIdx !== -1 ? cols[unitIdx] || 'UNIT' : 'UNIT',
      division: divIdx !== -1 ? cols[divIdx] || '' : '',
      itemName: itemName || 'ITEM',
      partNumber: '',
      statusPr: statusIdx !== -1 ? (cols[statusIdx] || 'OP / DALAM PROSES').toUpperCase() : 'OP / DALAM PROSES',
      qtyText: qtyIdx !== -1 ? cols[qtyIdx] || '1 pc' : '1 pc',
      pic: picIdx !== -1 ? (cols[picIdx] || 'BELUM PIC').toUpperCase() : 'BELUM PIC',
      startHuntingDate: startIdx !== -1 ? normalizeDateToIso(cols[startIdx]) : '',
      targetLocalOnline: tgtLoIdx !== -1 ? normalizeDateToIso(cols[tgtLoIdx]) : '',
      targetLn: tgtLnIdx !== -1 ? normalizeDateToIso(cols[tgtLnIdx]) : '',
      lokalH,
      onlineH,
      lnH,
      stage: lokalH.some(Boolean) ? 'HUNTING LOKAL' : 'BELUM MULAI',
      supplier: supIdx !== -1 ? cols[supIdx] || '' : '',
      etaDate: '',
      priceEstimate: 0,
      notes: noteIdx !== -1 ? cols[noteIdx] || '' : '',
    });
  }
  return parsed;
}

export function exportDetailItemsCsv(items: HuntingItem[]): string {
  const header =
    'ID PR,TANGGAL PR MASUK,UNIT,DIVISI,NAMA PART,STATUS PR,QTY ITEM,PIC PURCHASING,MULAI HUNTING,TARGET LOKAL & ONLINE,TARGET LN,LOKAL · H1,LOKAL · H2,LOKAL · H3,ONLINE · H1,ONLINE · H2,ONLINE · H3,LN · H1,LN · H2,LN · H3,LN · H4,LN · H5,LN · H6,SUPPLIER,CATATAN';
  const rows = items.map((it) =>
    [
      `"${it.refCode}"`,
      it.dateIn,
      `"${it.unit.replace(/"/g, '""')}"`,
      `"${it.division.replace(/"/g, '""')}"`,
      `"${it.itemName.replace(/"/g, '""')}"`,
      `"${it.statusPr}"`,
      `"${it.qtyText}"`,
      `"${it.pic}"`,
      it.startHuntingDate,
      it.targetLocalOnline,
      it.targetLn,
      ...it.lokalH,
      ...it.onlineH,
      ...it.lnH,
      `"${it.supplier.replace(/"/g, '""')}"`,
      `"${it.notes.replace(/"/g, '""')}"`,
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
