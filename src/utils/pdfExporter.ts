import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { DayIndex, OpnameConfig, OpnameRow } from '../types/opname';
import { calculateRowVariance, formatIndonesianDate } from './excelParser';

export function exportTemplatePdf(config: OpnameConfig, rows: OpnameRow[]): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 10;
  let startY = 10;

  if (config.showMetaHeaderOnPrint) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('FORMULIR STOCK OPNAME BARANG', marginX, startY + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const periodText = `Periode: ${formatIndonesianDate(config.days[0].fullDate)} s/d ${formatIndonesianDate(
      config.days[2].fullDate
    )}`;
    doc.text(periodText, pageWidth - marginX, startY + 4, { align: 'right' });

    if (config.picName || config.warehouseNote) {
      const subParts: string[] = [];
      if (config.picName) subParts.push(`Penanggung Jawab: ${config.picName}`);
      if (config.warehouseNote) subParts.push(`Catatan: ${config.warehouseNote}`);
      doc.text(subParts.join('   |   '), marginX, startY + 9);
      startY += 13;
    } else {
      startY += 8;
    }
  }

  const populatedRows = rows.filter(
    (r) => r.msku.trim() !== '' || r.days.some((d) => d.data !== null || d.fisik !== null)
  );
  const totalRows = Math.max(config.minPrintRows, populatedRows.length);

  const body: (string | number)[][] = [];
  for (let i = 0; i < totalRows; i++) {
    const r = populatedRows[i];
    if (!r || config.printContentMode === 'blank') {
      body.push(['', '', '', '', '', '', '']);
    } else if (config.printContentMode === 'data_only') {
      body.push([
        r.msku,
        r.days[0].data !== null ? String(r.days[0].data) : '',
        '',
        r.days[1].data !== null ? String(r.days[1].data) : '',
        '',
        r.days[2].data !== null ? String(r.days[2].data) : '',
        '',
      ]);
    } else {
      body.push([
        r.msku,
        r.days[0].data !== null ? String(r.days[0].data) : '',
        r.days[0].fisik !== null ? String(r.days[0].fisik) : '',
        r.days[1].data !== null ? String(r.days[1].data) : '',
        r.days[1].fisik !== null ? String(r.days[1].fisik) : '',
        r.days[2].data !== null ? String(r.days[2].data) : '',
        r.days[2].fisik !== null ? String(r.days[2].fisik) : '',
      ]);
    }
  }

  const usableWidth = pageWidth - marginX * 2; // 190mm
  const mskuWidth = 76; // 40%
  const subColWidth = (usableWidth - mskuWidth) / 6; // 19mm each

  autoTable(doc, {
    startY,
    margin: { left: marginX, right: marginX, top: 8, bottom: 10 },
    theme: 'grid',
    head: [
      [
        {
          content: (config.title ?? '').toUpperCase(),
          rowSpan: 2,
          styles: {
            halign: 'center',
            valign: 'middle',
            fontSize: 12,
            fontStyle: 'bold',
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
          },
        },
        {
          content: config.days[0].label,
          colSpan: 2,
          styles: { halign: 'center', valign: 'middle', fontSize: 11, fontStyle: 'bold' },
        },
        {
          content: config.days[1].label,
          colSpan: 2,
          styles: { halign: 'center', valign: 'middle', fontSize: 11, fontStyle: 'bold' },
        },
        {
          content: config.days[2].label,
          colSpan: 2,
          styles: { halign: 'center', valign: 'middle', fontSize: 11, fontStyle: 'bold' },
        },
      ],
      [
        { content: 'DATA', styles: { halign: 'center', valign: 'middle', fontSize: 9.5, fontStyle: 'bold' } },
        { content: 'FISIK', styles: { halign: 'center', valign: 'middle', fontSize: 9.5, fontStyle: 'bold' } },
        { content: 'DATA', styles: { halign: 'center', valign: 'middle', fontSize: 9.5, fontStyle: 'bold' } },
        { content: 'FISIK', styles: { halign: 'center', valign: 'middle', fontSize: 9.5, fontStyle: 'bold' } },
        { content: 'DATA', styles: { halign: 'center', valign: 'middle', fontSize: 9.5, fontStyle: 'bold' } },
        { content: 'FISIK', styles: { halign: 'center', valign: 'middle', fontSize: 9.5, fontStyle: 'bold' } },
      ],
    ],
    body,
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      textColor: [0, 0, 0],
      fillColor: [255, 255, 255],
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      cellPadding: { top: 1.9, right: 2, bottom: 1.9, left: 2.4 },
      minCellHeight: 8.5,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.3,
      minCellHeight: 8,
    },
    columnStyles: {
      0: { cellWidth: mskuWidth, halign: 'left', fontStyle: 'normal' },
      1: { cellWidth: subColWidth, halign: 'center' },
      2: { cellWidth: subColWidth, halign: 'center' },
      3: { cellWidth: subColWidth, halign: 'center' },
      4: { cellWidth: subColWidth, halign: 'center' },
      5: { cellWidth: subColWidth, halign: 'center' },
      6: { cellWidth: subColWidth, halign: 'center' },
    },
    didDrawCell: (data) => {
      // Draw heavier bottom border under row 2 header to match the Excel double-border visual
      if (data.section === 'head' && data.row.index === 1) {
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.55);
        doc.line(
          data.cell.x,
          data.cell.y + data.cell.height,
          data.cell.x + data.cell.width,
          data.cell.y + data.cell.height
        );
      }
    },
  });

  if (config.showSignatureFooterOnPrint) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 240;
    const pageHeight = doc.internal.pageSize.getHeight();
    let signY = finalY + 8;
    if (signY + 20 > pageHeight - 8) {
      doc.addPage();
      signY = 18;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    const colPositions = [marginX + 20, pageWidth / 2, pageWidth - marginX - 20];
    const labels = ['Disiapkan Oleh (Admin)', 'Dihitung Oleh (Tim Gudang)', 'Diperiksa Oleh (SPV)'];
    labels.forEach((label, idx) => {
      doc.text(label, colPositions[idx], signY, { align: 'center' });
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.25);
      doc.line(colPositions[idx] - 24, signY + 16, colPositions[idx] + 24, signY + 16);
    });
  }

  const safeTitle = (config.title || 'Template_Stock_Opname').replace(/[^\w\-]+/g, '_');
  doc.save(`${safeTitle}_${config.days[0].label}-${config.days[2].label}.pdf`);
}

export function exportVariancePdf(
  config: OpnameConfig,
  rows: OpnameRow[],
  activeDay: DayIndex
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 12;
  const dayInfo = config.days[activeDay];

  const validRows = rows.filter(
    (r) =>
      r.msku.trim() !== '' ||
      r.days[activeDay].data !== null ||
      r.days[activeDay].fisik !== null
  );

  let totalGinee = 0;
  let totalFisik = 0;
  let matchCount = 0;
  let shortCount = 0;
  let overCount = 0;
  let pendingCount = 0;

  validRows.forEach((r) => {
    const v = calculateRowVariance(r, activeDay);
    if (v.data !== null) totalGinee += v.data;
    if (v.fisik !== null) totalFisik += v.fisik;
    if (v.status === 'match') matchCount++;
    else if (v.status === 'short') shortCount++;
    else if (v.status === 'over') overCount++;
    else if (v.status === 'pending') pendingCount++;
  });

  const netVariance = totalFisik - totalGinee;

  // Report Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN SELISIH STOCK OPNAME (GINEE vs FISIK)', marginX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Lokasi: ${config.title || 'MSKU LANTAI 2'}   ·   Tanggal Opname: ${formatIndonesianDate(
      dayInfo.fullDate
    )} (Kolom ${dayInfo.label})`,
    marginX,
    22
  );

  if (config.picName || config.warehouseNote) {
    const metaParts: string[] = [];
    if (config.picName) metaParts.push(`Penanggung Jawab: ${config.picName}`);
    if (config.warehouseNote) metaParts.push(`Catatan: ${config.warehouseNote}`);
    doc.text(metaParts.join('   ·   '), marginX, 27);
  }

  // Summary strip
  const boxY = config.picName || config.warehouseNote ? 31 : 27;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(marginX, boxY, pageWidth - marginX * 2, 16, 'FD');

  const stats = [
    { label: 'Total SKU', value: String(validRows.length) },
    { label: 'Total Stok Ginee', value: String(totalGinee) },
    { label: 'Total Stok Fisik', value: String(totalFisik) },
    {
      label: 'Selisih Bersih',
      value: netVariance > 0 ? `+${netVariance}` : String(netVariance),
    },
    { label: 'Cocok / Kurang / Lebih', value: `${matchCount} / ${shortCount} / ${overCount}` },
  ];

  const colW = (pageWidth - marginX * 2) / stats.length;
  stats.forEach((st, idx) => {
    const cx = marginX + idx * colW + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(st.label, cx, boxY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(st.value, cx, boxY + 12);
  });

  const tableBody = validRows.map((r, idx) => {
    const v = calculateRowVariance(r, activeDay);
    const selisihText =
      v.selisih === null ? '-' : v.selisih > 0 ? `+${v.selisih}` : String(v.selisih);
    const statusText =
      v.status === 'match'
        ? 'Cocok'
        : v.status === 'short'
        ? 'Kurang'
        : v.status === 'over'
        ? 'Lebih'
        : v.status === 'pending'
        ? 'Belum Hitung'
        : '-';

    return [
      String(idx + 1),
      r.msku || '-',
      r.productName || '-',
      v.data !== null ? String(v.data) : '-',
      v.fisik !== null ? String(v.fisik) : '-',
      selisihText,
      statusText,
      r.note || '',
    ];
  });

  autoTable(doc, {
    startY: boxY + 21,
    margin: { left: marginX, right: marginX, bottom: 20 },
    theme: 'grid',
    head: [
      [
        'No',
        'MSKU / SKU',
        'Nama Barang',
        `Ginee (${dayInfo.label})`,
        `Fisik (${dayInfo.label})`,
        'Selisih',
        'Status',
        'Catatan',
      ],
    ],
    body: tableBody.length > 0 ? tableBody : [['-', 'Belum ada data barang', '-', '-', '-', '-', '-', '-']],
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      cellPadding: 2.4,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 32, halign: 'left', fontStyle: 'bold' },
      2: { cellWidth: 48, halign: 'left' },
      3: { cellWidth: 19, halign: 'right' },
      4: { cellWidth: 19, halign: 'right' },
      5: { cellWidth: 16, halign: 'right', fontStyle: 'bold' },
      6: { cellWidth: 21, halign: 'center' },
      7: { cellWidth: 22, halign: 'left' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && (data.column.index === 5 || data.column.index === 6)) {
        const rawRow = Array.isArray(data.row.raw) ? data.row.raw : [];
        const statusVal = String(rawRow[6] ?? '');
        if (statusVal === 'Kurang') {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
        } else if (statusVal === 'Lebih') {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fillColor = [255, 251, 235];
        } else if (statusVal === 'Cocok') {
          data.cell.styles.textColor = [21, 128, 61];
        }
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Dicetak ${new Date().toLocaleDateString('id-ID')} · Halaman ${data.pageNumber} dari ${pageCount}${
          pendingCount > 0 ? ` · ${pendingCount} SKU belum dihitung` : ''
        }`,
        marginX,
        doc.internal.pageSize.getHeight() - 8
      );
    },
  });

  // Signatures after table
  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 230;
  const pageHeight = doc.internal.pageSize.getHeight();
  let signY = finalY + 12;
  if (signY + 24 > pageHeight - 12) {
    doc.addPage();
    signY = 20;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const colPositions = [marginX + 24, pageWidth / 2, pageWidth - marginX - 24];
  const labels = ['Admin Stok (Ginee)', 'Petugas Hitung Fisik', 'Kepala Gudang / SPV'];
  labels.forEach((label, idx) => {
    doc.text(label, colPositions[idx], signY, { align: 'center' });
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    doc.line(colPositions[idx] - 24, signY + 16, colPositions[idx] + 24, signY + 16);
  });

  const safeTitle = (config.title || 'Laporan_Selisih').replace(/[^\w\-]+/g, '_');
  doc.save(`Laporan_Selisih_${safeTitle}_Tgl_${dayInfo.label}.pdf`);
}
