// src/utils/storage.js
import { DEMO_PRODUCTS, DEMO_MOVEMENTS } from '../data/demoData';

const PRODUCTS_KEY = 'stockflow_products';
const MOVEMENTS_KEY = 'stockflow_movements';
const DEMO_VERSION_KEY = 'stockflow_demo_version';
const CURRENT_DEMO_VERSION = '2';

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
  } catch (e) { /* ignore */ }
  return DEMO_PRODUCTS;
}

export function saveProducts(products) {
  localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
}

export function loadMovements() {
  ensureInitialized();
  try {
    const raw = localStorage.getItem(MOVEMENTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return DEMO_MOVEMENTS;
}

export function saveMovements(movements) {
  localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(movements));
}

export function resetToDemo() {
  localStorage.setItem(PRODUCTS_KEY, JSON.stringify(DEMO_PRODUCTS));
  localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(DEMO_MOVEMENTS));
  localStorage.setItem(DEMO_VERSION_KEY, CURRENT_DEMO_VERSION);
  return { products: DEMO_PRODUCTS, movements: DEMO_MOVEMENTS };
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
