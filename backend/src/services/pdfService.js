const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const env = require('../config/env');
const AppSettings = require('../models/AppSettings');
const { ensureDir } = require('./storageService');
const { formatPdfINR } = require('../utils/money');
const { formatDisplayDate, formatMonthLabel } = require('../utils/dateUtils');

const drawTableRow = (doc, y, cols, options = {}) => {
  const { isHeader = false, isBold = false, bg = null, textColor = '#1E293B', rowHeight = 26 } = options;
  if (bg) {
    doc.save().fillColor(bg).rect(40, y, 515, rowHeight).fill().restore();
  }

  doc
    .font(isHeader || isBold ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(isHeader ? 9 : 9.5)
    .fillColor(isHeader ? '#FFFFFF' : textColor);

  let x = 48;
  for (const col of cols) {
    doc.text(String(col.text ?? ''), x, y + 8, {
      width: col.width,
      align: col.align || 'left',
      lineBreak: false,
    });
    x += col.width;
  }

  return y + rowHeight;
};

/**
 * Generates a professional PDF rent receipt for a paid bill/payment.
 * Returns { filePath, fileName, receiptUrl }.
 */
const generateRentReceiptPdf = async ({ bill, payment, tenant, room, building, floor }) => {
  ensureDir(env.paths.receiptsDir);
  const settings = await AppSettings.getSingleton();

  const receiptNo =
    payment?.receiptNumber || bill?.receiptNumber || `RF-RCP-${Date.now()}`;
  const safeFileName = `${receiptNo.replace(/[^A-Z0-9_-]/gi, '_')}.pdf`;
  const filePath = path.join(env.paths.receiptsDir, safeFileName);
  const receiptUrl = `${env.publicBaseUrl}/receipts/${safeFileName}`;

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const stream = fs.createWriteStream(filePath);

    stream.on('finish', resolve);
    stream.on('error', reject);
    doc.on('error', reject);

    doc.pipe(stream);

    // Header banner
    doc.rect(0, 0, 595.28, 108).fill('#0F172A');
    doc.rect(0, 104, 595.28, 4).fill('#2563EB');

    doc
      .font('Helvetica-Bold')
      .fontSize(22)
      .fillColor('#FFFFFF')
      .text(settings.propertyBrandName || env.appName, 40, 28);

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#CBD5E1')
      .text(
        [settings.landlordName, settings.landlordPhone, settings.landlordEmail]
          .filter(Boolean)
          .join('  |  '),
        40,
        58
      );
    if (settings.landlordAddress) {
      doc.text(settings.landlordAddress, 40, 74, { width: 320 });
    }

    // Right side Receipt badge
    doc
      .font('Helvetica-Bold')
      .fontSize(16)
      .fillColor('#60A5FA')
      .text('RENT RECEIPT', 360, 30, { width: 195, align: 'right' });

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#E2E8F0')
      .text(`Receipt No: ${receiptNo}`, 360, 54, { width: 195, align: 'right' })
      .text(
        `Date: ${formatDisplayDate(payment?.verifiedAt || payment?.paymentDate || bill?.paidAt || new Date(), env.timezone)}`,
        360,
        69,
        { width: 195, align: 'right' }
      )
      .text(`Bill No: ${bill.billNumber}`, 360, 84, { width: 195, align: 'right' });

    // PAID stamp
    doc.save();
    doc.roundedRect(435, 128, 120, 30, 6).lineWidth(1.5).strokeColor('#059669').fillAndStroke('#ECFDF5', '#059669');
    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor('#047857')
      .text('PAID IN FULL', 435, 137, { width: 120, align: 'center' });
    doc.restore();

    // Billing Period & Property Summary
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#0F172A')
      .text(`Billing Month: ${formatMonthLabel(bill.billingMonth)}`, 40, 132);
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#475569')
      .text(`Due Date: ${formatDisplayDate(bill.dueDate, env.timezone)}`, 40, 150);

    // Two info cards: Tenant & Property
    const cardY = 178;
    doc.roundedRect(40, cardY, 248, 86, 6).fillAndStroke('#F8FAFC', '#E2E8F0');
    doc.roundedRect(307, cardY, 248, 86, 6).fillAndStroke('#F8FAFC', '#E2E8F0');

    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#64748B').text('RECEIVED FROM (TENANT)', 54, cardY + 12);
    doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#0F172A').text(tenant?.user?.name || 'Tenant', 54, cardY + 28, { width: 220 });
    doc.font('Helvetica').fontSize(9).fillColor('#334155')
      .text(`Phone: ${tenant?.user?.phone || 'N/A'}`, 54, cardY + 46)
      .text(`Email: ${tenant?.user?.email || 'N/A'}`, 54, cardY + 61, { width: 220 });

    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#64748B').text('PROPERTY & UNIT DETAILS', 321, cardY + 12);
    doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#0F172A').text(building?.name || 'Property', 321, cardY + 28, { width: 220 });
    doc.font('Helvetica').fontSize(9).fillColor('#334155')
      .text(`Unit: ${room?.roomNumber || 'N/A'} (${floor?.label || 'Floor'})`, 321, cardY + 46)
      .text(`Address: ${building?.address || 'N/A'}`, 321, cardY + 61, { width: 220 });

    // Itemized Charges Table
    let y = 286;
    const cols = [
      { width: 230, align: 'left' },
      { width: 170, align: 'left' },
      { width: 99, align: 'right' },
    ];

    y = drawTableRow(
      doc,
      y,
      [
        { ...cols[0], text: 'DESCRIPTION' },
        { ...cols[1], text: 'READING / DETAILS' },
        { ...cols[2], text: 'AMOUNT (INR)' },
      ],
      { isHeader: true, bg: '#1E293B', rowHeight: 28 }
    );

    const rows = [
      [
        'Monthly Base Rent',
        `${formatMonthLabel(bill.billingMonth)}`,
        formatPdfINR(bill.baseRent),
      ],
    ];

    if (bill.electricity && (bill.electricity.amount > 0 || bill.electricity.units > 0)) {
      rows.push([
        'Electricity Sub-Meter',
        `${bill.electricity.previousReading} -> ${bill.electricity.currentReading} (${bill.electricity.units} u @ Rs.${bill.electricity.ratePerUnit})`,
        formatPdfINR(bill.electricity.amount),
      ]);
    }

    if (bill.water && (bill.water.amount > 0 || bill.water.units > 0)) {
      rows.push([
        'Water Sub-Meter',
        `${bill.water.previousReading} -> ${bill.water.currentReading} (${bill.water.units} u @ Rs.${bill.water.ratePerUnit})`,
        formatPdfINR(bill.water.amount),
      ]);
    }

    if (Array.isArray(bill.otherCharges)) {
      for (const item of bill.otherCharges) {
        rows.push([item.label, 'Additional charge', formatPdfINR(item.amount)]);
      }
    }

    if (bill.lateFee > 0) {
      rows.push(['Late Payment Fee', 'Applied after grace period', formatPdfINR(bill.lateFee)]);
    }

    if (bill.discount > 0) {
      rows.push(['Discount / Adjustment', 'Waiver applied', `- ${formatPdfINR(bill.discount)}`]);
    }

    rows.forEach((row, idx) => {
      y = drawTableRow(
        doc,
        y,
        [
          { ...cols[0], text: row[0] },
          { ...cols[1], text: row[1] },
          { ...cols[2], text: row[2] },
        ],
        { bg: idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC', rowHeight: 26 }
      );
      doc.moveTo(40, y).lineTo(555, y).lineWidth(0.5).strokeColor('#E2E8F0').stroke();
    });

    // Totals block
    y += 12;
    const drawSummaryLine = (label, value, bold = false, color = '#0F172A', highlightBg = null) => {
      if (highlightBg) {
        doc.save().roundedRect(310, y - 4, 245, 26, 4).fill(highlightBg).restore();
      }
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(bold ? 11 : 9.5)
        .fillColor(color)
        .text(label, 322, y + 2, { width: 120 })
        .text(value, 442, y + 2, { width: 103, align: 'right' });
      y += 24;
    };

    drawSummaryLine('Total Billed', formatPdfINR(bill.totalAmount));
    drawSummaryLine('Amount Paid', formatPdfINR(bill.paidAmount), true, '#047857', '#ECFDF5');
    drawSummaryLine('Balance Due', formatPdfINR(bill.balanceDue), false, '#475569');

    // Payment details box
    y += 16;
    doc.roundedRect(40, y, 515, 76, 6).fillAndStroke('#F1F5F9', '#CBD5E1');
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0F172A').text('PAYMENT DETAILS', 54, y + 12);

    const method = payment?.method || 'Recorded';
    const utr = payment?.utrNumber || 'N/A';
    const paidDate = formatDisplayDate(payment?.paymentDate || bill?.paidAt || new Date(), env.timezone);
    const amountThisTx = payment?.amount ? formatPdfINR(payment.amount) : formatPdfINR(bill.paidAmount);

    doc.font('Helvetica').fontSize(9).fillColor('#334155')
      .text(`Payment Method: ${method}`, 54, y + 30)
      .text(`Transaction / UTR ID: ${utr}`, 54, y + 47)
      .text(`Payment Date: ${paidDate}`, 310, y + 30)
      .text(`Receipt Amount: ${amountThisTx}`, 310, y + 47);

    // Footer & Terms
    const footerY = 740;
    doc.moveTo(40, footerY).lineTo(555, footerY).lineWidth(0.75).strokeColor('#CBD5E1').stroke();
    doc
      .font('Helvetica')
      .fontSize(8.2)
      .fillColor('#64748B')
      .text(settings.receiptTerms || 'Computer-generated receipt.', 40, footerY + 12, {
        width: 515,
        align: 'center',
      });
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#94A3B8')
      .text(`Generated by ${env.appName} Tenant & Rent Management System`, 40, footerY + 38, {
        width: 515,
        align: 'center',
      });

    doc.end();
  });

  return { filePath, fileName: safeFileName, receiptUrl, receiptNumber: receiptNo };
};

module.exports = {
  generateRentReceiptPdf,
};
