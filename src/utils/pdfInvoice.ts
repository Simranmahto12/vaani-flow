import type { FieldJob, UserProfile } from '../../shared/types';

function escapePdfText(input: string): string {
  // Strip non-ASCII characters safely for standard Helvetica PDF Type1 encoding
  const ascii = input.replace(/₹/g, 'Rs. ').replace(/[^\x20-\x7E]/g, ' ');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars = 76): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (`${current} ${w}`.trim().length > maxChars) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = `${current} ${w}`.trim();
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

/**
 * Generates a valid, standards-compliant PDF 1.4 invoice binary completely offline
 * with zero external dependencies, ready for immediate browser download.
 */
export function buildEnglishInvoicePdfBlob(job: FieldJob, profile: UserProfile): Blob {
  const cmds: string[] = [];
  const addText = (x: number, y: number, text: string, size = 10, bold = false) => {
    const font = bold ? '/F2' : '/F1';
    cmds.push(`BT ${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
  };
  const addLine = (x1: number, y1: number, x2: number, y2: number, width = 0.8) => {
    cmds.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  // Header
  const bizName = profile.businessName || profile.name || 'Vaani Flow Business';
  addText(48, 785, bizName.toUpperCase(), 16, true);
  addText(48, 768, `${profile.trade} Services | Vaani Flow Verified Invoice`, 9, false);
  if (profile.businessAddress) addText(48, 754, profile.businessAddress, 9, false);
  if (profile.businessPhone) addText(48, 740, `Phone: ${profile.businessPhone}${profile.gstin ? `  |  GSTIN: ${profile.gstin}` : ''}`, 9, false);

  addText(430, 785, 'TAX / SERVICE INVOICE', 12, true);
  addText(430, 768, `Invoice #: ${job.invoiceNumber}`, 9.5, true);
  addText(430, 754, `Date: ${job.createdAt.slice(0, 10)}`, 9.5, false);
  addText(430, 740, `Status: ${job.status}`, 9.5, false);

  addLine(48, 725, 548, 725, 1.2);

  // Customer & Site Info
  addText(48, 704, 'BILLED TO:', 9, true);
  addText(48, 690, job.customerName || 'Client', 11, true);
  if (job.customerPhone) addText(48, 676, `Contact: ${job.customerPhone}`, 9.5, false);

  addText(300, 704, 'JOB SITE DETAILS:', 9, true);
  addText(300, 690, job.siteName, 10.5, true);
  for (const [idx, line] of wrapText(job.siteAddress || job.siteName, 40).slice(0, 2).entries()) {
    addText(300, 676 - idx * 13, line, 9.5, false);
  }

  addLine(48, 648, 548, 648, 0.7);

  // Work Description
  addText(48, 630, 'WORK SUMMARY (TRANSLATED TO ENGLISH):', 9.5, true);
  let y = 614;
  for (const line of wrapText(job.englishDescription, 82).slice(0, 4)) {
    addText(48, y, line, 10, false);
    y -= 14;
  }

  y -= 10;
  addLine(48, y, 548, y, 1);
  y -= 16;

  // Table header
  addText(48, y, 'ITEM / SERVICE DESCRIPTION', 9.5, true);
  addText(335, y, 'QTY', 9.5, true);
  addText(405, y, 'RATE (INR)', 9.5, true);
  addText(485, y, 'AMOUNT (INR)', 9.5, true);
  y -= 8;
  addLine(48, y, 548, y, 0.7);
  y -= 16;

  // Labour Row
  addText(48, y, `Skilled Labour & Service Charge (${profile.trade})`, 10, false);
  addText(335, y, '1 job', 10, false);
  addText(405, y, `Rs. ${job.labourCharge.toFixed(2)}`, 10, false);
  addText(485, y, `Rs. ${job.labourCharge.toFixed(2)}`, 10, true);
  y -= 18;

  // Material Rows
  for (const mat of job.materials) {
    if (y < 130) break;
    addText(48, y, mat.name.slice(0, 42), 10, false);
    addText(335, y, `${mat.quantity} ${mat.unit}`, 10, false);
    addText(405, y, `Rs. ${mat.rate.toFixed(2)}`, 10, false);
    addText(485, y, `Rs. ${mat.total.toFixed(2)}`, 10, true);
    y -= 18;
  }

  y -= 6;
  addLine(48, y, 548, y, 1);
  y -= 20;

  // Totals
  addText(370, y, 'Materials Subtotal:', 10, false);
  addText(485, y, `Rs. ${job.materialsTotal.toFixed(2)}`, 10, false);
  y -= 16;
  addText(370, y, 'Labour Charge:', 10, false);
  addText(485, y, `Rs. ${job.labourCharge.toFixed(2)}`, 10, false);
  y -= 18;
  addLine(365, y + 10, 548, y + 10, 0.8);
  addText(370, y - 4, 'GRAND TOTAL:', 11.5, true);
  addText(485, y - 4, `Rs. ${job.totalAmount.toFixed(2)}`, 11.5, true);

  // Footer
  addLine(48, 90, 548, 90, 0.6);
  addText(48, 72, 'Generated hands-free with Vaani Flow — India Runs on Voice', 9, false);
  addText(48, 58, 'This is a computer-generated English invoice from voice field logs.', 8.5, false);

  const streamContent = cmds.join('\n');
  const encoder = new TextEncoder();
  const streamBytes = encoder.encode(streamContent).length;

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamBytes} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length);
    pdf += obj;
  }

  const xrefStart = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function downloadEnglishInvoicePdf(job: FieldJob, profile: UserProfile) {
  const blob = buildEnglishInvoicePdfBlob(job, profile);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${job.invoiceNumber || 'vaani-flow-invoice'}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
