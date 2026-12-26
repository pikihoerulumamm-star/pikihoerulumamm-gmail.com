import React, { useEffect, useRef, useState } from 'react';
import { X, Upload, Trash2 } from 'lucide-react';
import {
  HuntingActivityRecord,
  HuntingStageItem,
  PicHoRecord,
  PicPrRecord,
  PurchasingSnapshot,
  ReminderItem,
  UnitCount,
} from '../types/purchasing';
import { isoToIndoLabel, parseIndoLabelToIso } from '../lib/snapshotService';
import { parseDashboardCsv } from '../utils/csvParser';

export type EditorModalState =
  | { kind: 'prKpi' }
  | { kind: 'prMonthly' }
  | { kind: 'hoKpi' }
  | { kind: 'pic'; picName: string | null }
  | { kind: 'reminder'; index: number | null }
  | { kind: 'stage'; index: number | null }
  | { kind: 'activity'; index: number | null }
  | { kind: 'unitPr'; index: number | null }
  | { kind: 'unitHo'; index: number | null }
  | { kind: 'newSnapshot' }
  | { kind: 'confirmDeleteSnapshot'; snapshotId: string; label: string }
  | null;

interface EditorModalProps {
  modal: EditorModalState;
  snapshot: PurchasingSnapshot;
  onClose: () => void;
  onSaveSnapshot: (next: PurchasingSnapshot, message: string) => Promise<void>;
  onCreateSnapshot: (
    next: PurchasingSnapshot,
    isoDate: string,
    notes: string,
    label: string
  ) => Promise<void>;
  onConfirmDeleteSnapshot: (snapshotId: string) => Promise<void>;
}

export function EditorModal({
  modal,
  snapshot,
  onClose,
  onSaveSnapshot,
  onCreateSnapshot,
  onConfirmDeleteSnapshot,
}: EditorModalProps) {
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, onClose]);

  if (!modal) return null;

  const wrapSave = async (fn: () => Promise<void>) => {
    setSaving(true);
    try {
      await fn();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-[#283142] bg-[#121720] text-[#F4F5F7] shadow-2xl"
      >
        {modal.kind === 'prKpi' && (
          <PrKpiForm
            snapshot={snapshot}
            saving={saving}
            onClose={onClose}
            onSubmit={(next) => wrapSave(() => onSaveSnapshot(next, 'KPI PR Outstanding diperbarui.'))}
          />
        )}
        {modal.kind === 'prMonthly' && (
          <PrMonthlyForm
            snapshot={snapshot}
            saving={saving}
            onClose={onClose}
            onSubmit={(next) => wrapSave(() => onSaveSnapshot(next, 'Rekap PR bulan berjalan diperbarui.'))}
          />
        )}
        {modal.kind === 'hoKpi' && (
          <HoKpiForm
            snapshot={snapshot}
            saving={saving}
            onClose={onClose}
            onSubmit={(next) => wrapSave(() => onSaveSnapshot(next, 'KPI Hunting Order diperbarui.'))}
          />
        )}
        {modal.kind === 'pic' && (
          <PicForm
            snapshot={snapshot}
            picName={modal.picName}
            saving={saving}
            onClose={onClose}
            onSubmit={(next, msg) => wrapSave(() => onSaveSnapshot(next, msg))}
          />
        )}
        {modal.kind === 'reminder' && (
          <ReminderForm
            snapshot={snapshot}
            index={modal.index}
            saving={saving}
            onClose={onClose}
            onSubmit={(next, msg) => wrapSave(() => onSaveSnapshot(next, msg))}
          />
        )}
        {modal.kind === 'stage' && (
          <StageForm
            snapshot={snapshot}
            index={modal.index}
            saving={saving}
            onClose={onClose}
            onSubmit={(next, msg) => wrapSave(() => onSaveSnapshot(next, msg))}
          />
        )}
        {modal.kind === 'activity' && (
          <ActivityForm
            snapshot={snapshot}
            index={modal.index}
            saving={saving}
            onClose={onClose}
            onSubmit={(next, msg) => wrapSave(() => onSaveSnapshot(next, msg))}
          />
        )}
        {modal.kind === 'unitPr' && (
          <UnitForm
            title={modal.index === null ? 'Tambah Unit PR Outstanding' : 'Edit Unit PR Outstanding'}
            units={snapshot.topUnitsPr}
            index={modal.index}
            saving={saving}
            countLabel="PR Outstanding"
            onClose={onClose}
            onSave={(units, msg) =>
              wrapSave(() => onSaveSnapshot({ ...snapshot, topUnitsPr: units }, msg))
            }
          />
        )}
        {modal.kind === 'unitHo' && (
          <UnitForm
            title={modal.index === null ? 'Tambah Unit HO Aktif' : 'Edit Unit HO Aktif'}
            units={snapshot.topUnitsHo}
            index={modal.index}
            saving={saving}
            countLabel="HO Outstanding"
            onClose={onClose}
            onSave={(units, msg) =>
              wrapSave(() => onSaveSnapshot({ ...snapshot, topUnitsHo: units }, msg))
            }
          />
        )}
        {modal.kind === 'newSnapshot' && (
          <NewSnapshotForm
            snapshot={snapshot}
            saving={saving}
            onClose={onClose}
            onCreate={(next, iso, notes, label) =>
              wrapSave(() => onCreateSnapshot(next, iso, notes, label))
            }
          />
        )}
        {modal.kind === 'confirmDeleteSnapshot' && (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#F4F5F7]">Hapus Snapshot?</h2>
                <p className="mt-1.5 text-sm text-[#9CA3AF]">
                  Arsip tanggal <span className="font-mono text-[#F4F5F7]">{modal.label}</span> akan dihapus permanen dari Cloud Firestore.
                </p>
              </div>
              <CloseBtn onClick={onClose} />
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-[#1F2633] pt-4">
              <button
                onClick={onClose}
                className="rounded-lg border border-[#283142] bg-[#0F141D] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#19202C] cursor-pointer"
              >
                Batal
              </button>
              <button
                disabled={saving}
                onClick={() => wrapSave(() => onConfirmDeleteSnapshot(modal.snapshotId))}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#EF4444] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ModalHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#1F2633] px-6 py-4">
      <div>
        <h2 className="text-base font-semibold text-[#F4F5F7]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-[#9CA3AF]">{subtitle}</p>}
      </div>
      <CloseBtn onClick={onClose} />
    </div>
  );
}

function CloseBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Tutup dialog"
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1E2534] hover:text-[#F4F5F7] cursor-pointer shrink-0"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

function ModalFooter({
  saving,
  onClose,
  onDelete,
  saveLabel = 'Simpan',
}: {
  saving: boolean;
  onClose: () => void;
  onDelete?: () => void;
  saveLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#1F2633] px-6 py-4">
      <div>
        {onDelete && (
          <button
            type="button"
            disabled={saving}
            onClick={onDelete}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#7F1D1D]/70 px-3 py-2 text-xs font-medium text-[#FCA5A5] hover:bg-[#450A0A]/50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus
          </button>
        )}
      </div>
      <div className="flex items-center gap-2.5">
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
          className="rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Menyimpan...' : saveLabel}
        </button>
      </div>
    </div>
  );
}

function TextInput({
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-[#9CA3AF]">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-[#E59A3C] focus:outline-none focus:ring-1 focus:ring-[#E59A3C]"
      />
    </label>
  );
}

function NumberInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-[#9CA3AF]">{label}</span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-sm font-mono tabular-nums text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none focus:ring-1 focus:ring-[#E59A3C]"
      />
    </label>
  );
}

function PrKpiForm({
  snapshot,
  saving,
  onClose,
  onSubmit,
}: {
  snapshot: PurchasingSnapshot;
  saving: boolean;
  onClose: () => void;
  onSubmit: (next: PurchasingSnapshot) => void;
}) {
  const [form, setForm] = useState(snapshot.prSummary);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ ...snapshot, prSummary: form });
      }}
    >
      <ModalHeader title="Edit KPI PR Outstanding" subtitle="Perbarui angka ringkasan utama purchase request" onClose={onClose} />
      <div className="p-6 grid grid-cols-2 gap-4">
        <NumberInput label="Total PR Master" value={form.totalPr} onChange={(v) => setForm({ ...form, totalPr: v })} />
        <NumberInput label="Done" value={form.done} onChange={(v) => setForm({ ...form, done: v })} />
        <NumberInput label="Outstanding" value={form.outstanding} onChange={(v) => setForm({ ...form, outstanding: v })} />
        <NumberInput label="Cancel" value={form.cancel} onChange={(v) => setForm({ ...form, cancel: v })} />
        <NumberInput label="Belum PIC" value={form.belumPic} onChange={(v) => setForm({ ...form, belumPic: v })} />
        <NumberInput label="ETA Terlambat" value={form.etaTerlambat} onChange={(v) => setForm({ ...form, etaTerlambat: v })} />
        <NumberInput label="Belum Ada Plan" value={form.belumAdaPlan} onChange={(v) => setForm({ ...form, belumAdaPlan: v })} />
      </div>
      <ModalFooter saving={saving} onClose={onClose} />
    </form>
  );
}

function PrMonthlyForm({
  snapshot,
  saving,
  onClose,
  onSubmit,
}: {
  snapshot: PurchasingSnapshot;
  saving: boolean;
  onClose: () => void;
  onSubmit: (next: PurchasingSnapshot) => void;
}) {
  const [form, setForm] = useState(snapshot.prSummary);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ ...snapshot, prSummary: form });
      }}
    >
      <ModalHeader title="Edit Rekap PR Bulanan" subtitle="Ubah periode dan total PR bulan berjalan" onClose={onClose} />
      <div className="p-6 space-y-4">
        <TextInput label="Label Bulan" value={form.decemberLabel} onChange={(v) => setForm({ ...form, decemberLabel: v })} required />
        <div className="grid grid-cols-2 gap-4">
          <NumberInput label="Total Bulan Ini" value={form.decemberTotal} onChange={(v) => setForm({ ...form, decemberTotal: v })} />
          <NumberInput label="Done" value={form.decemberDone} onChange={(v) => setForm({ ...form, decemberDone: v })} />
          <NumberInput label="Outstanding" value={form.decemberOutstanding} onChange={(v) => setForm({ ...form, decemberOutstanding: v })} />
          <NumberInput label="Cancel" value={form.decemberCancel} onChange={(v) => setForm({ ...form, decemberCancel: v })} />
        </div>
      </div>
      <ModalFooter saving={saving} onClose={onClose} />
    </form>
  );
}

function HoKpiForm({
  snapshot,
  saving,
  onClose,
  onSubmit,
}: {
  snapshot: PurchasingSnapshot;
  saving: boolean;
  onClose: () => void;
  onSubmit: (next: PurchasingSnapshot) => void;
}) {
  const [form, setForm] = useState(snapshot.hoSummary);
  const computedBelumStatus = Math.max(0, form.outstanding - form.onProgress);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          ...snapshot,
          hoSummary: { ...form, belumStatus: computedBelumStatus },
        });
      }}
    >
      <ModalHeader title="Edit KPI Hunting Order (HO)" subtitle="Belum Status OP/Done dihitung otomatis dari Outstanding - On Progress" onClose={onClose} />
      <div className="p-6 grid grid-cols-2 gap-4">
        <NumberInput label="Total Hunting" value={form.totalHunting} onChange={(v) => setForm({ ...form, totalHunting: v })} />
        <NumberInput label="Done" value={form.done} onChange={(v) => setForm({ ...form, done: v })} />
        <NumberInput label="Outstanding" value={form.outstanding} onChange={(v) => setForm({ ...form, outstanding: v })} />
        <NumberInput label="On Progress" value={form.onProgress} onChange={(v) => setForm({ ...form, onProgress: v })} />
        <NumberInput label="Target Terlambat" value={form.targetTerlambat} onChange={(v) => setForm({ ...form, targetTerlambat: v })} />
        <div className="rounded-lg border border-[#1F2633] bg-[#0A0D12] px-3 py-2 flex flex-col justify-center">
          <span className="text-[11px] text-[#9CA3AF]">Belum Status (otomatis)</span>
          <span className="text-lg font-mono font-semibold text-[#F59E0B]">{computedBelumStatus}</span>
        </div>
      </div>
      <ModalFooter saving={saving} onClose={onClose} />
    </form>
  );
}

function PicForm({
  snapshot,
  picName,
  saving,
  onClose,
  onSubmit,
}: {
  snapshot: PurchasingSnapshot;
  picName: string | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (next: PurchasingSnapshot, msg: string) => void;
}) {
  const existingPr = picName ? snapshot.picPr.find((p) => p.pic === picName) : undefined;
  const existingHo = picName ? snapshot.picHo.find((p) => p.pic === picName) : undefined;

  const [name, setName] = useState(existingPr?.pic ?? existingHo?.pic ?? '');
  const [koordinator, setKoordinator] = useState(existingPr?.koordinator ?? '');
  const [unitPenugasan, setUnitPenugasan] = useState(existingPr?.unitPenugasan ?? 0);
  const [pr, setPr] = useState<Omit<PicPrRecord, 'pic' | 'koordinator' | 'unitPenugasan'>>({
    outstanding: existingPr?.outstanding ?? 0,
    belumPlan: existingPr?.belumPlan ?? 0,
    lokalOnline: existingPr?.lokalOnline ?? 0,
    ln: existingPr?.ln ?? 0,
    ditemukan: existingPr?.ditemukan ?? 0,
    dibeli: existingPr?.dibeli ?? 0,
    datang: existingPr?.datang ?? 0,
  });
  const [ho, setHo] = useState<Omit<PicHoRecord, 'pic'>>({
    total: existingHo?.total ?? 0,
    done: existingHo?.done ?? 0,
    outstanding: existingHo?.outstanding ?? 0,
    onProgress: existingHo?.onProgress ?? 0,
    terlambat: existingHo?.terlambat ?? 0,
  });
  const [syncTotals, setSyncTotals] = useState(true);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().toUpperCase();
    if (!cleanName) return;

    const newPrEntry: PicPrRecord = {
      pic: cleanName,
      koordinator: koordinator.trim().toUpperCase() || null,
      unitPenugasan: unitPenugasan > 0 ? unitPenugasan : null,
      ...pr,
    };
    const newHoEntry: PicHoRecord = {
      pic: cleanName,
      ...ho,
    };

    const nextPicPr = picName
      ? snapshot.picPr.map((p) => (p.pic === picName ? newPrEntry : p))
      : [...snapshot.picPr.filter((p) => p.pic !== cleanName), newPrEntry];
    const nextPicHo = picName
      ? snapshot.picHo.map((p) => (p.pic === picName ? newHoEntry : p))
      : [...snapshot.picHo.filter((p) => p.pic !== cleanName), newHoEntry];

    const nextPrSummary = syncTotals
      ? {
          ...snapshot.prSummary,
          outstanding: nextPicPr.reduce((s, p) => s + p.outstanding, 0),
          belumAdaPlan: nextPicPr.reduce((s, p) => s + p.belumPlan, 0),
          belumPic: nextPicPr.find((p) => p.pic === 'BELUM PIC')?.outstanding ?? 0,
        }
      : snapshot.prSummary;

    const nextHoSummary = syncTotals
      ? {
          ...snapshot.hoSummary,
          totalHunting: nextPicHo.reduce((s, p) => s + p.total, 0),
          done: nextPicHo.reduce((s, p) => s + p.done, 0),
          outstanding: nextPicHo.reduce((s, p) => s + p.outstanding, 0),
          onProgress: nextPicHo.reduce((s, p) => s + p.onProgress, 0),
          targetTerlambat: nextPicHo.reduce((s, p) => s + p.terlambat, 0),
          belumStatus: Math.max(
            0,
            nextPicHo.reduce((s, p) => s + p.outstanding, 0) -
              nextPicHo.reduce((s, p) => s + p.onProgress, 0)
          ),
        }
      : snapshot.hoSummary;

    onSubmit(
      {
        ...snapshot,
        picPr: nextPicPr,
        picHo: nextPicHo,
        prSummary: nextPrSummary,
        hoSummary: nextHoSummary,
      },
      picName ? `Data PIC ${cleanName} diperbarui.` : `PIC ${cleanName} berhasil ditambahkan.`
    );
  };

  const handleDelete = picName
    ? () => {
        const nextPicPr = snapshot.picPr.filter((p) => p.pic !== picName);
        const nextPicHo = snapshot.picHo.filter((p) => p.pic !== picName);
        onSubmit(
          {
            ...snapshot,
            picPr: nextPicPr,
            picHo: nextPicHo,
          },
          `PIC ${picName} dihapus dari snapshot.`
        );
      }
    : undefined;

  return (
    <form onSubmit={handleSave}>
      <ModalHeader
        title={picName ? `Edit PIC · ${picName}` : 'Tambah PIC Baru'}
        subtitle="Kelola penugasan koordinator serta beban PR & Hunting Order"
        onClose={onClose}
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TextInput label="Nama PIC" value={name} onChange={setName} placeholder="Contoh: RAKA" required />
          <TextInput label="Koordinator (KD)" value={koordinator} onChange={setKoordinator} placeholder="Contoh: TAUFIK" />
          <NumberInput label="Unit Penugasan" value={unitPenugasan} onChange={setUnitPenugasan} />
        </div>

        <div>
          <p className="text-xs font-semibold text-[#E59A3C] mb-3">Beban PR Outstanding</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <NumberInput label="Outstanding" value={pr.outstanding} onChange={(v) => setPr({ ...pr, outstanding: v })} />
            <NumberInput label="Belum Plan" value={pr.belumPlan} onChange={(v) => setPr({ ...pr, belumPlan: v })} />
            <NumberInput label="Lokal/Online" value={pr.lokalOnline} onChange={(v) => setPr({ ...pr, lokalOnline: v })} />
            <NumberInput label="LN" value={pr.ln} onChange={(v) => setPr({ ...pr, ln: v })} />
            <NumberInput label="Ditemukan" value={pr.ditemukan} onChange={(v) => setPr({ ...pr, ditemukan: v })} />
            <NumberInput label="Dibeli" value={pr.dibeli} onChange={(v) => setPr({ ...pr, dibeli: v })} />
            <NumberInput label="Datang" value={pr.datang} onChange={(v) => setPr({ ...pr, datang: v })} />
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#E59A3C] mb-3">Beban Hunting Order (HO)</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <NumberInput label="Total" value={ho.total} onChange={(v) => setHo({ ...ho, total: v })} />
            <NumberInput label="Done" value={ho.done} onChange={(v) => setHo({ ...ho, done: v })} />
            <NumberInput label="Out" value={ho.outstanding} onChange={(v) => setHo({ ...ho, outstanding: v })} />
            <NumberInput label="Progress" value={ho.onProgress} onChange={(v) => setHo({ ...ho, onProgress: v })} />
            <NumberInput label="Terlambat" value={ho.terlambat} onChange={(v) => setHo({ ...ho, terlambat: v })} />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
          <input
            type="checkbox"
            checked={syncTotals}
            onChange={(e) => setSyncTotals(e.target.checked)}
            className="h-4 w-4 rounded border-[#283142] bg-[#0A0D12] accent-[#E59A3C]"
          />
          Sinkronkan total KPI Outstanding & HO otomatis dari seluruh daftar PIC
        </label>
      </div>
      <ModalFooter saving={saving} onClose={onClose} onDelete={handleDelete} />
    </form>
  );
}

function ReminderForm({
  snapshot,
  index,
  saving,
  onClose,
  onSubmit,
}: {
  snapshot: PurchasingSnapshot;
  index: number | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (next: PurchasingSnapshot, msg: string) => void;
}) {
  const existing = index !== null ? snapshot.reminders[index] : undefined;
  const [item, setItem] = useState<ReminderItem>({
    id: existing?.id ?? `rem-${Date.now()}`,
    label: existing?.label ?? '',
    count: existing?.count ?? 0,
    priority: existing?.priority ?? 'medium',
    description: existing?.description ?? '',
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item.label.trim()) return;
    const clean = { ...item, label: item.label.trim(), description: item.description.trim() };
    const nextList =
      index !== null
        ? snapshot.reminders.map((r, i) => (i === index ? clean : r))
        : [clean, ...snapshot.reminders];
    onSubmit(
      { ...snapshot, reminders: nextList },
      index !== null ? 'Reminder diperbarui.' : 'Reminder baru ditambahkan.'
    );
  };

  return (
    <form onSubmit={handleSave}>
      <ModalHeader
        title={index !== null ? 'Edit Reminder' : 'Tambah Reminder'}
        subtitle="Pantau kelengkapan administrasi dan target PR"
        onClose={onClose}
      />
      <div className="p-6 space-y-4">
        <TextInput label="Nama Reminder" value={item.label} onChange={(v) => setItem({ ...item, label: v })} placeholder="Contoh: Menunggu Harga Supplier" required />
        <div className="grid grid-cols-2 gap-4">
          <NumberInput label="Jumlah Item" value={item.count} onChange={(v) => setItem({ ...item, count: v })} />
          <label className="block">
            <span className="text-xs font-medium text-[#9CA3AF]">Prioritas</span>
            <select
              value={item.priority}
              onChange={(e) => setItem({ ...item, priority: e.target.value as ReminderItem['priority'] })}
              className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-sm text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
            >
              <option value="high">Tinggi</option>
              <option value="medium">Sedang</option>
              <option value="normal">Normal</option>
            </select>
          </label>
        </div>
        <TextInput label="Keterangan" value={item.description} onChange={(v) => setItem({ ...item, description: v })} placeholder="Penjelasan singkat tindak lanjut" />
      </div>
      <ModalFooter
        saving={saving}
        onClose={onClose}
        onDelete={
          index !== null
            ? () =>
                onSubmit(
                  { ...snapshot, reminders: snapshot.reminders.filter((_, i) => i !== index) },
                  'Reminder dihapus.'
                )
            : undefined
        }
      />
    </form>
  );
}

function StageForm({
  snapshot,
  index,
  saving,
  onClose,
  onSubmit,
}: {
  snapshot: PurchasingSnapshot;
  index: number | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (next: PurchasingSnapshot, msg: string) => void;
}) {
  const existing = index !== null ? snapshot.huntingStages[index] : undefined;
  const [item, setItem] = useState<HuntingStageItem>({
    id: existing?.id ?? `stage-${Date.now()}`,
    label: existing?.label ?? '',
    count: existing?.count ?? 0,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!item.label.trim()) return;
        const clean = { ...item, label: item.label.trim() };
        const nextList =
          index !== null
            ? snapshot.huntingStages.map((s, i) => (i === index ? clean : s))
            : [...snapshot.huntingStages, clean];
        onSubmit(
          { ...snapshot, huntingStages: nextList },
          index !== null ? 'Tahap hunting diperbarui.' : 'Tahap hunting baru ditambahkan.'
        );
      }}
    >
      <ModalHeader
        title={index !== null ? 'Edit Tahap Hunting' : 'Tambah Tahap Hunting'}
        subtitle="Pipeline progres pencarian suku cadang PR"
        onClose={onClose}
      />
      <div className="p-6 space-y-4">
        <TextInput label="Nama Tahap" value={item.label} onChange={(v) => setItem({ ...item, label: v })} placeholder="Contoh: Negosiasi Harga" required />
        <NumberInput label="Jumlah PR" value={item.count} onChange={(v) => setItem({ ...item, count: v })} />
      </div>
      <ModalFooter
        saving={saving}
        onClose={onClose}
        onDelete={
          index !== null
            ? () =>
                onSubmit(
                  { ...snapshot, huntingStages: snapshot.huntingStages.filter((_, i) => i !== index) },
                  'Tahap hunting dihapus.'
                )
            : undefined
        }
      />
    </form>
  );
}

function ActivityForm({
  snapshot,
  index,
  saving,
  onClose,
  onSubmit,
}: {
  snapshot: PurchasingSnapshot;
  index: number | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (next: PurchasingSnapshot, msg: string) => void;
}) {
  const existing = index !== null ? snapshot.huntingActivity[index] : undefined;
  const [form, setForm] = useState<HuntingActivityRecord>({
    pic: existing?.pic ?? '',
    lokalH1H3: existing?.lokalH1H3 ?? 0,
    onlineH1H3: existing?.onlineH1H3 ?? 0,
    lnH1H6: existing?.lnH1H6 ?? 0,
    pembelian: existing?.pembelian ?? 0,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const cleanPic = form.pic.trim().toUpperCase();
        if (!cleanPic) return;
        const clean = { ...form, pic: cleanPic };
        const nextList =
          index !== null
            ? snapshot.huntingActivity.map((a, i) => (i === index ? clean : a))
            : [...snapshot.huntingActivity, clean];
        onSubmit(
          { ...snapshot, huntingActivity: nextList },
          index !== null ? 'Aktivitas hunting diperbarui.' : 'Aktivitas hunting ditambahkan.'
        );
      }}
    >
      <ModalHeader
        title={index !== null ? `Edit Aktivitas · ${form.pic}` : 'Tambah Aktivitas Hunting'}
        subtitle="Akumulasi input pencarian per PIC"
        onClose={onClose}
      />
      <div className="p-6 space-y-4">
        <TextInput label="Nama PIC" value={form.pic} onChange={(v) => setForm({ ...form, pic: v })} placeholder="Contoh: RAKA" required />
        <div className="grid grid-cols-2 gap-4">
          <NumberInput label="Lokal H1–H3" value={form.lokalH1H3} onChange={(v) => setForm({ ...form, lokalH1H3: v })} />
          <NumberInput label="Online H1–H3" value={form.onlineH1H3} onChange={(v) => setForm({ ...form, onlineH1H3: v })} />
          <NumberInput label="LN H1–H6" value={form.lnH1H6} onChange={(v) => setForm({ ...form, lnH1H6: v })} />
          <NumberInput label="Pembelian" value={form.pembelian} onChange={(v) => setForm({ ...form, pembelian: v })} />
        </div>
      </div>
      <ModalFooter
        saving={saving}
        onClose={onClose}
        onDelete={
          index !== null
            ? () =>
                onSubmit(
                  { ...snapshot, huntingActivity: snapshot.huntingActivity.filter((_, i) => i !== index) },
                  'Data aktivitas hunting dihapus.'
                )
            : undefined
        }
      />
    </form>
  );
}

function UnitForm({
  title,
  units,
  index,
  saving,
  countLabel,
  onClose,
  onSave,
}: {
  title: string;
  units: UnitCount[];
  index: number | null;
  saving: boolean;
  countLabel: string;
  onClose: () => void;
  onSave: (units: UnitCount[], msg: string) => void;
}) {
  const existing = index !== null ? units[index] : undefined;
  const [unit, setUnit] = useState(existing?.unit ?? '');
  const [count, setCount] = useState(existing?.count ?? 0);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const cleanUnit = unit.trim().toUpperCase();
        if (!cleanUnit) return;
        const entry = { unit: cleanUnit, count };
        const nextList =
          index !== null
            ? units.map((u, i) => (i === index ? entry : u))
            : [...units, entry];
        nextList.sort((a, b) => b.count - a.count);
        onSave(nextList, index !== null ? `Unit ${cleanUnit} diperbarui.` : `Unit ${cleanUnit} ditambahkan.`);
      }}
    >
      <ModalHeader title={title} subtitle="Daftar otomatis diurutkan dari beban tertinggi" onClose={onClose} />
      <div className="p-6 space-y-4">
        <TextInput label="Nama Unit & Pemilik" value={unit} onChange={setUnit} placeholder="Contoh: MB 280 SL MR. BUDI" required />
        <NumberInput label={countLabel} value={count} onChange={setCount} />
      </div>
      <ModalFooter
        saving={saving}
        onClose={onClose}
        onDelete={
          index !== null
            ? () => onSave(units.filter((_, i) => i !== index), 'Unit berhasil dihapus.')
            : undefined
        }
      />
    </form>
  );
}

function NewSnapshotForm({
  snapshot,
  saving,
  onClose,
  onCreate,
}: {
  snapshot: PurchasingSnapshot;
  saving: boolean;
  onClose: () => void;
  onCreate: (
    next: PurchasingSnapshot,
    isoDate: string,
    notes: string,
    label: string
  ) => void;
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [isoDate, setIsoDate] = useState(todayIso);
  const [label, setLabel] = useState(isoToIndoLabel(todayIso));
  const [notes, setNotes] = useState('');
  const [mode, setMode] = useState<'copy' | 'blank' | 'csv'>('copy');
  const [csvSnapshot, setCsvSnapshot] = useState<PurchasingSnapshot | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDateChange = (val: string) => {
    setIsoDate(val);
    if (val) setLabel(isoToIndoLabel(val));
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseDashboardCsv(String(reader.result || ''), file.name);
        setCsvSnapshot(parsed);
        setLabel(parsed.reportDate);
        setIsoDate(parseIndoLabelToIso(parsed.reportDate, isoDate));
      } catch {
        setCsvError('File CSV tidak dapat dibaca. Pastikan memakai format template Stanley Marthin.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'csv' && !csvSnapshot) {
      setCsvError('Silakan pilih file CSV terlebih dahulu.');
      return;
    }

    let base: PurchasingSnapshot;
    if (mode === 'csv' && csvSnapshot) {
      base = { ...csvSnapshot, reportDate: label.trim() || csvSnapshot.reportDate };
    } else if (mode === 'blank') {
      base = {
        organization: 'Stanley Marthin',
        reportDate: label.trim() || isoToIndoLabel(isoDate),
        sourceFileName: 'Input Manual Baru',
        prSummary: {
          totalPr: 0,
          done: 0,
          outstanding: 0,
          cancel: 0,
          belumPic: 0,
          etaTerlambat: 0,
          belumAdaPlan: 0,
          decemberLabel: 'Bulan Berjalan',
          decemberTotal: 0,
          decemberDone: 0,
          decemberOutstanding: 0,
          decemberCancel: 0,
        },
        hoSummary: {
          totalHunting: 0,
          done: 0,
          outstanding: 0,
          onProgress: 0,
          belumStatus: 0,
          targetTerlambat: 0,
        },
        picPr: [],
        picHo: [],
        reminders: [],
        huntingStages: [],
        huntingActivity: [],
        topUnitsPr: [],
        topUnitsHo: [],
      };
    } else {
      base = {
        ...structuredClone(snapshot),
        reportDate: label.trim() || isoToIndoLabel(isoDate),
        sourceFileName: `Salinan dari ${snapshot.reportDate}`,
      };
    }

    onCreate(base, isoDate, notes.trim(), base.reportDate);
  };

  return (
    <form onSubmit={handleSubmit}>
      <ModalHeader
        title="Buat Snapshot Tanggal Baru"
        subtitle="Simpan arsip harian baru ke Cloud Firestore tanpa menimpa tanggal sebelumnya"
        onClose={onClose}
      />
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-[#9CA3AF]">Tanggal Snapshot</span>
            <input
              type="date"
              value={isoDate}
              onChange={(e) => handleDateChange(e.target.value)}
              required
              className="mt-1.5 w-full rounded-lg border border-[#283142] bg-[#0A0D12] px-3 py-2 text-sm font-mono text-[#F4F5F7] focus:border-[#E59A3C] focus:outline-none"
            />
          </label>
          <TextInput label="Label Tampilan" value={label} onChange={setLabel} placeholder="26 DES 2026" required />
        </div>

        <div>
          <span className="text-xs font-medium text-[#9CA3AF]">Sumber Data Awal</span>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[
              { id: 'copy', label: 'Salin Aktif' },
              { id: 'blank', label: 'Mulai Kosong' },
              { id: 'csv', label: 'Impor CSV' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id as 'copy' | 'blank' | 'csv')}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === opt.id
                    ? 'border-[#E59A3C] bg-[#E59A3C]/15 text-[#F4F5F7]'
                    : 'border-[#283142] bg-[#0A0D12] text-[#9CA3AF] hover:text-[#F4F5F7]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {mode === 'csv' && (
          <div className="rounded-lg border border-dashed border-[#283142] bg-[#0A0D12] p-4">
            <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="hidden" />
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-[#9CA3AF] truncate">
                {csvSnapshot ? `Terbaca: ${csvSnapshot.sourceFileName}` : 'Pilih file CSV dashboard purchasing'}
              </p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283142] bg-[#121720] px-3 py-1.5 text-xs font-semibold text-[#F4F5F7] hover:bg-[#1E2534] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Pilih CSV
              </button>
            </div>
            {csvError && <p className="mt-2 text-xs text-[#FCA5A5]">{csvError}</p>}
          </div>
        )}

        <TextInput
          label="Catatan Snapshot (Opsional)"
          value={notes}
          onChange={setNotes}
          placeholder="Contoh: Update mingguan akhir bulan"
        />
      </div>
      <ModalFooter saving={saving} onClose={onClose} saveLabel="Buat & Buka Snapshot" />
    </form>
  );
}
