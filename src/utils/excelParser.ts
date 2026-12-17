import * as XLSX from 'xlsx';
import type {
  DayConfig,
  DayIndex,
  OpnameConfig,
  OpnameRow,
  ParsedSheetData,
  ParsedWorkbook,
  RowVarianceSummary,
} from '../types/opname';

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function generateThreeDays(startDateStr: string, mode: 'day_only' | 'day_month'): [DayConfig, DayConfig, DayConfig] {
  if (!startDateStr) {
    return [
      { label: '', fullDate: '' },
      { label: '', fullDate: '' },
      { label: '', fullDate: '' },
    ];
  }
  const base = new Date(`${startDateStr}T00:00:00`);
  if (Number.isNaN(base.getTime())) {
    return [
      { label: '', fullDate: '' },
      { label: '', fullDate: '' },
      { label: '', fullDate: '' },
    ];
  }

  const result: DayConfig[] = [];
  for (let i = 0; i < 3; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = d.getDate();
    const ddPad = String(dd).padStart(2, '0');
    const label = mode === 'day_month' ? `${dd} ${MONTH_SHORT_ID[d.getMonth()]}` : `${dd}`;
    result.push({
      label,
      fullDate: `${yyyy}-${mm}-${ddPad}`,
    });
  }
  return result as [DayConfig, DayConfig, DayConfig];
}

export function formatIndonesianDate(isoDate: string): string {
  if (!isoDate) return '-';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${d.getDate()} ${MONTH_SHORT_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function createEmptyRow(id?: string): OpnameRow {
  return {
    id: id ?? crypto.randomUUID(),
    msku: '',
    productName: '',
    days: [
      { data: null, fisik: null },
      { data: null, fisik: null },
      { data: null, fisik: null },
    ],
    note: '',
  };
}

export function parseNumericCell(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  const str = String(val).trim();
  if (!str || str === '-' || str === '—') return null;

  // Handle plain integers or decimals, stripping thousand separators carefully
  const cleaned = str.replace(/\s+/g, '').replace(/[^\d.,-]/g, '');
  if (!cleaned || cleaned === '-') return null;

  // If format looks like "1.250" (dot followed by 3 digits and no decimal) treat dot as thousand separator
  let normalized = cleaned;
  if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '');
  } else if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',') && !cleaned.includes('.')) {
    normalized = cleaned.replace(',', '.');
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function calculateRowVariance(row: OpnameRow, dayIndex: DayIndex): RowVarianceSummary {
  const day = row.days[dayIndex];
  const data = day.data;
  const fisik = day.fisik;

  if (data === null && fisik === null) {
    return { data: null, fisik: null, selisih: null, status: 'empty' };
  }
  if (data !== null && fisik === null) {
    return { data, fisik: null, selisih: null, status: 'pending' };
  }
  if (data === null && fisik !== null) {
    return { data: null, fisik, selisih: fisik, status: 'over' };
  }

  const selisih = (fisik as number) - (data as number);
  if (selisih === 0) {
    return { data, fisik, selisih: 0, status: 'match' };
  }
  return {
    data,
    fisik,
    selisih,
    status: selisih < 0 ? 'short' : 'over',
  };
}

function normalizeHeaderText(cell: unknown): string {
  return String(cell ?? '')
    .trim()
    .toLowerCase()
    .replace(/[*_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectThreeDayTemplate(rawRows: unknown[][]): ParsedSheetData['threeDayCols'] | undefined {
  if (rawRows.length < 2) return undefined;

  for (let r = 0; r < Math.min(4, rawRows.length - 1); r++) {
    const rowTop = rawRows[r] ?? [];
    const rowSub = rawRows[r + 1] ?? [];

    const dataPositions: number[] = [];
    for (let c = 1; c < rowSub.length - 1; c++) {
      const subA = normalizeHeaderText(rowSub[c]);
      const subB = normalizeHeaderText(rowSub[c + 1]);
      if (subA === 'data' && subB === 'fisik') {
        dataPositions.push(c);
      }
    }

    if (dataPositions.length >= 2) {
      const days = dataPositions.slice(0, 3).map((colIdx, idx) => ({
        label: String(rowTop[colIdx] ?? `Hari ${idx + 1}`).trim() || `Hari ${idx + 1}`,
        dataCol: colIdx,
        fisikCol: colIdx + 1,
      }));
      return {
        mskuCol: 0,
        days,
      };
    }
  }
  return undefined;
}

function detectHeaderAndMapping(rawRows: unknown[][]): {
  headerRowIndex: number;
  headers: string[];
  suggestedMapping: ParsedSheetData['suggestedMapping'];
} {
  let bestRowIdx = 0;
  let bestScore = -1;

  const mskuKeywords = [
    'msku',
    'master sku',
    'kode msku',
    'parent sku',
    'sku',
    'kode barang',
    'kode sku',
    'kode produk',
    'item code',
    'product sku',
  ];
  const nameKeywords = ['nama produk', 'product name', 'nama barang', 'produk', 'barang', 'item name', 'deskripsi'];
  const dataKeywords = [
    'stok tersedia',
    'available stock',
    'current stock',
    'total stock',
    'stok ginee',
    'ginee',
    'stok sistem',
    'stok',
    'stock',
    'qty',
    'jumlah',
    'data',
    'on hand',
  ];
  const fisikKeywords = ['fisik', 'stok fisik', 'hasil hitungan', 'physical', 'actual', 'real', 'hitungan'];

  for (let r = 0; r < Math.min(10, rawRows.length); r++) {
    const row = rawRows[r] ?? [];
    let score = 0;
    let nonEmpty = 0;
    for (const cell of row) {
      const txt = normalizeHeaderText(cell);
      if (!txt) continue;
      nonEmpty++;
      if (txt === 'msku' || txt === 'master sku') score += 8;
      else if (mskuKeywords.some((k) => txt.includes(k))) score += 4;
      if (nameKeywords.some((k) => txt.includes(k))) score += 2;
      if (dataKeywords.some((k) => txt.includes(k))) score += 3;
      if (fisikKeywords.some((k) => txt.includes(k))) score += 3;
    }
    if (nonEmpty >= 2 && score > bestScore) {
      bestScore = score;
      bestRowIdx = r;
    }
  }

  const headerRow = rawRows[bestRowIdx] ?? [];
  const maxCols = Math.max(
    headerRow.length,
    ...rawRows.slice(bestRowIdx, bestRowIdx + 5).map((r) => (r ? r.length : 0))
  );

  const headers: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const label = String(headerRow[c] ?? '').trim();
    headers.push(label || `Kolom ${XLSX.utils.encode_col(c)}`);
  }

  const pickBestCol = (
    keywords: string[],
    excludeCols: number[] = [],
    priorityBoost?: (h: string) => number
  ): number | null => {
    let winner: { col: number; weight: number } | null = null;
    for (let c = 0; c < headers.length; c++) {
      if (excludeCols.includes(c)) continue;
      const h = normalizeHeaderText(headers[c]);
      const boost = priorityBoost ? priorityBoost(h) : 0;
      for (let kIdx = 0; kIdx < keywords.length; kIdx++) {
        const kw = keywords[kIdx];
        if (h === kw) {
          const w = 1000 - kIdx * 10 + boost;
          if (!winner || w > winner.weight) winner = { col: c, weight: w };
        } else if (h.includes(kw)) {
          const w = 500 - kIdx * 10 + boost;
          if (!winner || w > winner.weight) winner = { col: c, weight: w };
        }
      }
    }
    return winner ? winner.col : null;
  };

  let mskuCol = pickBestCol(mskuKeywords, [], (h) => {
    if (h === 'msku') return 2000;
    if (h.includes('msku') || h === 'master sku' || h.includes('master sku')) return 1500;
    return 0;
  });
  if (mskuCol === null && headers.length > 0) {
    mskuCol = 0;
  }

  const productNameCol = pickBestCol(nameKeywords, mskuCol !== null ? [mskuCol] : []);
  const dataCol = pickBestCol(dataKeywords, mskuCol !== null ? [mskuCol] : []);
  const fisikCol = pickBestCol(
    fisikKeywords,
    [mskuCol, dataCol].filter((v): v is number => v !== null)
  );

  return {
    headerRowIndex: bestRowIdx,
    headers,
    suggestedMapping: {
      mskuCol,
      productNameCol,
      dataCol,
      fisikCol,
    },
  };
}

export async function parseExcelFile(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  const sheets: ParsedSheetData[] = workbook.SheetNames.map((sheetName) => {
    const worksheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });

    const threeDayCols = detectThreeDayTemplate(rawRows);
    const { headerRowIndex, headers, suggestedMapping } = detectHeaderAndMapping(rawRows);

    return {
      sheetName,
      rawRows,
      headerRowIndex,
      headers,
      suggestedMapping,
      isThreeDayTemplate: Boolean(threeDayCols),
      threeDayCols,
    };
  });

  return {
    fileName: file.name,
    sheets,
  };
}

export function applyImportedSheet(params: {
  existingRows: OpnameRow[];
  sheet: ParsedSheetData;
  targetDay: DayIndex;
  importMode: 'replace' | 'merge';
  importTarget: 'data_only' | 'fisik_only' | 'both' | 'three_day_template';
  mapping: {
    mskuCol: number;
    productNameCol: number | null;
    dataCol: number | null;
    fisikCol: number | null;
  };
}): { rows: OpnameRow[]; importedCount: number; matchedCount: number; addedCount: number } {
  const { existingRows, sheet, targetDay, importMode, importTarget, mapping } = params;

  if (importTarget === 'three_day_template' && sheet.threeDayCols) {
    const startRow = 2;
    const parsedRows: OpnameRow[] = [];
    for (let r = startRow; r < sheet.rawRows.length; r++) {
      const raw = sheet.rawRows[r] ?? [];
      const msku = String(raw[sheet.threeDayCols.mskuCol] ?? '').trim();
      const d0 = sheet.threeDayCols.days[0];
      const d1 = sheet.threeDayCols.days[1];
      const d2 = sheet.threeDayCols.days[2];
      const rowObj: OpnameRow = {
        id: crypto.randomUUID(),
        msku,
        productName: '',
        days: [
          {
            data: d0 ? parseNumericCell(raw[d0.dataCol]) : null,
            fisik: d0 ? parseNumericCell(raw[d0.fisikCol]) : null,
          },
          {
            data: d1 ? parseNumericCell(raw[d1.dataCol]) : null,
            fisik: d1 ? parseNumericCell(raw[d1.fisikCol]) : null,
          },
          {
            data: d2 ? parseNumericCell(raw[d2.dataCol]) : null,
            fisik: d2 ? parseNumericCell(raw[d2.fisikCol]) : null,
          },
        ],
        note: '',
      };

      const hasAnyVal =
        msku !== '' ||
        rowObj.days.some((d) => d.data !== null || d.fisik !== null);
      if (hasAnyVal) {
        parsedRows.push(rowObj);
      }
    }

    return {
      rows: parsedRows,
      importedCount: parsedRows.length,
      matchedCount: 0,
      addedCount: parsedRows.length,
    };
  }

  const startRow = sheet.headerRowIndex + 1;
  const incomingEntries: Array<{
    msku: string;
    productName: string;
    dataVal: number | null;
    fisikVal: number | null;
  }> = [];

  for (let r = startRow; r < sheet.rawRows.length; r++) {
    const raw = sheet.rawRows[r] ?? [];
    const msku = String(raw[mapping.mskuCol] ?? '').trim();
    const productName =
      mapping.productNameCol !== null ? String(raw[mapping.productNameCol] ?? '').trim() : '';

    if (!msku && !productName) continue;
    // Skip summary/total rows commonly appended at bottom of Excel exports
    if (/^(total|grand total|jumlah)$/i.test(msku)) continue;

    const dataVal = mapping.dataCol !== null ? parseNumericCell(raw[mapping.dataCol]) : null;
    const fisikVal = mapping.fisikCol !== null ? parseNumericCell(raw[mapping.fisikCol]) : null;

    incomingEntries.push({
      msku: msku || productName,
      productName: msku ? productName : '',
      dataVal,
      fisikVal,
    });
  }

  if (importMode === 'replace') {
    const nextRows: OpnameRow[] = incomingEntries.map((entry) => {
      const row = createEmptyRow();
      row.msku = entry.msku;
      row.productName = entry.productName;
      if (importTarget === 'data_only' || importTarget === 'both') {
        row.days[targetDay].data = entry.dataVal;
      }
      if (importTarget === 'fisik_only' || importTarget === 'both') {
        row.days[targetDay].fisik = entry.fisikVal;
      }
      return row;
    });

    return {
      rows: nextRows,
      importedCount: nextRows.length,
      matchedCount: 0,
      addedCount: nextRows.length,
    };
  }

  // Merge mode: match by normalized MSKU
  const workingRows = existingRows
    .filter((r) => r.msku.trim() !== '' || r.days.some((d) => d.data !== null || d.fisik !== null))
    .map((r) => ({
      ...r,
      days: [
        { ...r.days[0] },
        { ...r.days[1] },
        { ...r.days[2] },
      ] as [OpnameRow['days'][0], OpnameRow['days'][1], OpnameRow['days'][2]],
    }));

  const indexByMsku = new Map<string, number>();
  workingRows.forEach((row, idx) => {
    const key = row.msku.trim().toLowerCase();
    if (key && !indexByMsku.has(key)) {
      indexByMsku.set(key, idx);
    }
  });

  let matchedCount = 0;
  let addedCount = 0;

  for (const entry of incomingEntries) {
    const key = entry.msku.trim().toLowerCase();
    const existingIdx = indexByMsku.get(key);
    if (existingIdx !== undefined) {
      matchedCount++;
      const target = workingRows[existingIdx];
      if (entry.productName && !target.productName) {
        target.productName = entry.productName;
      }
      if ((importTarget === 'data_only' || importTarget === 'both') && entry.dataVal !== null) {
        target.days[targetDay].data = entry.dataVal;
      }
      if ((importTarget === 'fisik_only' || importTarget === 'both') && entry.fisikVal !== null) {
        target.days[targetDay].fisik = entry.fisikVal;
      }
    } else {
      addedCount++;
      const row = createEmptyRow();
      row.msku = entry.msku;
      row.productName = entry.productName;
      if (importTarget === 'data_only' || importTarget === 'both') {
        row.days[targetDay].data = entry.dataVal;
      }
      if (importTarget === 'fisik_only' || importTarget === 'both') {
        row.days[targetDay].fisik = entry.fisikVal;
      }
      indexByMsku.set(key, workingRows.length);
      workingRows.push(row);
    }
  }

  return {
    rows: workingRows,
    importedCount: incomingEntries.length,
    matchedCount,
    addedCount,
  };
}

export function downloadSampleGineeExcel(locationTitle: string): void {
  const sampleData = [
    {
      MSKU: 'MSKU-L2-001',
      'SKU Toko': 'SHP-KP-HT-L',
      'Nama Produk': 'Kaos Polos Cotton Combed 30s Hitam L',
      'Lokasi Rak': locationTitle || 'MSKU LANTAI 2',
      'Stok Tersedia (Ginee)': 48,
      'Stok Fisik (Opsional)': 48,
    },
    {
      MSKU: 'MSKU-L2-002',
      'SKU Toko': 'SHP-KP-PT-XL',
      'Nama Produk': 'Kaos Polos Cotton Combed 30s Putih XL',
      'Lokasi Rak': locationTitle || 'MSKU LANTAI 2',
      'Stok Tersedia (Ginee)': 35,
      'Stok Fisik (Opsional)': 33,
    },
    {
      MSKU: 'MSKU-L2-003',
      'SKU Toko': 'TOK-HD-AB-M',
      'Nama Produk': 'Hoodie Fleece Abu Muda M',
      'Lokasi Rak': locationTitle || 'MSKU LANTAI 2',
      'Stok Tersedia (Ginee)': 20,
      'Stok Fisik (Opsional)': 22,
    },
    {
      MSKU: 'MSKU-L2-004',
      'SKU Toko': 'TOK-CH-KH-32',
      'Nama Produk': 'Celana Chino Slim Fit Khaki 32',
      'Lokasi Rak': locationTitle || 'MSKU LANTAI 2',
      'Stok Tersedia (Ginee)': 15,
      'Stok Fisik (Opsional)': 15,
    },
    {
      MSKU: 'MSKU-L2-005',
      'SKU Toko': 'LAZ-JK-NV-L',
      'Nama Produk': 'Jaket Coach Windbreaker Navy L',
      'Lokasi Rak': locationTitle || 'MSKU LANTAI 2',
      'Stok Tersedia (Ginee)': 12,
      'Stok Fisik (Opsional)': 10,
    },
    {
      MSKU: 'MSKU-L2-006',
      'SKU Toko': 'SHP-TP-OLV',
      'Nama Produk': 'Topi Baseball Canvas Olive',
      'Lokasi Rak': locationTitle || 'MSKU LANTAI 2',
      'Stok Tersedia (Ginee)': 64,
      'Stok Fisik (Opsional)': 64,
    },
    {
      MSKU: 'MSKU-L2-007',
      'SKU Toko': 'TIK-KM-FL-XL',
      'Nama Produk': 'Kemeja Flanel Kotak Merah XL',
      'Lokasi Rak': locationTitle || 'MSKU LANTAI 2',
      'Stok Tersedia (Ginee)': 18,
      'Stok Fisik (Opsional)': 17,
    },
    {
      MSKU: 'MSKU-L2-008',
      'SKU Toko': 'SHP-TB-CRM',
      'Nama Produk': 'Totebag Kanvas Tebal Cream',
      'Lokasi Rak': locationTitle || 'MSKU LANTAI 2',
      'Stok Tersedia (Ginee)': 90,
      'Stok Fisik (Opsional)': 91,
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleData);
  ws['!cols'] = [{ wch: 16 }, { wch: 16 }, { wch: 38 }, { wch: 18 }, { wch: 22 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Ekspor Stok Ginee');
  XLSX.writeFile(wb, 'Contoh_Stok_Ginee.xlsx');
}

export function exportOpnameToExcel(
  config: OpnameConfig,
  rows: OpnameRow[],
  activeDay: DayIndex
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Exact 3-day stock opname template format
  const sheetRows: (string | number)[][] = [
    [
      config.title || 'MSKU LANTAI 2',
      config.days[0].label,
      '',
      config.days[1].label,
      '',
      config.days[2].label,
      '',
    ],
    ['', 'DATA', 'FISIK', 'DATA', 'FISIK', 'DATA', 'FISIK'],
  ];

  const populatedRows = rows.filter(
    (r) => r.msku.trim() !== '' || r.days.some((d) => d.data !== null || d.fisik !== null)
  );
  const totalOutRows = Math.max(populatedRows.length, config.minPrintRows);

  for (let i = 0; i < totalOutRows; i++) {
    const r = populatedRows[i];
    if (r) {
      sheetRows.push([
        r.msku,
        r.days[0].data ?? '',
        r.days[0].fisik ?? '',
        r.days[1].data ?? '',
        r.days[1].fisik ?? '',
        r.days[2].data ?? '',
        r.days[2].fisik ?? '',
      ]);
    } else {
      sheetRows.push(['', '', '', '', '', '', '']);
    }
  }

  const wsTemplate = XLSX.utils.aoa_to_sheet(sheetRows);
  wsTemplate['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } },
    { s: { r: 0, c: 1 }, e: { r: 0, c: 2 } },
    { s: { r: 0, c: 3 }, e: { r: 0, c: 4 } },
    { s: { r: 0, c: 5 }, e: { r: 0, c: 6 } },
  ];
  wsTemplate['!cols'] = [
    { wch: 32 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTemplate, 'Template 3 Hari');

  // Sheet 2: Variance report for active day
  const dayLabel = config.days[activeDay].label;
  const varianceRows = populatedRows.map((r, idx) => {
    const v = calculateRowVariance(r, activeDay);
    const statusText =
      v.status === 'match'
        ? 'Cocok'
        : v.status === 'short'
        ? 'Kurang'
        : v.status === 'over'
        ? 'Lebih'
        : v.status === 'pending'
        ? 'Belum Dihitung'
        : 'Kosong';
    return {
      No: idx + 1,
      'MSKU / Kode Barang': r.msku,
      'Nama Produk': r.productName || '-',
      [`Stok Ginee (${dayLabel})`]: v.data ?? '',
      [`Stok Fisik (${dayLabel})`]: v.fisik ?? '',
      Selisih: v.selisih ?? '',
      Status: statusText,
      Catatan: r.note || '',
    };
  });

  const wsVariance = XLSX.utils.json_to_sheet(varianceRows);
  wsVariance['!cols'] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 34 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 16 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsVariance, `Selisih Tgl ${dayLabel}`);

  const safeTitle = (config.title || 'Stock_Opname').replace(/[^\w\-]+/g, '_');
  XLSX.writeFile(wb, `${safeTitle}_${config.days[0].label}-${config.days[2].label}.xlsx`);
}
