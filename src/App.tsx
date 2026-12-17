import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Eraser,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Printer,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { DatePickerField } from './components/DatePickerField';
import { ExcelImportModal } from './components/ExcelImportModal';
import { PrintableSheet } from './components/PrintableSheet';
import { QuickPasteModal } from './components/QuickPasteModal';
import { VarianceReportView } from './components/VarianceReportView';
import type {
  DateFormatMode,
  DayConfig,
  DayIndex,
  OpnameConfig,
  OpnameRow,
  ParsedWorkbook,
  PrintContentMode,
} from './types/opname';
import {
  applyImportedSheet,
  createEmptyRow,
  downloadSampleGineeExcel,
  exportOpnameToExcel,
  generateThreeDays,
  parseExcelFile,
  parseNumericCell,
} from './utils/excelParser';
import { exportTemplatePdf, exportVariancePdf } from './utils/pdfExporter';

const STORAGE_KEY_CONFIG = 'opnamegudang_config_v1';
const STORAGE_KEY_ROWS = 'opnamegudang_rows_v1';

function getDefaultConfig(): OpnameConfig {
  const defaultStart = '2026-12-17';
  return {
    title: 'MSKU LANTAI 2',
    startDate: defaultStart,
    dateFormatMode: 'day_only',
    days: generateThreeDays(defaultStart, 'day_only'),
    minPrintRows: 22,
    printContentMode: 'full',
    showMetaHeaderOnPrint: false,
    showSignatureFooterOnPrint: false,
    picName: '',
    warehouseNote: '',
  };
}

function getInitialRows(): OpnameRow[] {
  return Array.from({ length: 22 }, () => createEmptyRow());
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'template' | 'variance'>('template');
  const [activeDay, setActiveDay] = useState<DayIndex>(0);

  const [config, setConfig] = useState<OpnameConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CONFIG);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<OpnameConfig>;
        const base = getDefaultConfig();
        return {
          ...base,
          ...parsed,
          days:
            Array.isArray(parsed.days) && parsed.days.length === 3
              ? (parsed.days as [DayConfig, DayConfig, DayConfig])
              : base.days,
        };
      }
    } catch {
      // ignore storage errors
    }
    return getDefaultConfig();
  });

  const [rows, setRows] = useState<OpnameRow[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ROWS);
      if (saved) {
        const parsed = JSON.parse(saved) as OpnameRow[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return getInitialRows();
  });

  const [pendingWorkbook, setPendingWorkbook] = useState<ParsedWorkbook | null>(null);
  const [showQuickPaste, setShowQuickPaste] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
    } catch {
      // ignore storage errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ROWS, JSON.stringify(rows));
    } catch {
      // ignore storage errors
    }
  }, [rows]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleStartDateChange = (nextDate: string) => {
    setConfig((prev) => {
      const mode = prev.dateFormatMode === 'custom' ? 'day_only' : prev.dateFormatMode;
      return {
        ...prev,
        startDate: nextDate,
        dateFormatMode: prev.dateFormatMode === 'custom' ? 'day_only' : prev.dateFormatMode,
        days: generateThreeDays(nextDate, mode),
      };
    });
  };

  const handleDateFormatModeChange = (mode: DateFormatMode) => {
    setConfig((prev) => {
      if (mode === 'custom') {
        return { ...prev, dateFormatMode: 'custom' };
      }
      return {
        ...prev,
        dateFormatMode: mode,
        days: generateThreeDays(prev.startDate, mode),
      };
    });
  };

  const handleClearAllDates = () => {
    setConfig((prev) => ({
      ...prev,
      startDate: '',
      dateFormatMode: 'custom',
      days: [
        { label: '', fullDate: '' },
        { label: '', fullDate: '' },
        { label: '', fullDate: '' },
      ],
    }));
  };

  const handleCustomDayLabelChange = (dayIdx: DayIndex, value: string) => {
    setConfig((prev) => {
      const nextDays: [DayConfig, DayConfig, DayConfig] = [
        { ...prev.days[0] },
        { ...prev.days[1] },
        { ...prev.days[2] },
      ];
      nextDays[dayIdx].label = value;
      return {
        ...prev,
        dateFormatMode: 'custom',
        days: nextDays,
      };
    });
  };

  const handleUpdateRow = (rowId: string, updater: (prev: OpnameRow) => OpnameRow) => {
    setRows((prev) => prev.map((r) => (r.id === rowId ? updater(r) : r)));
  };

  const handleDeleteRow = (rowId: string) => {
    setRows((prev) => {
      const next = prev.filter((r) => r.id !== rowId);
      return next.length > 0 ? next : [createEmptyRow()];
    });
  };

  const handleAddRows = (count: number) => {
    setRows((prev) => [...prev, ...Array.from({ length: count }, () => createEmptyRow())]);
  };

  const handlePasteBlock = (startRowIdx: number, startColIdx: number, rawText: string) => {
    const pastedLines = rawText
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n');
    if (pastedLines.length > 1 && pastedLines[pastedLines.length - 1] === '') {
      pastedLines.pop();
    }
    const matrix = pastedLines.map((line) => line.split('\t'));

    setRows((prev) => {
      const neededLength = Math.max(prev.length, startRowIdx + matrix.length);
      const next = [...prev];
      while (next.length < neededLength) {
        next.push(createEmptyRow());
      }

      matrix.forEach((cols, rOffset) => {
        const targetRowIdx = startRowIdx + rOffset;
        const row = {
          ...next[targetRowIdx],
          days: [
            { ...next[targetRowIdx].days[0] },
            { ...next[targetRowIdx].days[1] },
            { ...next[targetRowIdx].days[2] },
          ] as OpnameRow['days'],
        };

        cols.forEach((cellVal, cOffset) => {
          const targetCol = startColIdx + cOffset;
          if (targetCol === 0) {
            row.msku = cellVal.trim();
          } else if (targetCol >= 1 && targetCol <= 6) {
            const dIdx = Math.floor((targetCol - 1) / 2) as DayIndex;
            const field = (targetCol - 1) % 2 === 0 ? 'data' : 'fisik';
            row.days[dIdx][field] = parseNumericCell(cellVal);
          }
        });

        next[targetRowIdx] = row;
      });

      return next;
    });
  };

  const handleFilePicked = async (file: File) => {
    setIsParsingFile(true);
    try {
      const parsed = await parseExcelFile(file);
      if (parsed.sheets.length === 0) {
        setNotice({ type: 'error', text: 'File Excel tidak memiliki sheet yang bisa dibaca.' });
        return;
      }
      setPendingWorkbook(parsed);
    } catch {
      setNotice({
        type: 'error',
        text: 'Gagal membaca file Excel. Pastikan format file adalah .xlsx, .xls, atau .csv.',
      });
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleTriggerFileUpload = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleConfirmImport = (params: {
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
  }) => {
    if (!pendingWorkbook) return;
    const sheet = pendingWorkbook.sheets[params.sheetIndex];
    if (!sheet) return;

    const result = applyImportedSheet({
      existingRows: rows,
      sheet,
      targetDay: params.targetDay,
      importMode: params.importMode,
      importTarget: params.importTarget,
      mapping: params.mapping,
    });

    const padded =
      result.rows.length < config.minPrintRows
        ? [
          ...result.rows,
          ...Array.from({ length: config.minPrintRows - result.rows.length }, () =>
            createEmptyRow()
          ),
        ]
        : result.rows;

    setRows(padded);
    setActiveDay(params.targetDay);
    setPendingWorkbook(null);

    if (params.importTarget === 'three_day_template') {
      setNotice({
        type: 'success',
        text: `Berhasil mengimpor ${result.importedCount} baris dari template 3 hari.`,
      });
    } else if (params.importMode === 'merge') {
      setNotice({
        type: 'success',
        text: `Impor selesai untuk Tgl ${config.days[params.targetDay].label}: ${result.matchedCount} SKU diperbarui, ${result.addedCount} SKU baru ditambahkan.`,
      });
    } else {
      setNotice({
        type: 'success',
        text: `Berhasil mengimpor ${result.importedCount} SKU ke Tanggal ${config.days[params.targetDay].label}.`,
      });
    }

    if (config.printContentMode === 'blank') {
      setConfig((prev) => ({ ...prev, printContentMode: 'full' }));
    }
  };

  const handleQuickPasteApply = (params: {
    rawText: string;
    mode: 'replace' | 'append';
    targetDay: DayIndex;
  }) => {
    const lines = params.rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) return;

    const newRows: OpnameRow[] = lines.map((line) => {
      const parts = line.includes('\t') ? line.split('\t') : line.split(';');
      const row = createEmptyRow();
      row.msku = (parts[0] ?? '').trim();
      if (parts[1] !== undefined) {
        row.days[params.targetDay].data = parseNumericCell(parts[1]);
      }
      if (parts[2] !== undefined) {
        row.days[params.targetDay].fisik = parseNumericCell(parts[2]);
      }
      return row;
    });

    setRows((prev) => {
      let combined: OpnameRow[];
      if (params.mode === 'replace') {
        combined = newRows;
      } else {
        const existingFilled = prev.filter(
          (r) => r.msku.trim() !== '' || r.days.some((d) => d.data !== null || d.fisik !== null)
        );
        combined = [...existingFilled, ...newRows];
      }

      if (combined.length < config.minPrintRows) {
        return [
          ...combined,
          ...Array.from({ length: config.minPrintRows - combined.length }, () => createEmptyRow()),
        ];
      }
      return combined;
    });

    if (config.printContentMode === 'blank') {
      setConfig((p) => ({ ...p, printContentMode: 'full' }));
    }

    setShowQuickPaste(false);
    setNotice({
      type: 'success',
      text: `${newRows.length} data SKU/MSKU berhasil dimasukkan ke template dan tersimpan di browser.`,
    });
  };

  const handleClearRows = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    const freshRows = Array.from({ length: config.minPrintRows }, () => createEmptyRow());
    setRows(freshRows);
    try {
      localStorage.setItem(STORAGE_KEY_ROWS, JSON.stringify(freshRows));
    } catch {
      // ignore storage errors
    }
    setConfirmReset(false);
    setNotice({ type: 'success', text: 'Seluruh data tabel di local storage telah dibersihkan.' });
  };

  const populatedCount = rows.filter(
    (r) => r.msku.trim() !== '' || r.days.some((d) => d.data !== null || d.fisik !== null)
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Hidden file input for Excel upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFilePicked(file);
        }}
      />

      {/* Top bar: brand wordmark, nav links, one primary CTA */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('template')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            OpnameGudang
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('template')}
              aria-current={activeTab === 'template' ? 'page' : undefined}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${activeTab === 'template'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              Template Cetak
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('variance')}
              aria-current={activeTab === 'variance' ? 'page' : undefined}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${activeTab === 'variance'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              Selisih Ginee
            </button>
            <button
              type="button"
              onClick={handleTriggerFileUpload}
              className="py-1 border-b-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Impor Excel
            </button>
            <button
              type="button"
              onClick={() => downloadSampleGineeExcel(config.title)}
              className="py-1 border-b-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Contoh Excel
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Dokumen</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile View Switcher (visible below md) */}
      <div className="no-print md:hidden bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Pilih tampilan"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            onClick={() => setActiveTab('template')}
            aria-pressed={activeTab === 'template'}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${activeTab === 'template' ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300' : 'text-slate-600'
              }`}
          >
            Template Cetak
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('variance')}
            aria-pressed={activeTab === 'variance'}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${activeTab === 'variance' ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300' : 'text-slate-600'
              }`}
          >
            Selisih Ginee
          </button>
        </div>
        <button
          type="button"
          onClick={handleTriggerFileUpload}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Impor</span>
        </button>
      </div>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 print:p-0 print:max-w-none">
        <h1 className="sr-only">OpnameGudang: Stock Opname dan Rekonsiliasi Selisih Ginee</h1>

        {/* Loading state while the workbook is parsed */}
        {isParsingFile && (
          <div
            role="status"
            aria-live="polite"
            className="no-print mb-5 px-4 py-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 flex items-center gap-2"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            <span>Membaca file Excel, mohon tunggu...</span>
          </div>
        )}

        {/* Dismissible inline notice */}
        {notice && (
          <div
            className={`no-print mb-5 px-4 py-3 rounded-lg border text-xs font-medium flex items-center justify-between gap-3 ${notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
              }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-semibold underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {activeTab === 'template' ? (
          <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 items-start print:block">
            {/* Left Configuration Panel */}
            <aside className="no-print bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pengaturan Template</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  3 Hari Opname · {populatedCount} SKU terisi
                </p>
              </div>

              {/* Section 1: Header & 3-Day Dates */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="sheet-title"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Judul Lokasi / Rak (Kolom Kiri)
                    </label>
                    {config.title && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfig((p) => ({ ...p, title: '' }));
                          titleInputRef.current?.focus();
                        }}
                        className="text-[11px] font-medium text-slate-500 hover:text-red-600 transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      ref={titleInputRef}
                      id="sheet-title"
                      type="text"
                      value={config.title}
                      onChange={(e) => setConfig((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Contoh: MSKU LANTAI 2"
                      className="w-full pl-3 pr-8 py-2 text-sm font-semibold uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                    {config.title && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfig((p) => ({ ...p, title: '' }));
                          titleInputRef.current?.focus();
                        }}
                        title="Hapus judul lokasi"
                        aria-label="Hapus judul lokasi"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-red-600 rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1 select-none">
                    Tanggal Mulai (Otomatis 3 Hari)
                  </span>
                  <DatePickerField
                    value={config.startDate}
                    onChange={handleStartDateChange}
                    onClear={handleClearAllDates}
                    placeholder="Klik untuk pilih tanggal..."
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1">
                    Format Label Tanggal
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        { id: 'day_only', label: 'Angka' },
                        { id: 'day_month', label: 'Tgl + Bln' },
                        { id: 'custom', label: 'Kustom' },
                      ] as Array<{ id: DateFormatMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleDateFormatModeChange(m.id)}
                        className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${config.dateFormatMode === m.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                          }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3 Day Labels Preview / Custom Edit + Quick Clear */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Label 3 Hari di Tabel
                    </span>
                    {config.days.some((d) => d.label.trim() !== '') && (
                      <button
                        type="button"
                        onClick={handleClearAllDates}
                        className="text-[11px] font-medium text-slate-500 hover:text-red-600 transition-colors"
                      >
                        Clear semua tgl
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([0, 1, 2] as DayIndex[]).map((idx) => (
                      <div key={idx}>
                        <span className="block text-[11px] font-medium text-slate-500 mb-1">
                          Hari {idx + 1}
                        </span>
                        <div className="relative">
                          <input
                            type="text"
                            value={config.days[idx].label}
                            aria-label={`Label tanggal Hari ${idx + 1}`}
                            onChange={(e) => handleCustomDayLabelChange(idx, e.target.value)}
                            placeholder="-"
                            className="w-full pl-2 pr-6 py-1.5 text-xs font-semibold text-center bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums"
                          />
                          {config.days[idx].label && (
                            <button
                              type="button"
                              onClick={() => handleCustomDayLabelChange(idx, '')}
                              title={`Hapus Hari ${idx + 1}`}
                              aria-label={`Hapus Hari ${idx + 1}`}
                              className="absolute right-1 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-red-600 rounded"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section 2: Print & PDF Settings */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div>
                  <label
                    htmlFor="print-mode"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Isi Saat Cetak &amp; PDF Template
                  </label>
                  <select
                    id="print-mode"
                    value={config.printContentMode}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        printContentMode: e.target.value as PrintContentMode,
                      }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="full">Lengkap (MSKU, DATA &amp; FISIK terisi)</option>
                    <option value="data_only">MSKU + DATA Ginee (FISIK kosong untuk tulis tangan)</option>
                    <option value="blank">Form Kosong Murni (seperti template asli)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="min-rows"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Jumlah Baris Minimum
                  </label>
                  <select
                    id="min-rows"
                    value={config.minPrintRows}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, minPrintRows: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value={22}>22 Baris (1 Halaman A4 Standar)</option>
                    <option value={25}>25 Baris</option>
                    <option value={30}>30 Baris</option>
                    <option value={45}>45 Baris (Multi-halaman)</option>
                  </select>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showMetaHeaderOnPrint}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, showMetaHeaderOnPrint: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span>Tampilkan judul periode &amp; PIC di atas</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showSignatureFooterOnPrint}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, showSignatureFooterOnPrint: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span>Tampilkan kolom tanda tangan</span>
                  </label>
                </div>

                {config.showMetaHeaderOnPrint && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={config.picName}
                      aria-label="Nama Penanggung Jawab (PIC)"
                      onChange={(e) => setConfig((p) => ({ ...p, picName: e.target.value }))}
                      placeholder="Nama Penanggung Jawab (PIC)"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <input
                      type="text"
                      value={config.warehouseNote}
                      aria-label="Catatan singkat gudang (opsional)"
                      onChange={(e) => setConfig((p) => ({ ...p, warehouseNote: e.target.value }))}
                      placeholder="Catatan singkat (opsional)"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                )}
              </div>

              {/* Section 3: Quick Actions */}
              <div className="space-y-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowQuickPaste(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Tempel Cepat SKU / MSKU</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerFileUpload}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Impor Excel Stok Ginee</span>
                </button>

                <button
                  type="button"
                  onClick={() => exportTemplatePdf(config, rows)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Ekspor Template ke PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => exportVariancePdf(config, rows, activeDay)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Ekspor Laporan Selisih PDF</span>
                </button>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => exportOpnameToExcel(config, rows, activeDay)}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Simpan Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearRows}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${confirmReset
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                  >
                    {confirmReset ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Konfirmasi</span>
                      </>
                    ) : (
                      <>
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Kosongkan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </aside>

            {/* Right Main Sheet Canvas */}
            <section className="space-y-4 print:space-y-0">
              {/* Compact Sheet Toolbar */}
              <div className="no-print bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">Pratinjau Dokumen Siap Cetak (A4)</span>
                  <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
                  <span>Tersimpan otomatis di browser</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQuickPaste(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Tempel MSKU</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const def = getDefaultConfig();
                      setConfig((p) => ({
                        ...p,
                        title: def.title,
                        printContentMode: 'blank',
                        showMetaHeaderOnPrint: false,
                        showSignatureFooterOnPrint: false,
                      }));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Mode Form Kosong</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportTemplatePdf(config, rows)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                </div>
              </div>

              {/* Exact Printable Sheet */}
              <PrintableSheet
                config={config}
                rows={rows}
                isInteractive={true}
                onUpdateRow={handleUpdateRow}
                onDeleteRow={handleDeleteRow}
                onAddRows={handleAddRows}
                onPasteBlock={handlePasteBlock}
              />
            </section>
          </div>
        ) : (
          <VarianceReportView
            config={config}
            rows={rows}
            activeDay={activeDay}
            onChangeActiveDay={setActiveDay}
            onUpdateRow={handleUpdateRow}
            onTriggerImport={handleTriggerFileUpload}
            onDownloadSample={() => downloadSampleGineeExcel(config.title)}
            onExportVariancePdf={() => exportVariancePdf(config, rows, activeDay)}
            onExportExcel={() => exportOpnameToExcel(config, rows, activeDay)}
          />
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] text-slate-500">
          <span>Data disimpan di localStorage browser ini, tidak dikirim ke server.</span>
          <span className="tabular-nums">Format A4, 3 hari opname</span>
        </div>
      </footer>

      {/* Quick Paste SKU/MSKU Modal */}
      {showQuickPaste && (
        <QuickPasteModal
          days={config.days}
          defaultDay={activeDay}
          onClose={() => setShowQuickPaste(false)}
          onApply={handleQuickPasteApply}
        />
      )}

      {/* Excel Import Mapping Modal */}
      {pendingWorkbook && (
        <ExcelImportModal
          workbook={pendingWorkbook}
          days={config.days}
          defaultDay={activeDay}
          onClose={() => setPendingWorkbook(null)}
          onConfirm={handleConfirmImport}
        />
      )}
    </div>
  );
}
