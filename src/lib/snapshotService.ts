import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { PurchasingSnapshot, StoredSnapshot } from '../types/purchasing';

const MAX_LIST_SMALL = 50;
const MAX_LIST_UNITS = 200;

function clampStr(value: string | undefined | null, maxLen: number, fallback = ''): string {
  const safe = (value ?? fallback).toString().trim();
  return safe.length > maxLen ? safe.slice(0, maxLen) : safe;
}

function clampCount(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(100000000, Math.round(num));
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 120);
  return cleaned || `snap-${Date.now()}`;
}

export function isoToIndoLabel(isoDate: string): string {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate.toUpperCase();
  const [, year, monthStr, dayStr] = match;
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  return `${Number(dayStr)} ${months[monthIdx]} ${year}`;
}

export function parseIndoLabelToIso(label: string, fallback = '2026-12-25'): string {
  const map: Record<string, string> = {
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
  const m = label.trim().toUpperCase().match(/(\d{1,2})\s+([A-Z]{3,})\s+(\d{4})/);
  if (!m) return fallback;
  const day = m[1].padStart(2, '0');
  const mon = map[m[2].slice(0, 3)] ?? '12';
  const year = m[3];
  return `${year}-${mon}-${day}`;
}

export function sanitizeSnapshotPayload(
  snapshot: PurchasingSnapshot,
  ownerId: string,
  id: string,
  isoDate?: string,
  notes?: string
): Omit<StoredSnapshot, 'createdAt' | 'updatedAt'> {
  const safeIso =
    isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
      ? isoDate
      : parseIndoLabelToIso(snapshot.reportDate);

  return {
    id: sanitizeId(id),
    ownerId: sanitizeId(ownerId),
    organization: clampStr(snapshot.organization, 100, 'Stanley Marthin'),
    reportDate: clampStr(snapshot.reportDate, 40, isoToIndoLabel(safeIso)),
    reportIsoDate: safeIso,
    sourceFileName: clampStr(snapshot.sourceFileName, 160, 'Input Manual'),
    notes: clampStr(notes ?? snapshot.notes ?? '', 500, ''),
    prSummary: {
      totalPr: clampCount(snapshot.prSummary.totalPr),
      done: clampCount(snapshot.prSummary.done),
      outstanding: clampCount(snapshot.prSummary.outstanding),
      cancel: clampCount(snapshot.prSummary.cancel),
      belumPic: clampCount(snapshot.prSummary.belumPic),
      etaTerlambat: clampCount(snapshot.prSummary.etaTerlambat),
      belumAdaPlan: clampCount(snapshot.prSummary.belumAdaPlan),
      decemberLabel: clampStr(snapshot.prSummary.decemberLabel, 60, 'Desember 2026'),
      decemberTotal: clampCount(snapshot.prSummary.decemberTotal),
      decemberDone: clampCount(snapshot.prSummary.decemberDone),
      decemberOutstanding: clampCount(snapshot.prSummary.decemberOutstanding),
      decemberCancel: clampCount(snapshot.prSummary.decemberCancel),
    },
    hoSummary: {
      totalHunting: clampCount(snapshot.hoSummary.totalHunting),
      done: clampCount(snapshot.hoSummary.done),
      outstanding: clampCount(snapshot.hoSummary.outstanding),
      onProgress: clampCount(snapshot.hoSummary.onProgress),
      belumStatus: clampCount(snapshot.hoSummary.belumStatus),
      targetTerlambat: clampCount(snapshot.hoSummary.targetTerlambat),
    },
    picPr: snapshot.picPr.slice(0, MAX_LIST_SMALL).map((p) => ({
      pic: clampStr(p.pic, 60, 'PIC'),
      koordinator: p.koordinator ? clampStr(p.koordinator, 60) : null,
      unitPenugasan: p.unitPenugasan === null ? null : clampCount(p.unitPenugasan),
      outstanding: clampCount(p.outstanding),
      belumPlan: clampCount(p.belumPlan),
      lokalOnline: clampCount(p.lokalOnline),
      ln: clampCount(p.ln),
      ditemukan: clampCount(p.ditemukan),
      dibeli: clampCount(p.dibeli),
      datang: clampCount(p.datang),
    })),
    picHo: snapshot.picHo.slice(0, MAX_LIST_SMALL).map((p) => ({
      pic: clampStr(p.pic, 60, 'PIC'),
      total: clampCount(p.total),
      done: clampCount(p.done),
      outstanding: clampCount(p.outstanding),
      onProgress: clampCount(p.onProgress),
      terlambat: clampCount(p.terlambat),
    })),
    reminders: snapshot.reminders.slice(0, MAX_LIST_SMALL).map((r) => ({
      id: clampStr(r.id, 64, `rem-${Date.now()}`),
      label: clampStr(r.label, 80, 'Reminder'),
      count: clampCount(r.count),
      priority: r.priority === 'high' || r.priority === 'medium' ? r.priority : 'normal',
      description: clampStr(r.description, 220, ''),
    })),
    huntingStages: snapshot.huntingStages.slice(0, MAX_LIST_SMALL).map((s) => ({
      id: clampStr(s.id, 64, `stage-${Date.now()}`),
      label: clampStr(s.label, 80, 'Tahap'),
      count: clampCount(s.count),
    })),
    huntingActivity: snapshot.huntingActivity.slice(0, MAX_LIST_SMALL).map((a) => ({
      pic: clampStr(a.pic, 60, 'PIC'),
      lokalH1H3: clampCount(a.lokalH1H3),
      onlineH1H3: clampCount(a.onlineH1H3),
      lnH1H6: clampCount(a.lnH1H6),
      pembelian: clampCount(a.pembelian),
    })),
    topUnitsPr: snapshot.topUnitsPr.slice(0, MAX_LIST_UNITS).map((u) => ({
      unit: clampStr(u.unit, 120, 'UNIT'),
      count: clampCount(u.count),
    })),
    topUnitsHo: snapshot.topUnitsHo.slice(0, MAX_LIST_UNITS).map((u) => ({
      unit: clampStr(u.unit, 120, 'UNIT'),
      count: clampCount(u.count),
    })),
  };
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: clampStr(user.displayName, 120, user.email?.split('@')[0] || 'Pengguna'),
        email: clampStr(user.email, 180, 'user@example.com'),
        photoURL: clampStr(user.photoURL, 500, ''),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: clampStr(user.displayName, 120, user.email?.split('@')[0] || 'Pengguna'),
        email: clampStr(user.email, 180, existing.data().email || 'user@example.com'),
        photoURL: clampStr(user.photoURL, 500, ''),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserSnapshots(
  uid: string,
  onData: (snapshots: StoredSnapshot[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `users/${uid}/snapshots`;
  const q = query(
    collection(db, 'users', uid, 'snapshots'),
    where('ownerId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: StoredSnapshot[] = snap.docs
        .map((d) => ({
          ...(d.data() as StoredSnapshot),
          id: d.id,
        }))
        .sort((a, b) => {
          const dateCmp = (b.reportIsoDate || '').localeCompare(a.reportIsoDate || '');
          if (dateCmp !== 0) return dateCmp;
          return (b.id || '').localeCompare(a.id || '');
        });
      onData(items);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createSnapshotDoc(
  uid: string,
  snapshot: PurchasingSnapshot,
  snapshotId: string,
  isoDate?: string,
  notes?: string
): Promise<string> {
  if (!auth.currentUser) throw new Error('User is not authenticated.');
  const safeId = sanitizeId(snapshotId);
  const path = `users/${uid}/snapshots/${safeId}`;
  const payload = sanitizeSnapshotPayload(snapshot, uid, safeId, isoDate, notes);
  try {
    await setDoc(doc(db, 'users', uid, 'snapshots', safeId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSnapshotDoc(
  uid: string,
  snapshotId: string,
  snapshot: PurchasingSnapshot,
  isoDate?: string,
  notes?: string
): Promise<void> {
  if (!auth.currentUser) throw new Error('User is not authenticated.');
  const safeId = sanitizeId(snapshotId);
  const path = `users/${uid}/snapshots/${safeId}`;
  const sanitized = sanitizeSnapshotPayload(snapshot, uid, safeId, isoDate, notes);
  try {
    await updateDoc(doc(db, 'users', uid, 'snapshots', safeId), {
      organization: sanitized.organization,
      reportDate: sanitized.reportDate,
      reportIsoDate: sanitized.reportIsoDate,
      sourceFileName: sanitized.sourceFileName,
      notes: sanitized.notes,
      prSummary: sanitized.prSummary,
      hoSummary: sanitized.hoSummary,
      picPr: sanitized.picPr,
      picHo: sanitized.picHo,
      reminders: sanitized.reminders,
      huntingStages: sanitized.huntingStages,
      huntingActivity: sanitized.huntingActivity,
      topUnitsPr: sanitized.topUnitsPr,
      topUnitsHo: sanitized.topUnitsHo,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSnapshotDoc(uid: string, snapshotId: string): Promise<void> {
  if (!auth.currentUser) throw new Error('User is not authenticated.');
  const safeId = sanitizeId(snapshotId);
  const path = `users/${uid}/snapshots/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'snapshots', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedInitialSnapshotIfEmpty(
  uid: string,
  initial: PurchasingSnapshot
): Promise<boolean> {
  const path = `users/${uid}/snapshots`;
  try {
    const q = query(
      collection(db, 'users', uid, 'snapshots'),
      where('ownerId', '==', uid),
      limit(1)
    );
    const existing = await getDocs(q);
    if (!existing.empty) return false;
    await createSnapshotDoc(
      uid,
      initial,
      'snap-2026-12-25',
      '2026-12-25',
      'Snapshot awal dari file DASHBOARD_CONTROL_PURCHASING_3.csv'
    );
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
