import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatTanggalIndo, getWibTodayStr } from './format';

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (v: string | number) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('
');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function exportToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const colWidths = headers.map((h, i) => {
    const maxLen = Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length));
    return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
  });
  ws['!cols'] = colWidths;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportReportPdf(options: {
  gymName: string;
  gymAddress: string;
  title: string;
  periodLabel: string;
  headers: string[];
  rows: (string | number)[][];
  summaryItems: { label: string; value: string }[];
  ownerTitle?: string;
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();

  // Header bar bergaya modern athletic
  doc.setFillColor(13, 15, 18);
  doc.rect(0, 0, w, 30, 'F');
  doc.setFillColor(198, 244, 50);
  doc.rect(0, 30, w, 2, 'F');

  // Monogram logo sederhana
  doc.setFillColor(198, 244, 50);
  doc.roundedRect(14, 7, 16, 16, 3, 3, 'F');
  doc.setTextColor(13, 15, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('EG', 22, 17.5, { align: 'center' });

  doc.setTextColor(245, 246, 248);
  doc.setFontSize(16);
  doc.text(options.gymName.toUpperCase(), 35, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(190, 195, 205);
  doc.text(options.gymAddress, 35, 20);
  doc.text(`Dicetak: ${formatTanggalIndo(getWibTodayStr())}`, w - 14, 14, { align: 'right' });

  doc.setTextColor(13, 15, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(options.title, 14, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 88, 100);
  doc.text(`Periode: ${options.periodLabel}`, 14, 48);

  autoTable(doc, {
    startY: 54,
    head: [options.headers],
    body: options.rows,
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [25, 28, 34] },
    headStyles: { fillColor: [23, 26, 32], textColor: [198, 244, 50], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 246, 248] },
    margin: { left: 14, right: 14 },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 70) + 10;
  let sy = finalY;
  doc.setFillColor(245, 246, 248);
  doc.roundedRect(14, sy, w - 28, 8 + options.summaryItems.length * 6.5, 2, 2, 'F');
  doc.setTextColor(13, 15, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  sy += 7;
  options.summaryItems.forEach((item) => {
    doc.setFont('helvetica', 'normal');
    doc.text(item.label, 18, sy);
    doc.setFont('helvetica', 'bold');
    doc.text(item.value, w - 18, sy, { align: 'right' });
    sy += 6.5;
  });

  // Area tanda tangan pemilik
  const sigY = Math.min(sy + 20, 262);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Mengetahui,', w - 48, sigY, { align: 'center' });
  doc.text(options.ownerTitle || `Pemilik ${options.gymName}`, w - 48, sigY + 5, { align: 'center' });
  doc.line(w - 75, sigY + 25, w - 21, sigY + 25);
  doc.setFont('helvetica', 'bold');
  doc.text('( ______________________ )', w - 48, sigY + 30, { align: 'center' });

  doc.save(`${options.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
}

export async function parseSpreadsheetFile(file: File): Promise<Record<string, string>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, string>>(sheet, { defval: '' });
}

export function downloadMemberCardPng(options: {
  gymName: string;
  fullName: string;
  memberCode: string;
  joinDateLabel: string;
}): void {
  // Ukuran standar ISO ID-1 85.60 x 53.98 mm @ ~300 DPI => 1011 x 638 px
  const canvas = document.createElement('canvas');
  canvas.width = 1011;
  canvas.height = 638;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0D0F12';
  ctx.fillRect(0, 0, 1011, 638);
  ctx.fillStyle = '#C6F432';
  ctx.fillRect(0, 0, 1011, 14);
  ctx.fillRect(0, 624, 1011, 14);

  // Badge kartu
  ctx.strokeStyle = '#242830';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 36, 955, 566);

  // Logo kotak
  ctx.fillStyle = '#C6F432';
  ctx.fillRect(68, 72, 76, 76);
  ctx.fillStyle = '#0D0F12';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText('EG', 81, 123);

  ctx.fillStyle = '#F5F6F8';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(options.gymName.toUpperCase(), 168, 114);
  ctx.fillStyle = '#9299A5';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('KARTU IDENTITAS MEMBER', 168, 145);

  ctx.fillStyle = '#9299A5';
  ctx.font = '600 22px sans-serif';
  ctx.fillText('NAMA MEMBER', 68, 250);
  ctx.fillStyle = '#F5F6F8';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(options.fullName.toUpperCase().slice(0, 24), 68, 310);

  ctx.fillStyle = '#9299A5';
  ctx.font = '600 22px sans-serif';
  ctx.fillText('ID ABSENSI (6 DIGIT)', 68, 415);
  ctx.fillStyle = '#C6F432';
  ctx.font = 'bold 96px monospace';
  ctx.fillText(options.memberCode, 68, 505);

  ctx.fillStyle = '#9299A5';
  ctx.font = '500 22px sans-serif';
  ctx.fillText(`Bergabung: ${options.joinDateLabel}`, 68, 570);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9299A5';
  ctx.font = '500 18px sans-serif';
  ctx.fillText('Gunakan kartu ini untuk absensi di resepsionis', 940, 570);

  const link = document.createElement('a');
  link.download = `kartu-member-${options.memberCode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
