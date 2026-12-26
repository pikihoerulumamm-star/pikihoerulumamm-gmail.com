import { useMemo, useState } from 'react';
import { Search, ArrowUpDown, AlertTriangle, Plus, Pencil } from 'lucide-react';
import { TopUnitsStackedChart } from './DashboardCharts';
import { PurchasingSnapshot } from '../types/purchasing';
import { formatNum, normalizeUnitKey } from '../data/initialData';
import type { EditorModalState } from './EditorModal';

interface UnitsViewProps {
  snapshot: PurchasingSnapshot;
  onOpenModal: (modal: EditorModalState) => void;
}

interface CombinedUnit {
  unit: string;
  pr: number;
  ho: number;
  total: number;
  prIdx: number | null;
  hoIdx: number | null;
  mergedFrom?: string[];
}

type SortKey = 'total' | 'pr' | 'ho' | 'unit';
type ScopeFilter = 'ALL' | 'PR' | 'HO' | 'BOTH';

export function UnitsView({ snapshot, onOpenModal }: UnitsViewProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<ScopeFilter>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('total');
  const [sortAsc, setSortAsc] = useState(false);
  const [mergeDuplicates, setMergeDuplicates] = useState(false);

  const duplicateNames = useMemo(() => {
    const map = new Map<string, string[]>();
    const allNames = [
      ...snapshot.topUnitsPr.map((u) => u.unit),
      ...snapshot.topUnitsHo.map((u) => u.unit),
    ];
    for (const name of allNames) {
      const key = normalizeUnitKey(name);
      const list = map.get(key) ?? [];
      if (!list.includes(name)) list.push(name);
      map.set(key, list);
    }
    return Array.from(map.values()).filter((names) => names.length > 1);
  }, [snapshot.topUnitsPr, snapshot.topUnitsHo]);

  const combinedUnits = useMemo<CombinedUnit[]>(() => {
    const map = new Map<string, CombinedUnit>();

    const addEntry = (rawName: string, type: 'pr' | 'ho', value: number, idx: number) => {
      const key = mergeDuplicates ? normalizeUnitKey(rawName) : rawName;
      const existing = map.get(key);
      if (existing) {
        existing[type] += value;
        existing.total = existing.pr + existing.ho;
        if (type === 'pr' && existing.prIdx === null) existing.prIdx = idx;
        if (type === 'ho' && existing.hoIdx === null) existing.hoIdx = idx;
        if (mergeDuplicates && !existing.mergedFrom?.includes(rawName)) {
          existing.mergedFrom = [...(existing.mergedFrom ?? [existing.unit]), rawName];
        }
      } else {
        map.set(key, {
          unit: mergeDuplicates ? key : rawName,
          pr: type === 'pr' ? value : 0,
          ho: type === 'ho' ? value : 0,
          total: value,
          prIdx: type === 'pr' ? idx : null,
          hoIdx: type === 'ho' ? idx : null,
          mergedFrom: mergeDuplicates ? [rawName] : undefined,
        });
      }
    };

    snapshot.topUnitsPr.forEach((u, idx) => addEntry(u.unit, 'pr', u.count, idx));
    snapshot.topUnitsHo.forEach((u, idx) => addEntry(u.unit, 'ho', u.count, idx));

    return Array.from(map.values());
  }, [snapshot.topUnitsPr, snapshot.topUnitsHo, mergeDuplicates]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combinedUnits
      .filter((u) => {
        if (scope === 'PR' && u.pr === 0) return false;
        if (scope === 'HO' && u.ho === 0) return false;
        if (scope === 'BOTH' && (u.pr === 0 || u.ho === 0)) return false;
        if (q && !u.unit.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        if (sortKey === 'unit') return a.unit.localeCompare(b.unit) * dir;
        return (a[sortKey] - b[sortKey]) * dir;
      });
  }, [combinedUnits, scope, query, sortKey, sortAsc]);

  const chartData = filtered.slice(0, 10).map((u) => ({
    name: u.unit.length > 26 ? `${u.unit.slice(0, 26)}…` : u.unit,
    'PR Outstanding': u.pr,
    'HO Outstanding': u.ho,
  }));

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'unit');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#E59A3C]">
            Rekap Beban per Kendaraan · {snapshot.reportDate}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#F4F5F7]">
            Daftar Unit PR & Hunting Order
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onOpenModal({ kind: 'unitPr', index: null })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E59A3C] px-3.5 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Unit PR
          </button>
          <button
            onClick={() => onOpenModal({ kind: 'unitHo', index: null })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#283142] bg-[#121720] px-3.5 py-2 text-xs font-semibold text-[#CBD5E1] hover:border-[#E59A3C] hover:text-[#E59A3C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Unit HO
          </button>
        </div>
      </div>

      {duplicateNames.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#E59A3C]/35 bg-[#E59A3C]/10 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-[#E5E7EB]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E59A3C]" />
            <p className="leading-snug">
              Terdeteksi variasi penulisan nama unit yang sama:{' '}
              <span className="font-mono text-xs font-semibold text-[#F4F5F7]">
                {duplicateNames.map((g) => g.join(' ↔ ')).join('; ')}
              </span>
            </p>
          </div>
          <button
            onClick={() => setMergeDuplicates(!mergeDuplicates)}
            className="rounded-lg border border-[#E59A3C]/50 bg-[#0A0D12] px-3 py-1.5 text-xs font-semibold text-[#E59A3C] hover:bg-[#19202C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {mergeDuplicates ? 'Tampilkan Terpisah' : 'Gabungkan Duplikat'}
          </button>
        </div>
      )}

      <section className="rounded-xl glass-panel p-5">
        <div className="border-b border-white/12 pb-3">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Top 10 Unit Berdasarkan Filter Aktif</h2>
          <p className="text-[13px] text-[#E2E8F0]">Perbandingan beban PR Outstanding vs HO Outstanding</p>
        </div>
        <div className="mt-4">
          <TopUnitsStackedChart data={chartData} />
        </div>
      </section>

      <section className="rounded-xl glass-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/12 px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama unit atau pemilik..."
              className="w-full rounded-lg border border-[#283142] bg-[#0A0D12] py-2 pl-9 pr-3 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-[#E59A3C] focus:outline-none focus:ring-1 focus:ring-[#E59A3C]"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-[#222938] bg-[#0A0D12] p-1">
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'PR', label: 'Ada PR' },
              { id: 'HO', label: 'Ada HO' },
              { id: 'BOTH', label: 'PR & HO' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setScope(tab.id as ScopeFilter)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === tab.id ? 'bg-[#E59A3C] text-[#0A0D12]' : 'text-[#9CA3AF] hover:text-[#F4F5F7]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="border-b border-white/15 bg-[#090C11]/60 text-[13px] font-semibold text-[#E2E8F0]">
              <tr>
                <th className="px-5 py-3 text-left">
                  <button onClick={() => handleSort('unit')} className="inline-flex items-center gap-1 hover:text-[#F4F5F7] cursor-pointer">
                    Nama Unit <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button onClick={() => handleSort('pr')} className="inline-flex items-center gap-1 hover:text-[#F4F5F7] cursor-pointer">
                    PR Out <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button onClick={() => handleSort('ho')} className="inline-flex items-center gap-1 hover:text-[#F4F5F7] cursor-pointer">
                    HO Out <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button onClick={() => handleSort('total')} className="inline-flex items-center gap-1 hover:text-[#F4F5F7] cursor-pointer">
                    Total Beban <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left">Cakupan</th>
                <th className="px-5 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2633]">
              {filtered.map((u) => (
                <tr key={u.unit} className="hover:bg-[#171E2A]">
                  <td className="px-5 py-3">
                    <p className="font-medium text-[#F4F5F7]">{u.unit}</p>
                    {u.mergedFrom && u.mergedFrom.length > 1 && (
                      <p className="text-xs text-[#6B7280]">Gabungan: {u.mergedFrom.join(' + ')}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#F4F5F7]">
                    {u.pr > 0 ? formatNum(u.pr) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-[#60A5FA]">
                    {u.ho > 0 ? formatNum(u.ho) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#E59A3C]">
                    {formatNum(u.total)}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#9CA3AF]">
                    {u.pr > 0 && u.ho > 0 ? 'PR & HO' : u.pr > 0 ? 'PR saja' : 'HO saja'}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {u.prIdx !== null && (
                        <button
                          onClick={() => onOpenModal({ kind: 'unitPr', index: u.prIdx })}
                          className="inline-flex items-center gap-1 rounded border border-[#283142] bg-[#0A0D12] px-2 py-1 text-[11px] text-[#CBD5E1] hover:border-[#E59A3C] hover:text-[#E59A3C] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" /> PR
                        </button>
                      )}
                      {u.hoIdx !== null && (
                        <button
                          onClick={() => onOpenModal({ kind: 'unitHo', index: u.hoIdx })}
                          className="inline-flex items-center gap-1 rounded border border-[#283142] bg-[#0A0D12] px-2 py-1 text-[11px] text-[#CBD5E1] hover:border-[#60A5FA] hover:text-[#60A5FA] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" /> HO
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#6B7280]">
                    Tidak ada unit yang cocok dengan pencarian atau filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
