import React from 'react';
import { Dumbbell, Download, Printer } from 'lucide-react';
import type { MemberWithComputed } from '@/types';
import { formatTanggalSingkat } from '@/utils/format';
import { downloadMemberCardPng } from '@/utils/export';
import jsPDF from 'jspdf';

interface Props {
  member: MemberWithComputed;
  gymName: string;
  showActions?: boolean;
}

export const MemberCard: React.FC<Props> = ({ member, gymName, showActions = true }) => {
  const handleDownloadPdf = () => {
    // Ukuran standar ISO ID-1 85.60 x 53.98 mm
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [85.6, 53.98] });
    doc.setFillColor(13, 15, 18);
    doc.rect(0, 0, 85.6, 53.98, 'F');
    doc.setFillColor(198, 244, 50);
    doc.rect(0, 0, 85.6, 1.8, 'F');
    doc.rect(0, 52.18, 85.6, 1.8, 'F');

    doc.setFillColor(198, 244, 50);
    doc.roundedRect(5, 5, 8, 8, 1.5, 1.5, 'F');
    doc.setTextColor(13, 15, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('EG', 9, 10.3, { align: 'center' });

    doc.setTextColor(245, 246, 248);
    doc.setFontSize(11);
    doc.text(gymName.toUpperCase(), 15, 9.5);
    doc.setTextColor(146, 153, 165);
    doc.setFontSize(5.5);
    doc.text('KARTU IDENTITAS MEMBER', 15, 12.6);

    doc.setFontSize(5.5);
    doc.text('NAMA MEMBER', 5, 22);
    doc.setTextColor(245, 246, 248);
    doc.setFontSize(12);
    doc.text(member.fullName.toUpperCase().slice(0, 26), 5, 27);

    doc.setTextColor(146, 153, 165);
    doc.setFontSize(5.5);
    doc.text('ID ABSENSI (6 DIGIT)', 5, 35);
    doc.setTextColor(198, 244, 50);
    doc.setFont('courier', 'bold');
    doc.setFontSize(22);
    doc.text(member.memberCode, 5, 43);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(146, 153, 165);
    doc.setFontSize(5.2);
    doc.text(`Bergabung: ${formatTanggalSingkat(member.joinDate)}`, 5, 49);
    doc.text('Tanpa tanggal kedaluwarsa permanen', 80.6, 49, { align: 'right' });

    doc.save(`kartu-member-${member.memberCode}.pdf`);
  };

  return (
    <div className="space-y-3">
      {/* Desain Kartu Identitas Standar 85.60 x 53.98 mm (rasio ~1.586:1) */}
      <div
        className="print-card-area relative mx-auto w-full max-w-[380px] overflow-hidden rounded-xl border border-darkgray bg-midnight text-offwhite shadow-xl"
        style={{ aspectRatio: '85.6 / 53.98' }}
      >
        <div className="h-1.5 w-full bg-limeaccent" />
        <div className="flex h-[calc(100%-12px)] flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-limeaccent text-midnight">
                <Dumbbell className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-xl font-bold leading-none tracking-wide uppercase">{gymName}</p>
                <p className="mt-0.5 text-[10px] font-medium tracking-[0.18em] text-mutedgray uppercase">
                  Kartu Identitas Member
                </p>
              </div>
            </div>
            {member.photoUrl ? (
              <img
                src={member.photoUrl}
                alt={member.fullName}
                className="h-11 w-11 rounded-lg border border-darkgray object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-darkgray bg-charcoal font-display text-lg font-bold text-limeaccent">
                {member.fullName.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>

          <div className="mt-2">
            <p className="text-[10px] uppercase tracking-[0.14em] text-mutedgray">Nama Member</p>
            <p className="truncate font-display text-2xl font-bold uppercase tracking-wide text-offwhite">
              {member.fullName}
            </p>
          </div>

          <div className="flex items-end justify-between border-t border-darkgray/80 pt-2.5">
            <div>
              <p className="text-[9px] uppercase tracking-[0.16em] text-mutedgray">ID Absensi</p>
              <p className="font-mono text-3xl font-bold leading-none tracking-[0.12em] text-limeaccent tabular-nums">
                {member.memberCode}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] uppercase tracking-wider text-mutedgray">Bergabung</p>
              <p className="text-xs font-medium text-offwhite">{formatTanggalSingkat(member.joinDate)}</p>
            </div>
          </div>
        </div>
        <div className="h-1.5 w-full bg-limeaccent" />
      </div>

      <p className="text-center text-[11px] text-mutedgray">
        Ukuran standar ID-1: 85,60 × 53,98 mm (tanpa tanggal kedaluwarsa permanen agar dapat dipakai ulang).
      </p>

      {showActions && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-limeaccent px-3.5 py-2 text-xs font-semibold text-midnight hover:opacity-90"
          >
            <Printer className="h-4 w-4" /> Cetak Kartu
          </button>
          <button
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray bg-charcoal px-3.5 py-2 text-xs font-medium text-offwhite hover:bg-darkgray"
          >
            <Download className="h-4 w-4" /> Unduh PDF
          </button>
          <button
            onClick={() =>
              downloadMemberCardPng({
                gymName,
                fullName: member.fullName,
                memberCode: member.memberCode,
                joinDateLabel: formatTanggalSingkat(member.joinDate),
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-darkgray bg-charcoal px-3.5 py-2 text-xs font-medium text-offwhite hover:bg-darkgray"
          >
            <Download className="h-4 w-4" /> Unduh PNG
          </button>
        </div>
      )}
    </div>
  );
};
