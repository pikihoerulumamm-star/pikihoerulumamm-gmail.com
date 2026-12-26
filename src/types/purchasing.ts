export interface PrSummary {
  totalPr: number;
  done: number;
  outstanding: number;
  cancel: number;
  belumPic: number;
  etaTerlambat: number;
  belumAdaPlan: number;
  decemberLabel: string;
  decemberTotal: number;
  decemberDone: number;
  decemberOutstanding: number;
  decemberCancel: number;
}

export interface HoSummary {
  totalHunting: number;
  done: number;
  outstanding: number;
  onProgress: number;
  belumStatus: number;
  targetTerlambat: number;
}

export interface PicPrRecord {
  pic: string;
  koordinator: string | null;
  unitPenugasan: number | null;
  outstanding: number;
  belumPlan: number;
  lokalOnline: number;
  ln: number;
  ditemukan: number;
  dibeli: number;
  datang: number;
}

export interface PicHoRecord {
  pic: string;
  total: number;
  done: number;
  outstanding: number;
  onProgress: number;
  terlambat: number;
}

export interface ReminderItem {
  id: string;
  label: string;
  count: number;
  priority: 'high' | 'medium' | 'normal';
  description: string;
}

export interface HuntingStageItem {
  id: string;
  label: string;
  count: number;
}

export interface HuntingActivityRecord {
  pic: string;
  lokalH1H3: number;
  onlineH1H3: number;
  lnH1H6: number;
  pembelian: number;
}

export interface UnitCount {
  unit: string;
  count: number;
}

export interface PurchasingSnapshot {
  organization: string;
  reportDate: string;
  reportIsoDate?: string;
  sourceFileName: string;
  notes?: string;
  prSummary: PrSummary;
  hoSummary: HoSummary;
  picPr: PicPrRecord[];
  picHo: PicHoRecord[];
  reminders: ReminderItem[];
  huntingStages: HuntingStageItem[];
  huntingActivity: HuntingActivityRecord[];
  topUnitsPr: UnitCount[];
  topUnitsHo: UnitCount[];
}

export interface StoredSnapshot extends PurchasingSnapshot {
  id: string;
  ownerId: string;
  reportIsoDate: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type HuntingItemStage =
  | 'BELUM MULAI'
  | 'HUNTING LOKAL'
  | 'HUNTING ONLINE'
  | 'HUNTING LN'
  | 'DELEGASI LAPANGAN'
  | 'CARI PERSAMAAN'
  | 'PERSAMAAN DISETUJUI'
  | 'DITEMUKAN'
  | 'SUDAH DIBELI'
  | 'BARANG DATANG'
  | 'SELESAI';

export const HUNTING_ITEM_STAGES: HuntingItemStage[] = [
  'BELUM MULAI',
  'HUNTING LOKAL',
  'HUNTING ONLINE',
  'HUNTING LN',
  'DELEGASI LAPANGAN',
  'CARI PERSAMAAN',
  'PERSAMAAN DISETUJUI',
  'DITEMUKAN',
  'SUDAH DIBELI',
  'BARANG DATANG',
  'SELESAI',
];

export type HuntingCheckStatus = '' | 'TIDAK DITEMUKAN' | 'DITEMUKAN' | 'PROSES';

export const HUNTING_CHECK_OPTIONS: HuntingCheckStatus[] = [
  '',
  'TIDAK DITEMUKAN',
  'PROSES',
  'DITEMUKAN',
];

export const PR_STATUS_OPTIONS = [
  'OP / DALAM PROSES',
  'BELUM MULAI',
  'DITEMUKAN',
  'SUDAH DIBELI',
  'BARANG DATANG',
  'DONE',
  'CANCEL',
] as const;

export interface HuntingItemInput {
  recordType: 'PR' | 'HO';
  refCode: string;
  dateIn: string;
  unit: string;
  division: string;
  itemName: string;
  partNumber: string;
  statusPr: string;
  qtyText: string;
  pic: string;
  startHuntingDate: string;
  targetLocalOnline: string;
  targetLn: string;
  lokalH: HuntingCheckStatus[];
  onlineH: HuntingCheckStatus[];
  lnH: HuntingCheckStatus[];
  stage: HuntingItemStage;
  supplier: string;
  etaDate: string;
  priceEstimate: number;
  notes: string;
}

export interface HuntingItem extends HuntingItemInput {
  id: string;
  ownerId: string;
  isHunted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NavSection =
  | 'overview'
  | 'details'
  | 'history'
  | 'units'
  | 'pic'
  | 'data';
