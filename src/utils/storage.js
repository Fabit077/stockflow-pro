// src/utils/storage.js
import { DEMO_PRODUCTS, DEMO_MOVEMENTS } from '../data/demoData';

const PRODUCTS_KEY = 'stockflow_products';
const MOVEMENTS_KEY = 'stockflow_movements';
const SETTINGS_KEY = 'stockflow_settings';
const DEMO_VERSION_KEY = 'stockflow_demo_version';
const RECEIPT_COUNTER_KEY = 'stockflow_receipt_counter';
const CURRENT_DEMO_VERSION = '3';

export const DEFAULT_SETTINGS = {
  businessName: 'StockFlow Pro',
  businessSubtitle: 'Gestión Inteligente',
  businessPhone: '',
  capitalInicial: 5000,
  primaryCurrency: { code: 'USD', symbol: '$', label: 'USD $' },
  secondaryCurrency: { enabled: false, code: 'VES', symbol: 'Bs.', label: 'Bs. / VES', rate: 36.5 },
  taxRate: 0,
  categories: ['Electrónica', 'Accesorios', 'Oficina', 'Suplementos', 'Ropa', 'Hogar', 'Alimentos', 'Otros'],
};

function ensureInitialized() {
  try {
    const version = localStorage.getItem(DEMO_VERSION_KEY);
    if (version !== CURRENT_DEMO_VERSION) {
      localStorage.setItem(PRODUCTS_KEY, JSON.stringify(DEMO_PRODUCTS));
      localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(DEMO_MOVEMENTS));
      localStorage.setItem(DEMO_VERSION_KEY, CURRENT_DEMO_VERSION);
    }
  } catch (e) { /* ignore */ }
}

export function loadProducts() {
  ensureInitialized();
  try {
    const raw = localStorage.getItem(PRODUCTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_e) { /* ignore */ }
  return [...DEMO_PRODUCTS];
}

export function saveProducts(products) {
  localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
}

export function loadMovements() {
  ensureInitialized();
  try {
    const raw = localStorage.getItem(MOVEMENTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_e) { /* ignore */ }
  return [...DEMO_MOVEMENTS];
}

export function saveMovements(movements) {
  localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(movements));
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        primaryCurrency: { ...DEFAULT_SETTINGS.primaryCurrency, ...(parsed.primaryCurrency || {}) },
        secondaryCurrency: { ...DEFAULT_SETTINGS.secondaryCurrency, ...(parsed.secondaryCurrency || {}) },
        categories: parsed.categories || [...DEFAULT_SETTINGS.categories],
      };
    }
  } catch (_e) { /* ignore */ }
  return { ...DEFAULT_SETTINGS, categories: [...DEFAULT_SETTINGS.categories] };
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function getNextReceiptNumber() {
  try {
    const current = parseInt(localStorage.getItem(RECEIPT_COUNTER_KEY) || '0', 10);
    const next = current + 1;
    localStorage.setItem(RECEIPT_COUNTER_KEY, String(next));
    return next;
  } catch (_e) {
    return Math.floor(Math.random() * 9000) + 1000;
  }
}

export function resetToDemo() {
  localStorage.setItem(PRODUCTS_KEY, JSON.stringify(DEMO_PRODUCTS));
  localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(DEMO_MOVEMENTS));
  localStorage.setItem(DEMO_VERSION_KEY, CURRENT_DEMO_VERSION);
  return { products: [...DEMO_PRODUCTS], movements: [...DEMO_MOVEMENTS] };
}

export function getProductStatus(product) {
  if (product.stock === 0) return 'out';
  if (product.stock <= product.minStock) return 'low';
  return 'ok';
}

export function calcMargin(cost, price) {
  if (!price || price <= 0) return 0;
  return Math.round(((price - cost) / price) * 100);
}

export function downloadBackupJSON(products, movements, settings) {
  const backup = {
    version: '2.0',
    exportDate: new Date().toISOString(),
    settings,
    products,
    movements,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const date = new Date().toISOString().split('T')[0];
  link.download = `stockflow_backup_${date}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function readBackupJSON(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!data.products || !data.movements) {
          reject(new Error('Invalid backup file: missing products or movements'));
          return;
        }
        resolve(data);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

export function generateSKU(category, existingProducts) {
  const prefix = (category || 'PROD')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z]/g, '')
    .substring(0, 4)
    .toUpperCase() || 'PROD';
  const existingSet = new Set(existingProducts.map(p => p.sku.toUpperCase()));
  let num = existingProducts.filter(p => p.sku.toUpperCase().startsWith(prefix)).length + 1;
  let candidate = `${prefix}-${String(num).padStart(3, '0')}`;
  while (existingSet.has(candidate)) {
    num++;
    candidate = `${prefix}-${String(num).padStart(3, '0')}`;
  }
  return candidate;
}

export function formatMoney(amount, settings) {
  const sym = settings?.primaryCurrency?.symbol || '$';
  const num = Number(amount || 0);
  const absFormatted = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-${sym}${absFormatted}` : `${sym}${absFormatted}`;
}

export function formatSecondaryMoney(amount, settings) {
  const sec = settings?.secondaryCurrency;
  if (!sec?.enabled || !sec?.rate || sec.rate <= 0) return null;
  const converted = Number(amount || 0) * Number(sec.rate);
  return `${sec.symbol || ''} ${converted.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`.trim();
}
