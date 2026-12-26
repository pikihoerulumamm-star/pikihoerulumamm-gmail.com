import { PurchasingSnapshot } from '../types/purchasing';
import { INITIAL_SNAPSHOT } from '../data/initialData';

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseIdNumber(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const cleaned = raw.replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num) : fallback;
}

export function parseDashboardCsv(
  csvText: string,
  fileName: string
): PurchasingSnapshot {
  const lines = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const rows = lines.map(parseCsvLine);

  const next: PurchasingSnapshot = structuredClone(INITIAL_SNAPSHOT);
  next.sourceFileName = fileName;

  // Date row (usually contains e.g. "25 DES 2026")
  for (const row of rows.slice(0, 10)) {
    const dateCell = row.find((c) => /\d{1,2}\s+[A-Z]{3,}\s+\d{4}/i.test(c));
    if (dateCell) {
      next.reportDate = dateCell.toUpperCase();
      break;
    }
  }

  // PR & HO Top KPIs row
  const kpiHeaderIdx = rows.findIndex(
    (r) => r.includes('TOTAL PR') && r.includes('OUTSTANDING')
  );
  if (kpiHeaderIdx !== -1 && rows[kpiHeaderIdx + 1]) {
    const headers = rows[kpiHeaderIdx];
    const values = rows[kpiHeaderIdx + 1];
    const prTotalIdx = headers.indexOf('TOTAL PR');
    const doneIndices = headers
      .map((h, idx) => (h === 'DONE' ? idx : -1))
      .filter((i) => i !== -1);
    const outIndices = headers
      .map((h, idx) => (h === 'OUTSTANDING' ? idx : -1))
      .filter((i) => i !== -1);
    const belumPicIdx = headers.indexOf('BELUM PIC');
    const etaLateIdx = headers.indexOf('ETA TERLAMBAT');
    const totalHoIdx = headers.indexOf('TOTAL HUNTING');
    const onProgIdx = headers.indexOf('ON PROGRESS');
    const targetLateIdx = headers.indexOf('TARGET TERLAMBAT');

    if (prTotalIdx !== -1) next.prSummary.totalPr = parseIdNumber(values[prTotalIdx], next.prSummary.totalPr);
    if (doneIndices[0] !== undefined) next.prSummary.done = parseIdNumber(values[doneIndices[0]], next.prSummary.done);
    if (outIndices[0] !== undefined) next.prSummary.outstanding = parseIdNumber(values[outIndices[0]], next.prSummary.outstanding);
    if (belumPicIdx !== -1) next.prSummary.belumPic = parseIdNumber(values[belumPicIdx], next.prSummary.belumPic);
    if (etaLateIdx !== -1) next.prSummary.etaTerlambat = parseIdNumber(values[etaLateIdx], next.prSummary.etaTerlambat);

    if (totalHoIdx !== -1) next.hoSummary.totalHunting = parseIdNumber(values[totalHoIdx], next.hoSummary.totalHunting);
    if (doneIndices[1] !== undefined) next.hoSummary.done = parseIdNumber(values[doneIndices[1]], next.hoSummary.done);
    if (outIndices[1] !== undefined) next.hoSummary.outstanding = parseIdNumber(values[outIndices[1]], next.hoSummary.outstanding);
    if (onProgIdx !== -1) next.hoSummary.onProgress = parseIdNumber(values[onProgIdx], next.hoSummary.onProgress);
    if (targetLateIdx !== -1) next.hoSummary.targetTerlambat = parseIdNumber(values[targetLateIdx], next.hoSummary.targetTerlambat);
  }

  // Monthly line: PR DESEMBER 2026 | TOTAL: 259 | DONE: 101 | OUTSTANDING: 128 | CANCEL: 30
  for (const row of rows) {
    const monthlyCell = row.find((c) => /^PR\s+[A-Z]+\s+\d{4}\s*\|/i.test(c));
    if (monthlyCell) {
      const mLabel = monthlyCell.match(/^PR\s+([A-Z]+\s+\d{4})/i);
      const mTotal = monthlyCell.match(/TOTAL:\s*([\d.]+)/i);
      const mDone = monthlyCell.match(/DONE:\s*([\d.]+)/i);
      const mOut = monthlyCell.match(/OUTSTANDING:\s*([\d.]+)/i);
      const mCancel = monthlyCell.match(/CANCEL:\s*([\d.]+)/i);
      if (mLabel) {
        next.prSummary.decemberLabel = mLabel[1]
          .toLowerCase()
          .replace(/\b\w/g, (l) => l.toUpperCase());
      }
      if (mTotal) next.prSummary.decemberTotal = parseIdNumber(mTotal[1]);
      if (mDone) next.prSummary.decemberDone = parseIdNumber(mDone[1]);
      if (mOut) next.prSummary.decemberOutstanding = parseIdNumber(mOut[1]);
      if (mCancel) next.prSummary.decemberCancel = parseIdNumber(mCancel[1]);
      break;
    }
  }

  // Cancel count from chart section
  for (const row of rows) {
    const cancelIdx = row.findIndex((c) => /CANCEL\s*[•·-]/i.test(c));
    if (cancelIdx !== -1 && row[cancelIdx + 1]) {
      next.prSummary.cancel = parseIdNumber(row[cancelIdx + 1], next.prSummary.cancel);
      break;
    }
  }

  // Operational tables: PR PIC & HO PIC
  const opHeaderIdx = rows.findIndex(
    (r) => r.filter((c) => c === 'PIC').length >= 1 && r.includes('BELUM PLAN')
  );
  if (opHeaderIdx !== -1) {
    const headerRow = rows[opHeaderIdx];
    const picIndices = headerRow
      .map((c, idx) => (c === 'PIC' ? idx : -1))
      .filter((i) => i !== -1);
    const prPicCol = picIndices[0];
    const hoPicCol = picIndices[1];

    const parsedPrPics: typeof next.picPr = [];
    const parsedHoPics: typeof next.picHo = [];

    for (let r = opHeaderIdx + 1; r < Math.min(rows.length, opHeaderIdx + 8); r++) {
      const row = rows[r];
      const picName = row[prPicCol];
      if (!picName) break;

      const existing = INITIAL_SNAPSHOT.picPr.find((p) => p.pic === picName);
      const getNextNumericCells = (start: number, count: number): string[] => {
        const vals: string[] = [];
        for (let c = start + 1; c < row.length && vals.length < count; c++) {
          if (hoPicCol !== undefined && c >= hoPicCol) break;
          if (row[c] !== '') vals.push(row[c]);
        }
        return vals;
      };

      const prVals = getNextNumericCells(prPicCol, 6);
      const [dibeliStr = '0', datangStr = '0'] = (prVals[5] || '0 / 0').split('/');
      parsedPrPics.push({
        pic: picName,
        koordinator: existing?.koordinator ?? null,
        unitPenugasan: existing?.unitPenugasan ?? null,
        outstanding: parseIdNumber(prVals[0]),
        belumPlan: parseIdNumber(prVals[1]),
        lokalOnline: parseIdNumber(prVals[2]),
        ln: parseIdNumber(prVals[3]),
        ditemukan: parseIdNumber(prVals[4]),
        dibeli: parseIdNumber(dibeliStr),
        datang: parseIdNumber(datangStr),
      });

      if (hoPicCol !== undefined && row[hoPicCol]) {
        const hoVals: string[] = [];
        for (let c = hoPicCol + 1; c < row.length && hoVals.length < 5; c++) {
          if (row[c] !== '') hoVals.push(row[c]);
        }
        parsedHoPics.push({
          pic: row[hoPicCol],
          total: parseIdNumber(hoVals[0]),
          done: parseIdNumber(hoVals[1]),
          outstanding: parseIdNumber(hoVals[2]),
          onProgress: parseIdNumber(hoVals[3]),
          terlambat: parseIdNumber(hoVals[4]),
        });
      }
    }

    if (parsedPrPics.length > 0) next.picPr = parsedPrPics;
    if (parsedHoPics.length > 0) next.picHo = parsedHoPics;
  }

  // Belum ada plan & Belum status derived fallback
  const belumAdaPlanItem = next.reminders.find((r) => r.id === 'belum-ada-plan');
  if (belumAdaPlanItem) {
    next.prSummary.belumAdaPlan = belumAdaPlanItem.count;
  }
  next.hoSummary.belumStatus = Math.max(
    0,
    next.hoSummary.outstanding - next.hoSummary.onProgress
  );

  // Unit tables
  const unitHeaderIdx = rows.findIndex(
    (r) => r.filter((c) => c === 'UNIT').length >= 1 && r.includes('OUTSTANDING')
  );
  if (unitHeaderIdx !== -1) {
    const headerRow = rows[unitHeaderIdx];
    const unitCols = headerRow
      .map((c, idx) => (c === 'UNIT' ? idx : -1))
      .filter((i) => i !== -1);
    const prUnits: typeof next.topUnitsPr = [];
    const hoUnits: typeof next.topUnitsHo = [];

    for (let r = unitHeaderIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const prName = unitCols[0] !== undefined ? row[unitCols[0]] : '';
      const hoName = unitCols[1] !== undefined ? row[unitCols[1]] : '';
      if (!prName && !hoName) break;
      if (prName && row[unitCols[0] + 1] !== undefined) {
        prUnits.push({ unit: prName, count: parseIdNumber(row[unitCols[0] + 1]) });
      }
      if (hoName && row[unitCols[1] + 1] !== undefined) {
        hoUnits.push({ unit: hoName, count: parseIdNumber(row[unitCols[1] + 1]) });
      }
    }
    if (prUnits.length > 0) next.topUnitsPr = prUnits;
    if (hoUnits.length > 0) next.topUnitsHo = hoUnits;
  }

  // Hunting activity accumulation
  const actHeaderIdx = rows.findIndex((r) => r.includes('LOKAL H1–H3') || r.includes('LOKAL H1-H3'));
  if (actHeaderIdx !== -1) {
    const parsedAct: typeof next.huntingActivity = [];
    for (let r = actHeaderIdx + 1; r < Math.min(rows.length, actHeaderIdx + 7); r++) {
      const row = rows[r];
      const nonEmpty = row.filter((c) => c !== '');
      if (nonEmpty.length < 5) break;
      if (nonEmpty[0].toLowerCase() === 'charttype') break;
      parsedAct.push({
        pic: nonEmpty[0],
        lokalH1H3: parseIdNumber(nonEmpty[1]),
        onlineH1H3: parseIdNumber(nonEmpty[2]),
        lnH1H6: parseIdNumber(nonEmpty[3]),
        pembelian: parseIdNumber(nonEmpty[4]),
      });
    }
    if (parsedAct.length > 0) next.huntingActivity = parsedAct;
  }

  return next;
}

export function exportSummaryCsv(snapshot: PurchasingSnapshot): string {
  const lines: string[] = [
    `Laporan Purchasing Control,${snapshot.organization}`,
    `Tanggal Data,${snapshot.reportDate}`,
    '',
    'RINGKASAN PR OUTSTANDING',
    'Metrik,Jumlah',
    `Total PR,${snapshot.prSummary.totalPr}`,
    `Done,${snapshot.prSummary.done}`,
    `Outstanding,${snapshot.prSummary.outstanding}`,
    `Cancel,${snapshot.prSummary.cancel}`,
    `Belum PIC,${snapshot.prSummary.belumPic}`,
    `ETA Terlambat,${snapshot.prSummary.etaTerlambat}`,
    `Belum Ada Plan,${snapshot.prSummary.belumAdaPlan}`,
    '',
    'RINGKASAN HUNTING ORDER',
    'Metrik,Jumlah',
    `Total Hunting,${snapshot.hoSummary.totalHunting}`,
    `Done,${snapshot.hoSummary.done}`,
    `Outstanding,${snapshot.hoSummary.outstanding}`,
    `On Progress,${snapshot.hoSummary.onProgress}`,
    `Belum Status OP/Done,${snapshot.hoSummary.belumStatus}`,
    `Target Terlambat,${snapshot.hoSummary.targetTerlambat}`,
    '',
    'BEBAN KERJA PR PER PIC',
    'PIC,Koordinator,Unit Penugasan,Outstanding,Belum Plan,Lokal/Online,LN,Ditemukan,Dibeli,Datang',
    ...snapshot.picPr.map(
      (p) =>
        `${p.pic},${p.koordinator ?? '-'},${p.unitPenugasan ?? 0},${p.outstanding},${p.belumPlan},${p.lokalOnline},${p.ln},${p.ditemukan},${p.dibeli},${p.datang}`
    ),
    '',
    'HUNTING ORDER PER PIC',
    'PIC,Total,Done,Outstanding,On Progress,Terlambat',
    ...snapshot.picHo.map(
      (p) => `${p.pic},${p.total},${p.done},${p.outstanding},${p.onProgress},${p.terlambat}`
    ),
    '',
    'TOP UNIT PR OUTSTANDING',
    'Unit,PR Outstanding',
    ...snapshot.topUnitsPr.map((u) => `"${u.unit}",${u.count}`),
    '',
    'TOP UNIT HO OUTSTANDING',
    'Unit,HO Outstanding',
    ...snapshot.topUnitsHo.map((u) => `"${u.unit}",${u.count}`),
  ];
  return lines.join('\n');
}

export function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
