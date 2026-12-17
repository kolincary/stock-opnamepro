import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DayIndex, OpnameConfig, OpnameRow } from '../types/opname';
import { formatIndonesianDate } from '../utils/excelParser';

interface PrintableSheetProps {
  config: OpnameConfig;
  rows: OpnameRow[];
  isInteractive: boolean;
  onUpdateRow: (rowId: string, updater: (prev: OpnameRow) => OpnameRow) => void;
  onDeleteRow: (rowId: string) => void;
  onAddRows: (count: number) => void;
  onPasteBlock: (startRowIdx: number, startColIdx: number, text: string) => void;
}

export const PrintableSheet: React.FC<PrintableSheetProps> = ({
  config,
  rows,
  isInteractive,
  onUpdateRow,
  onDeleteRow,
  onAddRows,
  onPasteBlock,
}) => {
  const displayRowCount = Math.max(rows.length, config.minPrintRows);
  const paddedRows: Array<OpnameRow | null> = [];
  for (let i = 0; i < displayRowCount; i++) {
    paddedRows.push(rows[i] ?? null);
  }

  const handleNumberChange = (
    row: OpnameRow,
    dayIdx: DayIndex,
    field: 'data' | 'fisik',
    rawVal: string
  ) => {
    const trimmed = rawVal.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    if (parsed !== null && Number.isNaN(parsed)) return;
    onUpdateRow(row.id, (prev) => {
      const nextDays: OpnameRow['days'] = [
        { ...prev.days[0] },
        { ...prev.days[1] },
        { ...prev.days[2] },
      ];
      nextDays[dayIdx][field] = parsed;
      return { ...prev, days: nextDays };
    });
  };

  const handleCellPaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    const text = e.clipboardData.getData('text/plain');
    if (text.includes('\n') || text.includes('\t')) {
      e.preventDefault();
      onPasteBlock(rowIdx, colIdx, text);
    }
  };

  const renderCellDisplayValue = (
    row: OpnameRow | null,
    colType: 'msku' | 'data' | 'fisik',
    dayIdx?: DayIndex
  ): string => {
    if (!row) return '';
    if (config.printContentMode === 'blank') return '';
    if (colType === 'msku') return row.msku;
    if (dayIdx === undefined) return '';
    if (colType === 'data') {
      const v = row.days[dayIdx].data;
      return v !== null ? String(v) : '';
    }
    if (config.printContentMode === 'data_only') return '';
    const v = row.days[dayIdx].fisik;
    return v !== null ? String(v) : '';
  };

  return (
    <div className="print-only-container bg-white border border-slate-300 shadow-sm mx-auto w-full max-w-[800px] p-5 sm:p-7 print:p-0 print:border-0 print:shadow-none">
      {/* Optional Metadata Header */}
      {config.showMetaHeaderOnPrint && (
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2 text-slate-900 border-b border-slate-300 pb-1.5 print:mb-2">
          <div>
            <div className="text-sm font-bold tracking-tight print:text-xs">
              FORMULIR STOCK OPNAME BARANG
            </div>
            {(config.picName || config.warehouseNote) && (
              <div className="text-xs text-slate-600 mt-0.5 print:text-[10px]">
                {config.picName && <span>PIC: {config.picName}</span>}
                {config.picName && config.warehouseNote && <span className="mx-1.5">·</span>}
                {config.warehouseNote && <span>{config.warehouseNote}</span>}
              </div>
            )}
          </div>
          {(config.days[0].fullDate || config.days[2].fullDate) && (
            <div className="text-xs text-slate-600 tabular-nums print:text-[10px]">
              Periode: {formatIndonesianDate(config.days[0].fullDate)} s.d.{' '}
              {formatIndonesianDate(config.days[2].fullDate)}
            </div>
          )}
        </div>
      )}

      {/* Exact Screenshot Table Layout fitted to A4 */}
      <table className="opname-sheet-table text-[13px] print:text-[10.5px]">
        <colgroup>
          <col style={{ width: '40%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          {isInteractive && <col className="no-print" style={{ width: '34px' }} />}
        </colgroup>
        <thead>
          <tr className="h-9 print:h-7">
            <th
              rowSpan={2}
              className="text-center align-middle font-bold text-[17px] sm:text-[19px] print:text-[15px] tracking-tight px-2.5 py-1.5 uppercase select-none break-words"
            >
              {config.title || '\u00A0'}
            </th>
            <th
              colSpan={2}
              className="text-center align-middle font-bold text-[15px] print:text-[12.5px] py-1 tabular-nums"
            >
              {config.days[0].label || '\u00A0'}
            </th>
            <th
              colSpan={2}
              className="text-center align-middle font-bold text-[15px] print:text-[12.5px] py-1 tabular-nums"
            >
              {config.days[1].label || '\u00A0'}
            </th>
            <th
              colSpan={2}
              className="text-center align-middle font-bold text-[15px] print:text-[12.5px] py-1 tabular-nums"
            >
              {config.days[2].label || '\u00A0'}
            </th>
            {isInteractive && (
              <th
                rowSpan={2}
                className="no-print !border-0 bg-white w-8"
                aria-label="Aksi baris"
              />
            )}
          </tr>
          <tr className="h-8 print:h-6">
            <th className="text-center align-middle font-bold text-[13px] print:text-[10.5px] py-0.5">
              DATA
            </th>
            <th className="text-center align-middle font-bold text-[13px] print:text-[10.5px] py-0.5">
              FISIK
            </th>
            <th className="text-center align-middle font-bold text-[13px] print:text-[10.5px] py-0.5">
              DATA
            </th>
            <th className="text-center align-middle font-bold text-[13px] print:text-[10.5px] py-0.5">
              FISIK
            </th>
            <th className="text-center align-middle font-bold text-[13px] print:text-[10.5px] py-0.5">
              DATA
            </th>
            <th className="text-center align-middle font-bold text-[13px] print:text-[10.5px] py-0.5">
              FISIK
            </th>
          </tr>
        </thead>
        <tbody>
          {paddedRows.map((row, rowIdx) => (
            <tr key={row ? row.id : `empty-${rowIdx}`} className="h-8 group">
              {/* Column A: MSKU */}
              <td className="p-0 align-middle overflow-hidden">
                {isInteractive && row ? (
                  <>
                    <input
                      type="text"
                      value={row.msku}
                      aria-label={`MSKU baris ${rowIdx + 1}`}
                      onChange={(e) =>
                        onUpdateRow(row.id, (prev) => ({ ...prev, msku: e.target.value }))
                      }
                      onPaste={(e) => handleCellPaste(e, rowIdx, 0)}
                      placeholder={rowIdx === 0 ? 'Ketik atau tempel MSKU...' : ''}
                      className="no-print w-full h-8 px-2.5 text-[13px] bg-transparent focus:bg-blue-50/70 focus:outline-none placeholder:text-slate-500"
                    />
                    <span className="hidden print:block px-2 py-0.5 text-[10.5px] leading-tight break-words">
                      {renderCellDisplayValue(row, 'msku')}
                    </span>
                  </>
                ) : (
                  <span className="block px-2.5 py-0.5 text-[13px] print:text-[10.5px] leading-tight break-words">
                    {renderCellDisplayValue(row, 'msku')}
                  </span>
                )}
              </td>

              {/* Days 1, 2, 3 (DATA / FISIK) */}
              {([0, 1, 2] as DayIndex[]).map((dayIdx) => (
                <React.Fragment key={dayIdx}>
                  {/* DATA */}
                  <td className="p-0 align-middle text-center">
                    {isInteractive && row ? (
                      <>
                        <input
                          type="number"
                          inputMode="numeric"
                          aria-label={`Data hari ${dayIdx + 1} baris ${rowIdx + 1}`}
                          value={row.days[dayIdx].data ?? ''}
                          onChange={(e) => handleNumberChange(row, dayIdx, 'data', e.target.value)}
                          onPaste={(e) => handleCellPaste(e, rowIdx, 1 + dayIdx * 2)}
                          className="no-print w-full h-8 px-1 text-center text-[13px] font-mono tabular-nums bg-transparent focus:bg-blue-50/70 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="hidden print:block px-0.5 text-center font-mono tabular-nums text-[10.5px]">
                          {renderCellDisplayValue(row, 'data', dayIdx)}
                        </span>
                      </>
                    ) : (
                      <span className="block px-0.5 text-center font-mono tabular-nums text-[13px] print:text-[10.5px]">
                        {renderCellDisplayValue(row, 'data', dayIdx)}
                      </span>
                    )}
                  </td>

                  {/* FISIK */}
                  <td className="p-0 align-middle text-center">
                    {isInteractive && row ? (
                      <>
                        <input
                          type="number"
                          inputMode="numeric"
                          aria-label={`Fisik hari ${dayIdx + 1} baris ${rowIdx + 1}`}
                          value={row.days[dayIdx].fisik ?? ''}
                          onChange={(e) => handleNumberChange(row, dayIdx, 'fisik', e.target.value)}
                          onPaste={(e) => handleCellPaste(e, rowIdx, 2 + dayIdx * 2)}
                          className="no-print w-full h-8 px-1 text-center text-[13px] font-mono tabular-nums bg-transparent focus:bg-blue-50/70 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="hidden print:block px-0.5 text-center font-mono tabular-nums text-[10.5px]">
                          {renderCellDisplayValue(row, 'fisik', dayIdx)}
                        </span>
                      </>
                    ) : (
                      <span className="block px-0.5 text-center font-mono tabular-nums text-[13px] print:text-[10.5px]">
                        {renderCellDisplayValue(row, 'fisik', dayIdx)}
                      </span>
                    )}
                  </td>
                </React.Fragment>
              ))}

              {/* Row Delete Action (screen only) */}
              {isInteractive && (
                <td className="no-print !border-0 pl-1 align-middle">
                  {row && (
                    <button
                      type="button"
                      onClick={() => onDeleteRow(row.id)}
                      title="Hapus baris"
                      aria-label="Hapus baris"
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-500 hover:text-red-600 rounded transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Screen helper for adding rows */}
      {isInteractive && (
        <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAddRows(5)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah 5 Baris</span>
            </button>
            <button
              type="button"
              onClick={() => onAddRows(15)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah 15 Baris</span>
            </button>
          </div>
          <span>Tips: Bisa salin-tempel langsung dari Excel ke dalam sel tabel.</span>
        </div>
      )}

      {/* Optional Signature Footer */}
      {config.showSignatureFooterOnPrint && (
        <div className="mt-4 pt-2 grid grid-cols-3 gap-6 text-center text-xs text-slate-800 print:mt-3 print:text-[10.5px]">
          <div>
            <div className="font-medium">Disiapkan Oleh (Admin)</div>
            <div className="mt-10 print:mt-8 border-b border-slate-400 mx-4" />
          </div>
          <div>
            <div className="font-medium">Dihitung Oleh (Gudang)</div>
            <div className="mt-10 print:mt-8 border-b border-slate-400 mx-4" />
          </div>
          <div>
            <div className="font-medium">Diperiksa Oleh (SPV)</div>
            <div className="mt-10 print:mt-8 border-b border-slate-400 mx-4" />
          </div>
        </div>
      )}
    </div>
  );
};
