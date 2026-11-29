// src/utils/excelImport.js
import * as XLSX from 'xlsx';

export async function importProductsFromExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

        if (!rows || rows.length < 2) {
          resolve({ imported: [], errors: 0 });
          return;
        }

        const headers = rows[0].map(h => String(h).toLowerCase().trim()
          .normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

        const idx = (candidates) => {
          for (const c of candidates) {
            const i = headers.findIndex(h => h.includes(c));
            if (i !== -1) return i;
          }
          return -1;
        };

        const skuIdx = idx(['sku']);
        const nameIdx = idx(['nombre', 'name']);
        const catIdx = idx(['categ']);
        const costIdx = idx(['costo', 'cost']);
        const priceIdx = idx(['precio', 'price', 'venta', 'sale']);
        const stockIdx = idx(['stock actual', 'current stock', 'stock']);
        const minStockIdx = idx(['min', 'mın', 'minimo', 'minimum']);

        const imported = [];
        let errors = 0;

        for (let i = 1; i < rows.length; i++) {
          const row = rows[i];
          if (!row || row.every(c => c === '' || c == null)) continue;

          const name = String(row[nameIdx] ?? '').trim();
          const cost = parseFloat(String(row[costIdx] ?? '').replace(',', '.'));
          const price = parseFloat(String(row[priceIdx] ?? '').replace(',', '.'));

          if (!name || isNaN(cost) || isNaN(price) || price <= 0) {
            errors++;
            continue;
          }

          const sku = String(row[skuIdx] ?? '').trim() || `IMP-${String(i).padStart(3, '0')}`;
          const stock = parseInt(String(row[stockIdx] ?? '0').replace(',', ''), 10);
          const minStock = parseInt(String(row[minStockIdx] ?? '5').replace(',', ''), 10);

          imported.push({
            id: `prod-import-${Date.now()}-${i}`,
            sku,
            name,
            category: String(row[catIdx] ?? 'Otros').trim() || 'Otros',
            cost: isNaN(cost) ? 0 : cost,
            price,
            stock: isNaN(stock) ? 0 : Math.max(0, stock),
            minStock: isNaN(minStock) ? 5 : Math.max(0, minStock),
          });
        }

        resolve({ imported, errors });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

export function downloadInventoryTemplate(lang = 'es') {
  const isES = lang === 'es';
  const headers = isES
    ? ['SKU', 'Nombre', 'Categoría', 'Costo ($)', 'Precio Venta ($)', 'Stock Actual', 'Stock Mínimo']
    : ['SKU', 'Name', 'Category', 'Cost ($)', 'Sale Price ($)', 'Current Stock', 'Min. Stock'];

  const examples = isES
    ? [
        ['HELAD-001', 'Helado de Parchita', 'Helados', '1.50', '3.00', '50', '10'],
        ['HELAD-002', 'Helado de Chocolate', 'Helados', '1.50', '3.00', '50', '10'],
        ['BEB-001', 'Jugo Natural 500ml', 'Bebidas', '0.80', '2.00', '30', '5'],
        ['TOP-001', 'Granola Artesanal', 'Toppings', '2.00', '5.00', '20', '5'],
      ]
    : [
        ['PROD-001', 'Sample Product A', 'Category', '10.00', '25.00', '50', '10'],
        ['PROD-002', 'Sample Product B', 'Category', '5.00', '12.00', '30', '5'],
      ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...examples]);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 4, 16) }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, isES ? 'Plantilla' : 'Template');
  const filename = isES ? 'plantilla_inventario_stockflow.xlsx' : 'inventory_template_stockflow.xlsx';
  XLSX.writeFile(wb, filename);
}
