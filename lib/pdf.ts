import { CHECKLIST, itemLabel } from './checklist';
import { formatDateTime } from './format';
import type { Inspection } from './types';

const MARGIN = 14;
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

function header(doc: instanceOfJsPDF, inspection: Inspection, reportIdStr: string) {
  doc.setFillColor(21, 23, 28);
  doc.rect(0, 0, PAGE_WIDTH, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('EN ROUTE', MARGIN, 12);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Driver Vehicle Inspection Report - 49 CFR §396.11', MARGIN, 19);
  doc.setTextColor(233, 236, 242);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(reportIdStr, PAGE_WIDTH - MARGIN, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(167, 173, 186);
  doc.setFontSize(7.5);
  doc.text(formatDateTime(inspection.createdAt), PAGE_WIDTH - MARGIN, 19, { align: 'right' });
  doc.setTextColor(0, 0, 0);
}

type instanceOfJsPDF = import('jspdf').jsPDF;

export async function buildReportPdf(inspection: Inspection, reportIdStr: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 36;

  header(doc, inspection, reportIdStr);

  doc.setFontSize(8);
  doc.setTextColor(80, 84, 92);
  const meta = [
    ['Driver', inspection.driver],
    ['Units', inspection.vehicleIds.join(' + ')],
    ['Odometer', inspection.odometer != null ? `${inspection.odometer.toLocaleString()} mi` : '-'],
    ['Status', inspection.signedAt ? 'Certified' : 'Unsigned draft'],
  ];
  const col = (PAGE_WIDTH - MARGIN * 2) / 4;
  meta.forEach(([label, value], idx) => {
    const x = MARGIN + idx * col;
    doc.setFont('helvetica', 'normal');
    doc.text(String(label).toUpperCase(), x, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 22, 26);
    doc.text(value, x, y + 4.5);
    doc.setTextColor(80, 84, 92);
  });
  y += 14;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 22, 26);
  doc.text('Component check', MARGIN, y);
  y += 4;

  for (const section of CHECKLIST) {
    if (y > PAGE_HEIGHT - 40) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(111, 117, 129);
    doc.text(section.title.toUpperCase(), MARGIN, y);
    y += 3.5;

    doc.setFontSize(8.5);
    for (const item of section.items) {
      const state = inspection.items.find((i) => i.itemId === item.id);
      const statusLabel =
        state?.status === 'ok' ? 'OK' : state?.status === 'na' ? 'N/A' : state?.status === 'defect' ? 'DEFECT' : 'NOT CHECKED';
      if (y > PAGE_HEIGHT - 45) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 33, 40);
      doc.text(item.label, MARGIN, y, { maxWidth: CONTENT_WIDTH - 30 });
      doc.setFont('helvetica', 'bold');
      if (statusLabel === 'DEFECT') doc.setTextColor(179, 38, 30);
      else if (statusLabel === 'NOT CHECKED') doc.setTextColor(150, 150, 150);
      else doc.setTextColor(26, 127, 75);
      doc.text(statusLabel, PAGE_WIDTH - MARGIN - 22, y);
      doc.setTextColor(30, 33, 40);
      let rowHeight = 5.5;
      if (state?.note) {
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(90, 94, 102);
        doc.setFontSize(7.5);
        const lines = doc.splitTextToSize(`Note: ${state.note}`, CONTENT_WIDTH - 8) as string[];
        doc.text(lines, MARGIN + 3, y + 4);
        rowHeight += lines.length * 3.5;
        doc.setFontSize(8.5);
      }
      if (state?.photoData) {
        try {
          const imgHeight = 26;
          const imgWidth = 34;
          if (y + rowHeight + imgHeight > PAGE_HEIGHT - 30) {
            doc.addPage();
            y = 20;
          }
          doc.addImage(state.photoData, 'JPEG', MARGIN + 3, y + rowHeight, imgWidth, imgHeight);
          rowHeight += imgHeight + 2;
        } catch {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(150, 150, 150);
          doc.text('(photo could not be embedded)', MARGIN + 3, y + rowHeight);
          rowHeight += 4;
        }
      }
      y += rowHeight;
      doc.setDrawColor(226, 228, 232);
      doc.line(MARGIN, y - 1.5, PAGE_WIDTH - MARGIN, y - 1.5);
    }
    y += 3;
  }

  if (y > PAGE_HEIGHT - 55) {
    doc.addPage();
    y = 20;
  }

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 22, 26);
  doc.text('Driver certification', MARGIN, y);
  y += 5;
  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 64, 70);
  const certText =
    'I certify that the components listed above were checked and reported as required by 49 CFR §396.11(a)-(b), and that repairs to serious deficiencies were made and certified before operation (49 CFR §396.13(a)).';
  const certLines = doc.splitTextToSize(certText, CONTENT_WIDTH) as string[];
  doc.text(certLines, MARGIN, y);
  y += certLines.length * 3.6 + 8;

  doc.setDrawColor(60, 64, 70);
  doc.line(MARGIN, y, MARGIN + 60, y);
  doc.line(MARGIN + 80, y, MARGIN + 140, y);
  doc.setFontSize(7.5);
  doc.setTextColor(111, 117, 129);
  doc.text(inspection.signedAt ? inspection.driver : 'Unsigned', MARGIN, y + 4);
  doc.text(inspection.signedAt ? formatDateTime(inspection.signedAt) : '-', MARGIN + 80, y + 4);
  y += 12;

  doc.setFontSize(6.5);
  doc.setTextColor(150, 150, 150);
  doc.text(`${reportIdStr} - generated by En Route`, MARGIN, y);

  return doc.output('blob');
}
