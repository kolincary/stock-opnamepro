export type DayIndex = 0 | 1 | 2;

export interface DayConfig {
  label: string;
  fullDate: string;
}

export interface DayStockValues {
  data: number | null;
  fisik: number | null;
}

export interface OpnameRow {
  id: string;
  msku: string;
  productName: string;
  days: [DayStockValues, DayStockValues, DayStockValues];
  note: string;
}

export type DateFormatMode = 'day_only' | 'day_month' | 'custom';
export type PrintContentMode = 'blank' | 'data_only' | 'full';

export interface OpnameConfig {
  title: string;
  startDate: string;
  dateFormatMode: DateFormatMode;
  days: [DayConfig, DayConfig, DayConfig];
  minPrintRows: number;
  printContentMode: PrintContentMode;
  showMetaHeaderOnPrint: boolean;
  showSignatureFooterOnPrint: boolean;
  picName: string;
  warehouseNote: string;
}

export type VarianceStatus = 'match' | 'short' | 'over' | 'pending' | 'empty';

export interface RowVarianceSummary {
  data: number | null;
  fisik: number | null;
  selisih: number | null;
  status: VarianceStatus;
}

export interface ParsedSheetData {
  sheetName: string;
  rawRows: unknown[][];
  headerRowIndex: number;
  headers: string[];
  suggestedMapping: {
    mskuCol: number | null;
    productNameCol: number | null;
    dataCol: number | null;
    fisikCol: number | null;
  };
  isThreeDayTemplate: boolean;
  threeDayCols?: {
    mskuCol: number;
    days: Array<{ label: string; dataCol: number; fisikCol: number }>;
  };
}

export interface ParsedWorkbook {
  fileName: string;
  sheets: ParsedSheetData[];
}
