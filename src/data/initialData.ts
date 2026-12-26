import { PurchasingSnapshot } from '../types/purchasing';

export const STORAGE_KEY = 'stanley_marthin_purchasing_v1';

export const INITIAL_SNAPSHOT: PurchasingSnapshot = {
  organization: 'Stanley Marthin',
  reportDate: '25 DES 2026',
  sourceFileName: 'DASHBOARD_CONTROL_PURCHASING_3.csv',
  prSummary: {
    totalPr: 5361,
    done: 3361,
    outstanding: 920,
    cancel: 1065,
    belumPic: 57,
    etaTerlambat: 0,
    belumAdaPlan: 561,
    decemberLabel: 'Desember 2026',
    decemberTotal: 259,
    decemberDone: 101,
    decemberOutstanding: 128,
    decemberCancel: 30,
  },
  hoSummary: {
    totalHunting: 142,
    done: 87,
    outstanding: 42,
    onProgress: 23,
    belumStatus: 19,
    targetTerlambat: 1,
  },
  picPr: [
    {
      pic: 'DERI',
      koordinator: 'TAUFIK',
      unitPenugasan: 7,
      outstanding: 17,
      belumPlan: 0,
      lokalOnline: 1,
      ln: 7,
      ditemukan: 0,
      dibeli: 0,
      datang: 0,
    },
    {
      pic: 'IQBAL',
      koordinator: 'YUDHA',
      unitPenugasan: 8,
      outstanding: 277,
      belumPlan: 266,
      lokalOnline: 0,
      ln: 3,
      ditemukan: 0,
      dibeli: 0,
      datang: 0,
    },
    {
      pic: 'MAHEN',
      koordinator: 'OPIK',
      unitPenugasan: 5,
      outstanding: 212,
      belumPlan: 89,
      lokalOnline: 1,
      ln: 15,
      ditemukan: 5,
      dibeli: 5,
      datang: 0,
    },
    {
      pic: 'DWIKI',
      koordinator: 'ARIES',
      unitPenugasan: 8,
      outstanding: 357,
      belumPlan: 149,
      lokalOnline: 14,
      ln: 9,
      ditemukan: 0,
      dibeli: 0,
      datang: 0,
    },
    {
      pic: 'BELUM PIC',
      koordinator: null,
      unitPenugasan: null,
      outstanding: 57,
      belumPlan: 57,
      lokalOnline: 0,
      ln: 0,
      ditemukan: 0,
      dibeli: 0,
      datang: 0,
    },
  ],
  picHo: [
    { pic: 'DERI', total: 4, done: 3, outstanding: 1, onProgress: 1, terlambat: 0 },
    { pic: 'IQBAL', total: 20, done: 18, outstanding: 1, onProgress: 1, terlambat: 1 },
    { pic: 'MAHEN', total: 36, done: 25, outstanding: 10, onProgress: 1, terlambat: 0 },
    { pic: 'DWIKI', total: 78, done: 37, outstanding: 30, onProgress: 20, terlambat: 0 },
    { pic: 'BELUM PIC', total: 4, done: 4, outstanding: 0, onProgress: 0, terlambat: 0 },
  ],
  reminders: [
    {
      id: 'belum-ada-plan',
      label: 'Belum Ada Plan',
      count: 561,
      priority: 'high',
      description: 'PR outstanding yang belum memiliki rencana hunting atau tindak lanjut.',
    },
    {
      id: 'perlu-cek-id',
      label: 'Perlu Cek ID',
      count: 14,
      priority: 'medium',
      description: 'Entri PR yang memerlukan verifikasi identitas atau kode item.',
    },
    {
      id: 'minta-eta',
      label: 'Minta ETA Setelah Pembelian',
      count: 5,
      priority: 'medium',
      description: 'Item sudah dibeli namun belum memiliki estimasi tanggal kedatangan (ETA).',
    },
    {
      id: 'target-hari-ini',
      label: 'Target Hari Ini',
      count: 0,
      priority: 'normal',
      description: 'PR yang memiliki target tindak lanjut jatuh tempo hari ini.',
    },
    {
      id: 'eta-terlambat',
      label: 'ETA Terlambat',
      count: 0,
      priority: 'normal',
      description: 'Item yang melewati estimasi tanggal kedatangan dari supplier.',
    },
    {
      id: 'eta-hari-ini',
      label: 'ETA Hari Ini',
      count: 0,
      priority: 'normal',
      description: 'Barang yang dijadwalkan tiba hari ini.',
    },
    {
      id: 'belum-masuk-control',
      label: 'Outstanding Belum Masuk Control',
      count: 0,
      priority: 'normal',
      description: 'PR outstanding di master yang belum tercatat pada sheet control.',
    },
    {
      id: 'eta-h-1',
      label: 'ETA H-1',
      count: 0,
      priority: 'normal',
      description: 'Pengingat barang dengan estimasi tiba besok.',
    },
  ],
  huntingStages: [
    { id: 'belum-mulai', label: 'Belum Mulai', count: 561 },
    { id: 'delegasi-lapangan', label: 'Delegasi Lapangan', count: 170 },
    { id: 'hunting-ln', label: 'Hunting LN', count: 34 },
    { id: 'hunting-lokal-online', label: 'Hunting Lokal & Online', count: 16 },
    { id: 'ditemukan', label: 'Ditemukan', count: 5 },
    { id: 'sudah-dibeli', label: 'Sudah Dibeli', count: 5 },
    { id: 'cari-persamaan', label: 'Cari Persamaan', count: 0 },
    { id: 'persamaan-disetujui', label: 'Persamaan Disetujui', count: 0 },
    { id: 'barang-datang', label: 'Barang Datang', count: 0 },
    { id: 'selesai-lapangan', label: 'Selesai Lapangan', count: 0 },
  ],
  huntingActivity: [
    { pic: 'DERI', lokalH1H3: 24, onlineH1H3: 5, lnH1H6: 2, pembelian: 3 },
    { pic: 'IQBAL', lokalH1H3: 42, onlineH1H3: 31, lnH1H6: 10, pembelian: 0 },
    { pic: 'MAHEN', lokalH1H3: 54, onlineH1H3: 9, lnH1H6: 11, pembelian: 7 },
    { pic: 'DWIKI', lokalH1H3: 586, onlineH1H3: 2, lnH1H6: 227, pembelian: 0 },
  ],
  topUnitsPr: [
    { unit: 'MB PAGODA MR. DIDI', count: 165 },
    { unit: 'MB BATMAN MR. ICHSAN', count: 146 },
    { unit: 'MB 500 SEC MR. DIKO', count: 119 },
    { unit: 'JAGUAR XK120 MR. JAMES', count: 106 },
    { unit: 'MB 280 GE MR. ABONG', count: 71 },
    { unit: 'MB 300 CE MR. DIKO', count: 66 },
    { unit: 'MB PONTON 220 S MR. SANTOSO', count: 39 },
    { unit: 'MB 560 SEC MR. GOFUR', count: 36 },
    { unit: 'MB MASTERPIECE NEW MR. DIKO', count: 26 },
    { unit: 'MB 560 SEC MR. SILMY', count: 24 },
    { unit: 'MB 280 TE MR. JOKO', count: 15 },
    { unit: 'MB 300 CE MR.DIKO', count: 14 },
  ],
  topUnitsHo: [
    { unit: 'MB 280 SLC MR. MUSA', count: 14 },
    { unit: 'MB BATMAN MR. ICHSAN', count: 14 },
    { unit: 'MB PONTON 220 S MR. SANTOSO', count: 8 },
    { unit: 'MB 500 SEC MR. DIKO', count: 2 },
    { unit: 'MB 190 SL MR. ADRIAN', count: 1 },
    { unit: 'MB 280 TE MR. JOKO', count: 1 },
    { unit: 'MB R129 MR. DIKO', count: 1 },
    { unit: 'MB W124 E320 SPORTLINE MR. MARTHIN', count: 1 },
  ],
};

export function formatNum(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatPct(part: number, total: number, digits = 1): string {
  if (!total) return `0,${'0'.repeat(digits)}%`;
  const pct = (part / total) * 100;
  return `${pct.toFixed(digits).replace('.', ',')}%`;
}

export function normalizeUnitKey(name: string): string {
  return name.toUpperCase().replace(/\.\s*/g, '. ').replace(/\s+/g, ' ').trim();
}
