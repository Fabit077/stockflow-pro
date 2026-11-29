// src/context/AppContext.jsx
import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import {
  loadProducts, saveProducts, loadMovements, saveMovements,
  loadSettings, saveSettings, resetToDemo, getNextReceiptNumber, DEFAULT_SETTINGS,
  downloadBackupJSON, readBackupJSON,
} from '../utils/storage';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [products, setProducts] = useState(() => loadProducts());
  const [movements, setMovements] = useState(() => loadMovements());
  const [settings, setSettings] = useState(() => loadSettings());
  const [lang, setLang] = useState(() => localStorage.getItem('stockflow_lang') || 'es');
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('stockflow_dark') === 'true');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [salesSubTab, setSalesSubTab] = useState('pos');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('stockflow_dark', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('stockflow_lang', lang);
  }, [lang]);

  // ── Computed ──────────────────────────────────────────────────
  const caja = useMemo(() => {
    const salesTotal = movements.filter(m => m.type === 'sale').reduce((s, m) => s + (m.total || 0), 0);
    const purchaseCost = movements
      .filter(m => m.type === 'purchase' && m.deductFromCash !== false)
      .reduce((s, m) => s + (m.total || 0), 0);
    const expenseTotal = movements.filter(m => m.type === 'expense').reduce((s, m) => s + (m.total || 0), 0);
    return (settings.capitalInicial || 0) + salesTotal - purchaseCost - expenseTotal;
  }, [movements, settings.capitalInicial]);

  // ── Persistence helpers ───────────────────────────────────────
  const updateProducts = useCallback((newProducts) => {
    setProducts(newProducts);
    saveProducts(newProducts);
  }, []);

  const updateMovements = useCallback((newMovements) => {
    setMovements(newMovements);
    saveMovements(newMovements);
  }, []);

  const updateSettings = useCallback((updates) => {
    setSettings(prev => {
      const merged = { ...prev, ...updates };
      saveSettings(merged);
      return merged;
    });
  }, []);

  // ── Reset / restore ────────────────────────────────────────────
  const handleRestore = useCallback(() => {
    const { products: p, movements: m } = resetToDemo();
    setProducts(p);
    setMovements(m);
  }, []);

  const startFresh = useCallback((wizardData) => {
    const newSettings = {
      ...DEFAULT_SETTINGS,
      categories: [...DEFAULT_SETTINGS.categories],
      ...wizardData,
      primaryCurrency: { ...DEFAULT_SETTINGS.primaryCurrency, ...(wizardData.primaryCurrency || {}) },
      secondaryCurrency: { ...DEFAULT_SETTINGS.secondaryCurrency },
    };
    setSettings(newSettings);
    saveSettings(newSettings);
    setProducts([]);
    saveProducts([]);
    setMovements([]);
    saveMovements([]);
  }, []);

  // ── Backup ─────────────────────────────────────────────────────
  const downloadBackup = useCallback(() => {
    downloadBackupJSON(products, movements, settings);
  }, [products, movements, settings]);

  const loadBackup = useCallback(async (file) => {
    const data = await readBackupJSON(file);
    if (data.products) { setProducts(data.products); saveProducts(data.products); }
    if (data.movements) { setMovements(data.movements); saveMovements(data.movements); }
    if (data.settings) {
      const merged = {
        ...DEFAULT_SETTINGS,
        ...data.settings,
        primaryCurrency: { ...DEFAULT_SETTINGS.primaryCurrency, ...(data.settings.primaryCurrency || {}) },
        secondaryCurrency: { ...DEFAULT_SETTINGS.secondaryCurrency, ...(data.settings.secondaryCurrency || {}) },
        categories: data.settings.categories || [...DEFAULT_SETTINGS.categories],
      };
      setSettings(merged);
      saveSettings(merged);
    }
    return data;
  }, []);

  // ── Products CRUD ──────────────────────────────────────────────
  const addProduct = useCallback((product) => {
    const newProduct = { ...product, id: `prod-${Date.now()}` };
    updateProducts([...products, newProduct]);
    return newProduct;
  }, [products, updateProducts]);

  const updateProduct = useCallback((id, data) => {
    updateProducts(products.map(p => p.id === id ? { ...p, ...data } : p));
  }, [products, updateProducts]);

  const deleteProduct = useCallback((id) => {
    updateProducts(products.filter(p => p.id !== id));
  }, [products, updateProducts]);

  const adjustStock = useCallback((id, delta) => {
    updateProducts(products.map(p => p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p));
  }, [products, updateProducts]);

  const bulkAddProducts = useCallback((newProds) => {
    const existing = new Map(products.map(p => [p.sku, p]));
    const toAdd = [];
    const importedCategories = new Set();
    for (const p of newProds) {
      if (p.category) importedCategories.add(p.category);
      if (existing.has(p.sku)) {
        const prev = existing.get(p.sku);
        existing.set(p.sku, { ...prev, ...p, id: prev.id });
      } else {
        toAdd.push(p);
      }
    }
    const updated = [...existing.values(), ...toAdd];
    updateProducts(updated);
    if (importedCategories.size > 0) {
      setSettings(prev => {
        const missing = [...importedCategories].filter(c => !prev.categories.includes(c));
        if (missing.length === 0) return prev;
        const merged = { ...prev, categories: [...prev.categories, ...missing] };
        saveSettings(merged);
        return merged;
      });
    }
    return newProds.length;
  }, [products, updateProducts]);

  // ── Categories ─────────────────────────────────────────────────
  const addCategory = useCallback((name) => {
    const trimmed = name.trim();
    if (!trimmed) return false;
    let added = false;
    setSettings(prev => {
      if (prev.categories.includes(trimmed)) return prev;
      added = true;
      const merged = { ...prev, categories: [...prev.categories, trimmed] };
      saveSettings(merged);
      return merged;
    });
    return added;
  }, []);

  const removeCategory = useCallback((name) => {
    updateSettings({ categories: settings.categories.filter(c => c !== name) });
  }, [settings.categories, updateSettings]);

  // ── Movements ──────────────────────────────────────────────────
  const registerMovement = useCallback((movData) => {
    // ── EXPENSE ────────────────────────────────────────────────
    if (movData.type === 'expense') {
      if (!movData.concept || !movData.amount || movData.amount <= 0) {
        return { success: false, error: 'Invalid expense' };
      }
      const movement = {
        id: `exp-${Date.now()}`,
        type: 'expense',
        productId: null,
        productName: movData.concept,
        quantity: 1,
        unitPrice: movData.amount,
        unitCost: movData.amount,
        total: movData.amount,
        profit: 0,
        note: movData.category || '',
        date: new Date().toISOString(),
      };
      updateMovements([movement, ...movements]);
      return { success: true, movement };
    }

    // ── POS MULTI-ITEM SALE ─────────────────────────────────────
    if (movData.type === 'sale' && movData.items) {
      // Validate stock for all items
      for (const item of movData.items) {
        const p = products.find(pr => pr.id === item.productId);
        if (!p) return { success: false, error: `Product not found: ${item.productId}` };
        if (p.stock < item.quantity) {
          return { success: false, error: `Insufficient stock for "${p.name}". Available: ${p.stock}` };
        }
      }

      // Deduct stock
      let updatedProducts = [...products];
      for (const item of movData.items) {
        updatedProducts = updatedProducts.map(p =>
          p.id === item.productId ? { ...p, stock: p.stock - item.quantity } : p
        );
      }
      updateProducts(updatedProducts);

      // Calculate totals
      const subtotal = movData.items.reduce((s, item) => s + item.unitPrice * item.quantity, 0);
      const dv = parseFloat(movData.discountValue) || 0;
      const discount = movData.discountType === 'percent'
        ? subtotal * (dv / 100)
        : Math.min(dv, subtotal);
      const taxable = subtotal - discount;
      const taxRate = movData.taxRate ?? settings.taxRate ?? 0;
      const taxAmount = taxable * (taxRate / 100);
      const total = taxable + taxAmount;
      const costOfGoods = movData.items.reduce((s, item) => s + (item.unitCost || 0) * item.quantity, 0);
      const profit = taxable - costOfGoods;
      const receiptNumber = getNextReceiptNumber();

      const movement = {
        id: `sale-${Date.now()}`,
        type: 'sale',
        items: movData.items,
        productId: movData.items[0]?.productId || null,
        productName: movData.items.length === 1
          ? movData.items[0].productName
          : `${movData.items.length} productos`,
        quantity: movData.items.reduce((s, item) => s + item.quantity, 0),
        unitPrice: movData.items[0]?.unitPrice || 0,
        unitCost: movData.items[0]?.unitCost || 0,
        subtotal,
        discountType: movData.discountType || 'percent',
        discountValue: dv,
        discount,
        taxRate,
        taxAmount,
        total,
        profit,
        customerName: movData.customerName || '',
        paymentMethod: movData.paymentMethod || 'cash',
        receiptNumber,
        note: movData.note || '',
        date: new Date().toISOString(),
      };

      updateMovements([movement, ...movements]);
      return { success: true, movement };
    }

    // ── LEGACY SINGLE-PRODUCT SALE or PURCHASE ──────────────────
    const product = products.find(p => p.id === movData.productId);
    if (!product) return { success: false, error: 'Product not found' };

    if (movData.type === 'sale') {
      if (product.stock < movData.quantity) {
        return { success: false, error: `Insufficient stock. Available: ${product.stock}` };
      }
      updateProducts(products.map(p =>
        p.id === movData.productId ? { ...p, stock: p.stock - movData.quantity } : p
      ));
    } else {
      updateProducts(products.map(p =>
        p.id === movData.productId ? { ...p, stock: p.stock + movData.quantity } : p
      ));
    }

    const movement = {
      id: `mov-${Date.now()}`,
      type: movData.type,
      productId: movData.productId,
      productName: product.name,
      quantity: movData.quantity,
      unitPrice: movData.type === 'sale' ? product.price : product.cost,
      unitCost: product.cost,
      total: movData.type === 'sale' ? product.price * movData.quantity : product.cost * movData.quantity,
      profit: movData.type === 'sale' ? (product.price - product.cost) * movData.quantity : 0,
      deductFromCash: movData.type === 'purchase' ? movData.deductFromCash !== false : undefined,
      note: movData.note || '',
      date: new Date().toISOString(),
    };
    updateMovements([movement, ...movements]);
    return { success: true, movement };
  }, [products, movements, settings, updateProducts, updateMovements]);

  return (
    <AppContext.Provider value={{
      products, movements, settings, caja, lang, setLang,
      darkMode, setDarkMode,
      activeTab, setActiveTab,
      salesSubTab, setSalesSubTab,
      sidebarOpen, setSidebarOpen,
      addProduct, updateProduct, deleteProduct, adjustStock, bulkAddProducts,
      addCategory, removeCategory,
      updateSettings, startFresh,
      registerMovement, handleRestore,
      downloadBackup, loadBackup,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
