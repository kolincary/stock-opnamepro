# OpnameGudang

Aplikasi React untuk membuat template stock opname 3 hari, mengimpor data stok dari Excel Ginee, menghitung selisih fisik otomatis, mencetak dokumen A4, dan mengekspor laporan ke PDF.

## Stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS 4
- SheetJS (`xlsx`) untuk baca/tulis Excel
- jsPDF + jspdf-autotable untuk ekspor PDF
- lucide-react untuk ikon

Semua proses berjalan di browser. Tidak ada backend, tidak ada panggilan API eksternal, dan data disimpan di `localStorage`.

## Menjalankan

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

Script lain:

```bash
npm run lint     # tsc --noEmit
npm run build    # bundle produksi ke dist/
npm run preview  # pratinjau hasil build
npm run clean    # hapus dist/
```

## Struktur

```
src/
  main.tsx                      entry React
  App.tsx                       state utama, tab, tabel opname
  index.css                     Tailwind + aturan cetak A4
  types/opname.ts               tipe data opname
  components/
    DatePickerField.tsx         pemilih tanggal
    ExcelImportModal.tsx        pemetaan kolom hasil impor Excel
    PrintableSheet.tsx          lembar cetak A4
    QuickPasteModal.tsx         tempel data dari spreadsheet
    VarianceReportView.tsx      laporan selisih Ginee vs fisik
  utils/
    excelParser.ts              parsing/ekspor Excel
    pdfExporter.ts              ekspor PDF
```

## Catatan

- Nama folder proyek mengandung `&`, sehingga shim `node_modules/.bin` di cmd gagal dipanggil. Script npm karena itu memanggil CLI lewat `node node_modules/<paket>/bin/...` secara langsung.
- Data tabel dan konfigurasi tersimpan di `localStorage` dengan kunci `opnamegudang_rows_v1` dan `opnamegudang_config_v1`.
