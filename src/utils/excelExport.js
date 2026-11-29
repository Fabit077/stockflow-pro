// src/utils/excelExport.js
import * as XLSX from 'xlsx';
import { calcMargin, getProductStatus } from './storage';
import { translateCategory, translateNote, translateProductName } from '../data/translations';

function buildSheet({ headers, rows, currencyCols = [], percentCols = [], currencySymbol = '$' }) {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const numFmt = `"${currencySymbol}"#,##0.00`;

  // Apply Excel number formatting to currency and percentage cells
  rows.forEach((row, rowIdx) => {
    const excelRow = rowIdx + 1; // 0-indexed row 0 is headers
    currencyCols.forEach(colIdx => {
      const ref = XLSX.utils.encode_cell({ r: excelRow, c: colIdx });
      if (ws[ref] && typeof ws[ref].v === 'number') {
        ws[ref].z = numFmt;
      }
    });
    percentCols.forEach(colIdx => {
      const ref = XLSX.utils.encode_cell({ r: excelRow, c: colIdx });
      if (ws[ref] && typeof ws[ref].v === 'number') {
        ws[ref].z = '0%';
      }
    });
  });

  // Auto-fit column widths based on header & formatted cell display lengths
  ws['!cols'] = headers.map((header, colIdx) => {
    const headerLen = String(header).length;
    const maxCellLen = rows.reduce((max, row) => {
      const val = row[colIdx];
      let len = String(val ?? '').length;
      if (currencyCols.includes(colIdx) && typeof val === 'number') {
        len = `${currencySymbol}${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.length;
      } else if (percentCols.includes(colIdx) && typeof val === 'number') {
        len = `${Math.round(val * 100)}%`.length;
      }
      return Math.max(max, len);
    }, headerLen);
    return { wch: Math.min(Math.max(maxCellLen + 4, 10), 42) };
  });

  return ws;
}

export function exportInventoryExcel(products, lang = 'es', currencySymbol = '$') {
  const isES = lang === 'es';
  const headers = isES
    ? ['SKU', 'Nombre', 'Categoría', `Costo (${currencySymbol})`, `Precio Venta (${currencySymbol})`, 'Margen (%)', 'Stock Actual', 'Stock Mínimo', 'Estado']
    : ['SKU', 'Name', 'Category', `Cost (${currencySymbol})`, `Sale Price (${currencySymbol})`, 'Margin (%)', 'Current Stock', 'Min. Stock', 'Status'];

  const rows = products.map(p => {
    const marginRatio = calcMargin(p.cost, p.price) / 100;
    const statusKey = getProductStatus(p);
    let status;
    if (statusKey === 'out') status = isES ? 'Agotado' : 'Out of Stock';
    else if (statusKey === 'low') status = isES ? 'Stock Bajo' : 'Low Stock';
    else status = isES ? 'Disponible' : 'Available';

    return [
      p.sku,
      translateProductName(p.name, lang),
      translateCategory(p.category, lang),
      Number(p.cost),
      Number(p.price),
      marginRatio,
      Number(p.stock),
      Number(p.minStock),
      status,
    ];
  });

  const ws = buildSheet({
    headers,
    rows,
    currencyCols: [3, 4],
    percentCols: [5],
    currencySymbol,
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, isES ? 'Inventario' : 'Inventory');
  const date = new Date().toISOString().split('T')[0];
  const prefix = isES ? 'stockflow_inventario' : 'stockflow_inventory';
  XLSX.writeFile(wb, `${prefix}_${date}.xlsx`);
}

export function exportSalesExcel(movements, lang = 'es', currencySymbol = '$') {
  const isES = lang === 'es';
  const headers = isES
    ? ['Fecha', 'Hora', 'Tipo', 'Producto / Concepto', 'Cantidad', `Precio Unitario (${currencySymbol})`, `Total (${currencySymbol})`, `Ganancia (${currencySymbol})`, 'Nota']
    : ['Date', 'Time', 'Type', 'Product / Concept', 'Quantity', `Unit Price (${currencySymbol})`, `Total (${currencySymbol})`, `Profit (${currencySymbol})`, 'Note'];

  const rows = movements.map(m => {
    const d = new Date(m.date);
    const dateStr = d.toLocaleDateString(isES ? 'es-ES' : 'en-US');
    const timeStr = d.toLocaleTimeString(isES ? 'es-ES' : 'en-US', { hour: '2-digit', minute: '2-digit' });
    const typeStr = m.type === 'sale'
      ? (isES ? 'Venta' : 'Sale')
      : m.type === 'expense'
        ? (isES ? 'Gasto' : 'Expense')
        : (isES ? 'Compra' : 'Purchase');

    const productDisplay = m.items && m.items.length > 1
      ? m.items.map(it => `${translateProductName(it.productName, lang)} (x${it.quantity})`).join(', ')
      : translateProductName(m.productName, lang);

    return [
      dateStr,
      timeStr,
      typeStr,
      productDisplay,
      Number(m.quantity),
      Number(m.unitPrice),
      Number(m.total),
      Number(m.profit),
      translateNote(m.note, lang) || '',
    ];
  });

  const ws = buildSheet({
    headers,
    rows,
    currencyCols: [5, 6, 7],
    currencySymbol,
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, isES ? 'Ventas y Movimientos' : 'Sales & Movements');
  const date = new Date().toISOString().split('T')[0];
  const prefix = isES ? 'stockflow_ventas' : 'stockflow_sales';
  XLSX.writeFile(wb, `${prefix}_${date}.xlsx`);
}
