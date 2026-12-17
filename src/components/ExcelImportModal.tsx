import React, { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Upload, X, CheckCircle2, AlertCircle } from 'lucide-react';
import type { DayConfig, DayIndex, ParsedWorkbook } from '../types/opname';

interface ExcelImportModalProps {
  workbook: ParsedWorkbook;
  days: [DayConfig, DayConfig, DayConfig];
  defaultDay: DayIndex;
  onClose: () => void;
  onConfirm: (params: {
    sheetIndex: number;
    targetDay: DayIndex;
    importMode: 'replace' | 'merge';
    importTarget: 'data_only' | 'fisik_only' | 'both' | 'three_day_template';
    mapping: {
      mskuCol: number;
      productNameCol: number | null;
      dataCol: number | null;
      fisikCol: number | null;
    };
  }) => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  workbook,
  days,
  defaultDay,
  onClose,
  onConfirm,
}) => {
  const [sheetIndex, setSheetIndex] = useState(0);
  const activeSheet = workbook.sheets[sheetIndex] ?? workbook.sheets[0];

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const [targetDay, setTargetDay] = useState<DayIndex>(defaultDay);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [importTarget, setImportTarget] = useState<
    'data_only' | 'fisik_only' | 'both' | 'three_day_template'
  >(() => {
    if (activeSheet?.isThreeDayTemplate) return 'three_day_template';
    if (activeSheet?.suggestedMapping.dataCol !== null && activeSheet?.suggestedMapping.fisikCol !== null) {
      return 'both';
    }
    if (activeSheet?.suggestedMapping.fisikCol !== null && activeSheet?.suggestedMapping.dataCol === null) {
      return 'fisik_only';
    }
    return 'data_only';
  });

  const [mskuCol, setMskuCol] = useState<number>(activeSheet?.suggestedMapping.mskuCol ?? 0);
  const [productNameCol, setProductNameCol] = useState<number | null>(
    activeSheet?.suggestedMapping.productNameCol ?? null
  );
  const [dataCol, setDataCol] = useState<number | null>(activeSheet?.suggestedMapping.dataCol ?? null);
  const [fisikCol, setFisikCol] = useState<number | null>(activeSheet?.suggestedMapping.fisikCol ?? null);

  const handleSheetChange = (nextIdx: number) => {
    setSheetIndex(nextIdx);
    const nextSheet = workbook.sheets[nextIdx];
    if (!nextSheet) return;
    setMskuCol(nextSheet.suggestedMapping.mskuCol ?? 0);
    setProductNameCol(nextSheet.suggestedMapping.productNameCol ?? null);
    setDataCol(nextSheet.suggestedMapping.dataCol ?? null);
    setFisikCol(nextSheet.suggestedMapping.fisikCol ?? null);
    if (nextSheet.isThreeDayTemplate) {
      setImportTarget('three_day_template');
    } else if (nextSheet.suggestedMapping.dataCol !== null && nextSheet.suggestedMapping.fisikCol !== null) {
      setImportTarget('both');
    } else {
      setImportTarget('data_only');
    }
  };

  const previewRows = useMemo(() => {
    if (!activeSheet) return [];
    const start = activeSheet.isThreeDayTemplate ? 2 : activeSheet.headerRowIndex + 1;
    return activeSheet.rawRows.slice(start, start + 5);
  }, [activeSheet]);

  const totalDataRows = useMemo(() => {
    if (!activeSheet) return 0;
    const start = activeSheet.isThreeDayTemplate ? 2 : activeSheet.headerRowIndex + 1;
    return Math.max(0, activeSheet.rawRows.length - start);
  }, [activeSheet]);

  const canSubmit = useMemo(() => {
    if (!activeSheet) return false;
    if (importTarget === 'three_day_template') return activeSheet.isThreeDayTemplate;
    if (importTarget === 'data_only') return dataCol !== null;
    if (importTarget === 'fisik_only') return fisikCol !== null;
    return dataCol !== null || fisikCol !== null;
  }, [activeSheet, importTarget, dataCol, fisikCol]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-title"
    >
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="excel-import-title" className="text-base font-bold text-slate-900 truncate">
                Impor Data Excel Ginee / Hitungan Fisik
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {workbook.fileName} · {totalDataRows} baris terdeteksi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Tutup dialog impor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {workbook.sheets.length > 1 && (
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pilih Sheet Excel
              </span>
              <div role="group" aria-label="Pilih sheet Excel" className="flex flex-wrap gap-2">
                {workbook.sheets.map((s, idx) => (
                  <button
                    key={s.sheetName}
                    type="button"
                    onClick={() => handleSheetChange(idx)}
                    aria-pressed={idx === sheetIndex}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${idx === sheetIndex
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    {s.sheetName}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeSheet?.isThreeDayTemplate && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Format Template 3 Hari Terdeteksi.</span>{' '}
                Anda dapat mengimpor seluruh kolom 3 hari (DATA &amp; FISIK) sekaligus atau memetakan kolom secara manual.
              </div>
            </div>
          )}

          {/* Target options */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="import-target"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Jenis Data yang Diimpor
              </label>
              <select
                id="import-target"
                value={importTarget}
                onChange={(e) =>
                  setImportTarget(
                    e.target.value as 'data_only' | 'fisik_only' | 'both' | 'three_day_template'
                  )
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                {activeSheet?.isThreeDayTemplate && (
                  <option value="three_day_template">Template 3 Hari Lengkap (DATA + FISIK)</option>
                )}
                <option value="data_only">Stok Sistem Ginee saja (kolom DATA)</option>
                <option value="fisik_only">Hasil Hitungan Fisik saja (kolom FISIK)</option>
                <option value="both">Stok Ginee (DATA) &amp; Fisik (FISIK) sekaligus</option>
              </select>
            </div>

            {importTarget !== 'three_day_template' && (
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Masukkan ke Kolom Tanggal
                </span>
                <div
                  role="group"
                  aria-label="Pilih kolom tanggal tujuan"
                  className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg"
                >
                  {days.map((d, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setTargetDay(idx as DayIndex)}
                      aria-pressed={targetDay === idx}
                      className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap truncate ${targetDay === idx
                        ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300'
                        : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      {d.label ? `Tgl ${d.label}` : `Hari ${idx + 1}`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {importTarget !== 'three_day_template' && (
            <>
              {/* Column Mapping */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="import-msku-col"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Kolom MSKU (Ginee)
                  </label>
                  <select
                    id="import-msku-col"
                    value={mskuCol}
                    onChange={(e) => setMskuCol(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-blue-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 font-medium"
                  >
                    {activeSheet?.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="import-name-col"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Kolom Nama Produk (Opsional)
                  </label>
                  <select
                    id="import-name-col"
                    value={productNameCol === null ? '' : productNameCol}
                    onChange={(e) =>
                      setProductNameCol(e.target.value === '' ? null : Number(e.target.value))
                    }
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">-- Tidak ada --</option>
                    {activeSheet?.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                {(importTarget === 'data_only' || importTarget === 'both') && (
                  <div>
                    <label
                      htmlFor="import-data-col"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Kolom Stok Ginee (DATA)
                    </label>
                    <select
                      id="import-data-col"
                      value={dataCol === null ? '' : dataCol}
                      onChange={(e) =>
                        setDataCol(e.target.value === '' ? null : Number(e.target.value))
                      }
                      className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">-- Pilih Kolom --</option>
                      {activeSheet?.headers.map((h, i) => (
                        <option key={i} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(importTarget === 'fisik_only' || importTarget === 'both') && (
                  <div>
                    <label
                      htmlFor="import-fisik-col"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Kolom Stok Fisik (FISIK)
                    </label>
                    <select
                      id="import-fisik-col"
                      value={fisikCol === null ? '' : fisikCol}
                      onChange={(e) =>
                        setFisikCol(e.target.value === '' ? null : Number(e.target.value))
                      }
                      className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">-- Pilih Kolom --</option>
                      {activeSheet?.headers.map((h, i) => (
                        <option key={i} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Merge vs Replace */}
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Metode Pengisian Data
                </span>
                <div
                  role="group"
                  aria-label="Metode pengisian data"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => setImportMode('merge')}
                    aria-pressed={importMode === 'merge'}
                    className={`text-left p-3 rounded-lg border transition-colors ${importMode === 'merge'
                      ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    <div className="text-xs font-bold text-slate-900">
                      Gabungkan Berdasarkan MSKU (Direkomendasikan)
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Menjaga data hari lain dan mencocokkan stok ke SKU yang sudah ada.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    aria-pressed={importMode === 'replace'}
                    className={`text-left p-3 rounded-lg border transition-colors ${importMode === 'replace'
                      ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    <div className="text-xs font-bold text-slate-900">
                      Ganti Seluruh Tabel
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Menghapus baris saat ini dan menggantinya dengan isi file Excel baru.
                    </div>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Preview */}
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-1.5">
              Pratinjau 5 Baris Pertama
            </div>
            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    {activeSheet?.headers.slice(0, 7).map((h, i) => (
                      <th key={i} className="px-3 py-2 font-semibold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-4 text-center text-slate-500">
                        Tidak ada baris data pada sheet ini.
                      </td>
                    </tr>
                  ) : (
                    previewRows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/60">
                        {activeSheet?.headers.slice(0, 7).map((_, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-3 py-2 text-slate-700 whitespace-nowrap max-w-[200px] truncate tabular-nums"
                          >
                            {String((row ?? [])[cIdx] ?? '') || '-'}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {!canSubmit && (
            <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Pilih kolom sumber stok (DATA atau FISIK) sebelum mengimpor.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() =>
              onConfirm({
                sheetIndex,
                targetDay,
                importMode,
                importTarget,
                mapping: {
                  mskuCol,
                  productNameCol,
                  dataCol,
                  fisikCol,
                },
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Terapkan ke Tabel Opname</span>
          </button>
        </div>
      </div>
    </div>
  );
};
