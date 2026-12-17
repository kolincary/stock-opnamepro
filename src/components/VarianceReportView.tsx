import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileDown,
  FileSpreadsheet,
  Search,
  Upload,
} from 'lucide-react';
import type { DayIndex, OpnameConfig, OpnameRow, VarianceStatus } from '../types/opname';
import { calculateRowVariance, formatIndonesianDate } from '../utils/excelParser';

type FilterStatus = 'all' | 'discrepancy' | 'short' | 'over' | 'match' | 'pending';

interface VarianceReportViewProps {
  config: OpnameConfig;
  rows: OpnameRow[];
  activeDay: DayIndex;
  onChangeActiveDay: (day: DayIndex) => void;
  onUpdateRow: (rowId: string, updater: (prev: OpnameRow) => OpnameRow) => void;
  onTriggerImport: () => void;
  onDownloadSample: () => void;
  onExportVariancePdf: () => void;
  onExportExcel: () => void;
}

export const VarianceReportView: React.FC<VarianceReportViewProps> = ({
  config,
  rows,
  activeDay,
  onChangeActiveDay,
  onUpdateRow,
  onTriggerImport,
  onDownloadSample,
  onExportVariancePdf,
  onExportExcel,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');

  const populatedRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.msku.trim() !== '' ||
          r.days.some((d) => d.data !== null || d.fisik !== null)
      ),
    [rows]
  );

  const enrichedRows = useMemo(
    () =>
      populatedRows.map((row) => ({
        row,
        variance: calculateRowVariance(row, activeDay),
      })),
    [populatedRows, activeDay]
  );

  const summary = useMemo(() => {
    let totalGinee = 0;
    let totalFisik = 0;
    let matchCount = 0;
    let shortCount = 0;
    let overCount = 0;
    let pendingCount = 0;

    for (const item of enrichedRows) {
      const { data, fisik, status } = item.variance;
      if (data !== null) totalGinee += data;
      if (fisik !== null) totalFisik += fisik;
      if (status === 'match') matchCount++;
      else if (status === 'short') shortCount++;
      else if (status === 'over') overCount++;
      else if (status === 'pending') pendingCount++;
    }

    return {
      totalItems: enrichedRows.length,
      totalGinee,
      totalFisik,
      netSelisih: totalFisik - totalGinee,
      matchCount,
      shortCount,
      overCount,
      pendingCount,
      discrepancyCount: shortCount + overCount,
    };
  }, [enrichedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedRows.filter(({ row, variance }) => {
      if (q) {
        const hitMsku = row.msku.toLowerCase().includes(q);
        const hitName = row.productName.toLowerCase().includes(q);
        if (!hitMsku && !hitName) return false;
      }

      if (filterStatus === 'all') return true;
      if (filterStatus === 'discrepancy') {
        return variance.status === 'short' || variance.status === 'over';
      }
      return variance.status === filterStatus;
    });
  }, [enrichedRows, searchQuery, filterStatus]);

  const handleNumberInput = (row: OpnameRow, field: 'data' | 'fisik', rawVal: string) => {
    const trimmed = rawVal.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    if (parsed !== null && Number.isNaN(parsed)) return;
    onUpdateRow(row.id, (prev) => {
      const nextDays: OpnameRow['days'] = [
        { ...prev.days[0] },
        { ...prev.days[1] },
        { ...prev.days[2] },
      ];
      nextDays[activeDay][field] = parsed;
      return { ...prev, days: nextDays };
    });
  };

  const renderStatusCell = (status: VarianceStatus, selisih: number | null) => {
    if (status === 'match') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Cocok</span>
        </span>
      );
    }
    if (status === 'short') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
          <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
          <span>Kurang ({selisih})</span>
        </span>
      );
    }
    if (status === 'over') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          <span>Lebih (+{selisih})</span>
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Belum Hitung</span>
        </span>
      );
    }
    return <span className="text-xs text-slate-500">Kosong</span>;
  };

  return (
    <div className="space-y-5">
      {/* Day selector & Export actions bar */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-600">Pilih Tanggal Opname:</span>
          <div
            role="group"
            aria-label="Pilih tanggal opname"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {([0, 1, 2] as DayIndex[]).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onChangeActiveDay(idx)}
                aria-pressed={activeDay === idx}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${activeDay === idx
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                {config.days[idx].label ? `Tgl ${config.days[idx].label}` : `Hari ${idx + 1}`}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {formatIndonesianDate(config.days[activeDay].fullDate)} · {config.title || 'MSKU LANTAI 2'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTriggerImport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Impor Excel Ginee</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
          <button
            type="button"
            onClick={onExportVariancePdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Ekspor Laporan PDF</span>
          </button>
        </div>
      </div>

      {/* Print-only report header */}
      <div className="hidden print:block mb-4 border-b border-slate-400 pb-3">
        <div className="text-base font-bold text-black">
          LAPORAN SELISIH STOCK OPNAME (GINEE vs FISIK)
        </div>
        <div className="text-xs text-slate-700 mt-1">
          Lokasi: {config.title || 'MSKU LANTAI 2'} · Tanggal:{' '}
          {formatIndonesianDate(config.days[activeDay].fullDate)} (Kolom {config.days[activeDay].label})
          {config.picName ? ` · PIC: ${config.picName}` : ''}
        </div>
      </div>

      {/* Summary KPI Grid (single elevation, hairline borders) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden print:rounded-none print:border-black">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Total SKU Terdata</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {summary.totalItems}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.pendingCount} belum dihitung
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Total Stok Ginee (DATA)</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {summary.totalGinee}
          </div>
          <div className="mt-1 text-xs text-slate-500">Stok sistem tanggal {config.days[activeDay].label}</div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Total Stok Fisik</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {summary.totalFisik}
          </div>
          <div className="mt-1 text-xs text-slate-500">Hasil hitungan gudang</div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Selisih Bersih</div>
          <div
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${summary.netSelisih < 0
              ? 'text-red-700'
              : summary.netSelisih > 0
                ? 'text-amber-700'
                : 'text-emerald-700'
              }`}
          >
            {summary.netSelisih > 0 ? `+${summary.netSelisih}` : summary.netSelisih}
          </div>
          <div className="mt-1 text-xs text-slate-500">Fisik dikurangi Ginee</div>
        </div>

        <div className="p-4 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">Ringkasan Status</div>
          <div className="mt-1.5 space-y-1 text-xs tabular-nums">
            <div className="flex items-center justify-between text-emerald-700 font-medium">
              <span>Cocok</span>
              <span className="font-mono">{summary.matchCount} SKU</span>
            </div>
            <div className="flex items-center justify-between text-red-700 font-medium">
              <span>Kurang (-)</span>
              <span className="font-mono">{summary.shortCount} SKU</span>
            </div>
            <div className="flex items-center justify-between text-amber-700 font-medium">
              <span>Lebih (+)</span>
              <span className="font-mono">{summary.overCount} SKU</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Data Grid or Empty State */}
      {populatedRows.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="mx-auto w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 mb-3">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Belum Ada Data Barang untuk Dibandingkan</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
            Impor file Excel ekspor stok dari Ginee atau isi kode MSKU di tab Template Cetak untuk mulai menghitung selisih stok fisik.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onTriggerImport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>Impor Excel Ginee</span>
            </button>
            <button
              type="button"
              onClick={onDownloadSample}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4" />
              <span>Unduh Contoh Excel Ginee</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:border-black print:rounded-none">
          {/* Search and segmented status filter */}
          <div className="no-print p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Cari MSKU atau nama barang"
                placeholder="Cari MSKU atau nama barang..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div
              role="group"
              aria-label="Filter status selisih"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
            >
              {(
                [
                  { id: 'all', label: `Semua (${summary.totalItems})` },
                  { id: 'discrepancy', label: `Ada Selisih (${summary.discrepancyCount})` },
                  { id: 'short', label: `Kurang (${summary.shortCount})` },
                  { id: 'over', label: `Lebih (${summary.overCount})` },
                  { id: 'match', label: `Cocok (${summary.matchCount})` },
                  { id: 'pending', label: `Belum Hitung (${summary.pendingCount})` },
                ] as Array<{ id: FilterStatus; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id)}
                  aria-pressed={filterStatus === tab.id}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${filterStatus === tab.id
                    ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Comparison Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 print:bg-slate-100 print:border-black">
                  <th className="px-3 py-2.5 w-10 text-center">No</th>
                  <th className="px-3 py-2.5 min-w-[160px]">MSKU / Kode</th>
                  <th className="px-3 py-2.5 min-w-[200px]">Nama Barang</th>
                  <th className="px-3 py-2.5 w-28 text-right">Ginee ({config.days[activeDay].label})</th>
                  <th className="px-3 py-2.5 w-28 text-right">Fisik ({config.days[activeDay].label})</th>
                  <th className="px-3 py-2.5 w-24 text-right">Selisih</th>
                  <th className="px-3 py-2.5 w-36">Status</th>
                  <th className="px-3 py-2.5 min-w-[150px]">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      <div className="inline-flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-slate-500" aria-hidden="true" />
                        <span>Tidak ada item yang cocok dengan filter saat ini.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRows.map(({ row, variance }, idx) => {
                    const rowBg =
                      variance.status === 'short'
                        ? 'bg-red-50/40 hover:bg-red-50/70'
                        : variance.status === 'over'
                          ? 'bg-amber-50/40 hover:bg-amber-50/70'
                          : 'hover:bg-slate-50';

                    return (
                      <tr key={row.id} className={`h-10 transition-colors ${rowBg}`}>
                        <td className="px-3 py-1.5 text-center text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-1.5 font-semibold text-slate-900">
                          {row.msku || '-'}
                        </td>
                        <td className="px-3 py-1.5 text-slate-600">
                          <input
                            type="text"
                            value={row.productName}
                            aria-label={`Nama barang baris ${idx + 1}`}
                            onChange={(e) =>
                              onUpdateRow(row.id, (prev) => ({
                                ...prev,
                                productName: e.target.value,
                              }))
                            }
                            placeholder="Opsional..."
                            className="no-print w-full bg-transparent text-xs text-slate-700 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1.5 py-1"
                          />
                          <span className="hidden print:inline">{row.productName || '-'}</span>
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <input
                            type="number"
                            inputMode="numeric"
                            aria-label={`Stok data Ginee baris ${idx + 1}`}
                            value={row.days[activeDay].data ?? ''}
                            onChange={(e) => handleNumberInput(row, 'data', e.target.value)}
                            placeholder="0"
                            className="no-print w-20 text-right font-mono tabular-nums text-xs bg-white border border-slate-200 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-600 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <span className="hidden print:inline font-mono tabular-nums">
                            {variance.data ?? '-'}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <input
                            type="number"
                            inputMode="numeric"
                            aria-label={`Stok fisik baris ${idx + 1}`}
                            value={row.days[activeDay].fisik ?? ''}
                            onChange={(e) => handleNumberInput(row, 'fisik', e.target.value)}
                            placeholder="Isi..."
                            className="no-print w-20 text-right font-mono tabular-nums text-xs bg-white border border-blue-300 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-600 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <span className="hidden print:inline font-mono tabular-nums">
                            {variance.fisik ?? '-'}
                          </span>
                        </td>
                        <td
                          className={`px-3 py-1.5 text-right font-mono font-bold tabular-nums ${variance.selisih === null
                            ? 'text-slate-500'
                            : variance.selisih < 0
                              ? 'text-red-700'
                              : variance.selisih > 0
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                        >
                          {variance.selisih === null
                            ? '-'
                            : variance.selisih > 0
                              ? `+${variance.selisih}`
                              : variance.selisih}
                        </td>
                        <td className="px-3 py-1.5 whitespace-nowrap">
                          {renderStatusCell(variance.status, variance.selisih)}
                        </td>
                        <td className="px-3 py-1.5">
                          <input
                            type="text"
                            value={row.note}
                            aria-label={`Catatan selisih baris ${idx + 1}`}
                            onChange={(e) =>
                              onUpdateRow(row.id, (prev) => ({ ...prev, note: e.target.value }))
                            }
                            placeholder="Catatan selisih..."
                            className="no-print w-full bg-transparent text-xs text-slate-700 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1.5 py-1"
                          />
                          <span className="hidden print:inline">{row.note || ''}</span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
