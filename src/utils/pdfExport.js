// src/utils/pdfExport.js
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { translateBusinessSubtitle } from '../data/translations';

export function downloadReceiptPDF(sale, settings, lang) {
  const isES = lang === 'es';
  const sym = settings.primaryCurrency?.symbol || '$';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 14;

  const fmtMoney = (val) => `${sym}${Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // ── HEADER ──────────────────────────────────────────
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(31, 41, 55);
  doc.text(settings.businessName || 'StockFlow Pro', pageWidth / 2, y, { align: 'center' });
  y += 6;

  if (settings.businessSubtitle) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(translateBusinessSubtitle(settings.businessSubtitle, lang), pageWidth / 2, y, { align: 'center' });
    y += 4;
  }

  if (settings.businessPhone && settings.businessPhone.trim()) {
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(`Tel / WhatsApp: ${settings.businessPhone.trim()}`, pageWidth / 2, y, { align: 'center' });
    y += 4;
  }

  y += 2;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // ── RECEIPT META ────────────────────────────────────
  const dateObj = new Date(sale.date || Date.now());
  const dateStr = dateObj.toLocaleDateString(isES ? 'es-ES' : 'en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
  const timeStr = dateObj.toLocaleTimeString(isES ? 'es-ES' : 'en-US', { hour: '2-digit', minute: '2-digit' });

  const paymentLabels = {
    cash: isES ? 'Efectivo' : 'Cash',
    transfer: isES ? 'Transferencia' : 'Transfer',
    card: isES ? 'Tarjeta' : 'Card',
    crypto: 'Zelle / USDT',
  };

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(31, 41, 55);
  doc.text(isES ? 'RECIBO DE VENTA' : 'SALES RECEIPT', margin, y);
  y += 5;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  const rn = String(sale.receiptNumber || 0).padStart(4, '0');
  doc.text(`${isES ? 'Recibo' : 'Receipt'} #${rn}`, margin, y);
  doc.text(`${isES ? 'Fecha' : 'Date'}: ${dateStr} ${timeStr}`, pageWidth / 2, y);
  y += 4;
  doc.text(`${isES ? 'Pago' : 'Payment'}: ${paymentLabels[sale.paymentMethod] || (sale.paymentMethod || '')}`, margin, y);
  if (sale.customerName) {
    doc.text(`${isES ? 'Cliente' : 'Customer'}: ${sale.customerName}`, pageWidth / 2, y);
  }
  y += 5;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 2;

  // ── ITEMS TABLE ─────────────────────────────────────
  const items = sale.items && sale.items.length > 0
    ? sale.items
    : [{ productName: sale.productName || '', quantity: sale.quantity || 1, unitPrice: sale.unitPrice || 0 }];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [[
      isES ? 'Artículo' : 'Item',
      isES ? 'Cant.' : 'Qty',
      isES ? 'P. Unit.' : 'Unit Price',
      isES ? 'Total' : 'Total',
    ]],
    body: items.map(item => [
      item.productName || '',
      String(item.quantity || 1),
      fmtMoney(item.unitPrice),
      fmtMoney((item.unitPrice || 0) * (item.quantity || 1)),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2, textColor: [31, 41, 55] },
    headStyles: {
      fillColor: [99, 102, 241],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: 'bold',
      cellPadding: 2.5,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 14, halign: 'center' },
      2: { cellWidth: 24, halign: 'right' },
      3: { cellWidth: 24, halign: 'right' },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  // ── TOTALS ──────────────────────────────────────────
  const rX = pageWidth - margin;
  const lX = pageWidth - margin - 38;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');

  const addTotalRow = (label, value, bold = false, color = [31, 41, 55]) => {
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    if (!bold) doc.setFont('helvetica', 'normal');
    doc.text(label, lX, y, { align: 'right' });
    doc.setTextColor(...color);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.text(value, rX, y, { align: 'right' });
    y += 4;
  };

  const subtotal = sale.subtotal != null ? sale.subtotal : sale.total;
  addTotalRow(isES ? 'Subtotal:' : 'Subtotal:', fmtMoney(subtotal));

  if (sale.discount > 0) {
    addTotalRow(isES ? 'Descuento:' : 'Discount:', `-${fmtMoney(sale.discount)}`, false, [220, 38, 38]);
  }
  if (sale.taxRate > 0 && sale.taxAmount > 0) {
    addTotalRow(`${isES ? 'Impuesto' : 'Tax'} (${sale.taxRate}%):`, fmtMoney(sale.taxAmount));
  }

  // Divider
  doc.setDrawColor(99, 102, 241);
  doc.setLineWidth(0.4);
  doc.line(lX - 8, y - 1, rX, y - 1);
  doc.setLineWidth(0.2);
  y += 2;

  // TOTAL row
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(10);
  doc.text('TOTAL:', lX, y, { align: 'right' });
  doc.setTextColor(99, 102, 241);
  doc.setFontSize(14);
  doc.text(fmtMoney(sale.total), rX, y, { align: 'right' });
  y += 5;

  // Secondary currency
  if (settings.secondaryCurrency?.enabled && settings.secondaryCurrency?.rate > 0) {
    const secTotal = (sale.total * settings.secondaryCurrency.rate);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Ref. ${settings.secondaryCurrency.symbol} ${secTotal.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      rX, y, { align: 'right' }
    );
    y += 4;
  }

  y += 3;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // ── FOOTER ──────────────────────────────────────────
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(99, 102, 241);
  doc.text(isES ? '¡Gracias por su compra!' : 'Thank you for your purchase!', pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(7);
  doc.text('Generado con StockFlow Pro v2.0', pageWidth / 2, y, { align: 'center' });

  doc.save(`recibo_${rn}.pdf`);
}
