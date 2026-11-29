// src/components/Sales.jsx
import { useState, useMemo } from 'react';
import {
  ShoppingCart, Package, Receipt, History, Search, Plus, Minus, Trash2,
  FileDown, CheckCircle2, AlertCircle, X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations, translateProductName, translateCategory, translateNote } from '../data/translations';
import { formatMoney, formatSecondaryMoney } from '../utils/storage';
import { downloadReceiptPDF } from '../utils/pdfExport';

function Toast({ message, type }) {
  return (
    <div className={`fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all ${
      type === 'success'
        ? 'bg-emerald-50 dark:bg-emerald-900/60 border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
        : 'bg-red-50 dark:bg-red-900/60 border-red-200 dark:border-red-700 text-red-800 dark:text-red-200'
    }`}>
      {type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
      {message}
    </div>
  );
}

export default function Sales() {
  const { products, movements, settings, registerMovement, lang, salesSubTab: subTab, setSalesSubTab: setSubTab } = useApp();
  const t = translations[lang];
  const sym = settings?.primaryCurrency?.symbol || '$';

  const [toast, setToast] = useState(null);

  // ── POS STATE ────────────────────────────────────────────
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState('');
  const [cart, setCart] = useState([]); // { productId, productName, unitPrice, unitCost, quantity, maxStock }
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState('');
  const [confirmedSale, setConfirmedSale] = useState(null);

  // ── RESTOCK STATE ────────────────────────────────────────
  const [restockForm, setRestockForm] = useState({
    productId: '',
    quantity: 1,
    note: '',
    deductFromCash: true,
  });

  // ── EXPENSE STATE ────────────────────────────────────────
  const [expenseForm, setExpenseForm] = useState({
    concept: '',
    amount: '',
    category: 'expCatGeneral',
  });

  // ── HISTORY STATE ────────────────────────────────────────
  const [historyFilter, setHistoryFilter] = useState('all');

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // ── POS DERIVED ──────────────────────────────────────────
  const posCategories = useMemo(() => {
    const set = new Set(products.map(p => p.category));
    return [...set].sort();
  }, [products]);

  const filteredPosProducts = useMemo(() => {
    const q = posSearch.toLowerCase();
    return products.filter(p => {
      const localized = translateProductName(p.name, lang).toLowerCase();
      const matchSearch = !q || p.name.toLowerCase().includes(q) || localized.includes(q) || p.sku.toLowerCase().includes(q);
      const matchCat = !posCategory || p.category === posCategory;
      return matchSearch && matchCat;
    });
  }, [products, posSearch, posCategory, lang]);

  const cartTotals = useMemo(() => {
    const subtotal = cart.reduce((s, item) => s + item.unitPrice * item.quantity, 0);
    const dv = parseFloat(discountValue) || 0;
    const discount = discountType === 'percent'
      ? subtotal * (Math.min(Math.max(dv, 0), 100) / 100)
      : Math.min(Math.max(dv, 0), subtotal);
    const taxable = Math.max(0, subtotal - discount);
    const taxRate = settings?.taxRate || 0;
    const taxAmount = taxable * (taxRate / 100);
    const total = taxable + taxAmount;
    const totalItems = cart.reduce((s, item) => s + item.quantity, 0);
    return { subtotal, discount, taxRate, taxAmount, total, totalItems };
  }, [cart, discountType, discountValue, settings?.taxRate]);

  // ── POS HANDLERS ─────────────────────────────────────────
  const addToCart = (product) => {
    if (product.stock <= 0) return;
    setCart(prev => {
      const existing = prev.find(it => it.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          showToast(`${t.stockLimitReached}: ${product.stock}`, 'error');
          return prev;
        }
        return prev.map(it =>
          it.productId === product.id ? { ...it, quantity: it.quantity + 1, maxStock: product.stock } : it
        );
      }
      return [...prev, {
        productId: product.id,
        productName: product.name,
        unitPrice: product.price,
        unitCost: product.cost,
        quantity: 1,
        maxStock: product.stock,
      }];
    });
  };

  const updateCartQty = (productId, delta) => {
    const liveProduct = products.find(p => p.id === productId);
    const maxStock = liveProduct ? liveProduct.stock : 0;
    setCart(prev => prev.flatMap(it => {
      if (it.productId !== productId) return [it];
      const nextQty = it.quantity + delta;
      if (nextQty <= 0) return [];
      if (nextQty > maxStock) {
        showToast(`${t.stockLimitReached}: ${maxStock}`, 'error');
        return [it];
      }
      return [{ ...it, quantity: nextQty, maxStock }];
    }));
  };

  const removeFromCart = (productId) => {
    setCart(prev => prev.filter(it => it.productId !== productId));
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;
    const localizedItems = cart.map(it => ({
      ...it,
      productName: translateProductName(it.productName, lang),
    }));
    const result = registerMovement({
      type: 'sale',
      items: localizedItems,
      customerName: customerName.trim(),
      paymentMethod,
      discountType,
      discountValue: parseFloat(discountValue) || 0,
      taxRate: settings?.taxRate || 0,
    });

    if (result.success) {
      setConfirmedSale(result.movement);
      setCart([]);
      setCustomerName('');
      setDiscountValue('');
      showToast(t.saleSuccessMsg, 'success');
    } else {
      showToast(result.error || t.insufficientStock, 'error');
    }
  };

  // ── RESTOCK HANDLER ──────────────────────────────────────
  const selectedRestockProduct = products.find(p => p.id === restockForm.productId);
  const restockPreviewTotal = selectedRestockProduct
    ? selectedRestockProduct.cost * Math.max(1, parseInt(restockForm.quantity, 10) || 0)
    : 0;

  const handleRestockSubmit = (e) => {
    e.preventDefault();
    const qty = parseInt(restockForm.quantity, 10);
    if (!restockForm.productId || !qty || qty < 1) return;

    const result = registerMovement({
      type: 'purchase',
      productId: restockForm.productId,
      quantity: qty,
      note: restockForm.note.trim(),
      deductFromCash: restockForm.deductFromCash,
    });

    if (result.success) {
      showToast(t.purchaseSuccessMsg, 'success');
      setRestockForm(f => ({ ...f, productId: '', quantity: 1, note: '' }));
    }
  };

  // ── EXPENSE HANDLER ──────────────────────────────────────
  const expenseCategories = [
    ['expCatGeneral', t.expCatGeneral],
    ['expCatSupplies', t.expCatSupplies],
    ['expCatLogistics', t.expCatLogistics],
    ['expCatUtilities', t.expCatUtilities],
    ['expCatMarketing', t.expCatMarketing],
    ['expCatOther', t.expCatOther],
  ];

  const handleExpenseSubmit = (e) => {
    e.preventDefault();
    const amount = parseFloat(expenseForm.amount);
    if (!expenseForm.concept.trim() || isNaN(amount) || amount <= 0) return;
    const catLabel = expenseCategories.find(([k]) => k === expenseForm.category)?.[1] || '';

    const result = registerMovement({
      type: 'expense',
      concept: expenseForm.concept.trim(),
      amount,
      category: catLabel,
    });

    if (result.success) {
      showToast(t.expenseSuccessMsg, 'success');
      setExpenseForm({ concept: '', amount: '', category: 'expCatGeneral' });
    }
  };

  // ── HISTORY DERIVED ──────────────────────────────────────
  const filteredMovements = useMemo(() => {
    return [...movements]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .filter(m => {
        if (historyFilter === 'all') return true;
        if (historyFilter === 'sales') return m.type === 'sale';
        if (historyFilter === 'purchases') return m.type === 'purchase';
        if (historyFilter === 'expenses') return m.type === 'expense';
        return true;
      });
  }, [movements, historyFilter]);

  const inputClass = "w-full text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition";
  const labelClass = "block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1";

  const paymentOptions = [
    ['cash', t.cash],
    ['transfer', t.transfer],
    ['card', t.card],
    ['crypto', t.crypto],
  ];

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t.salesTitle}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.salesSubtitle}</p>
        </div>

        <div className="flex flex-wrap bg-slate-100 dark:bg-slate-800 rounded-xl p-1 gap-1 border border-slate-200/70 dark:border-slate-700">
          {[
            { key: 'pos', label: t.posTab, icon: ShoppingCart },
            { key: 'restock', label: t.restockTab, icon: Package },
            { key: 'expense', label: t.expenseTab, icon: Receipt },
            { key: 'history', label: t.historyTab, icon: History },
          ].map(({ key, label, icon: Icon }) => {
            const active = subTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
                {key === 'pos' && cartTotals.totalItems > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                    {cartTotals.totalItems}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══════════════ TAB 1: MULTI-ITEM POS ═══════════════ */}
      {subTab === 'pos' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
          {/* Product Selector Grid */}
          <div className="xl:col-span-2 space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={posSearch}
                  onChange={e => setPosSearch(e.target.value)}
                  placeholder={t.searchProductsPlaceholder}
                  className="w-full text-sm pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <select
                value={posCategory}
                onChange={e => setPosCategory(e.target.value)}
                className="text-sm border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">{t.allCategories}</option>
                {posCategories.map(c => (
                  <option key={c} value={c}>{translateCategory(c, lang)}</option>
                ))}
              </select>
            </div>

            {filteredPosProducts.length === 0 ? (
              <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                {t.noProductsToSell}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {filteredPosProducts.map(product => {
                  const inCartItem = cart.find(it => it.productId === product.id);
                  const inCartQty = inCartItem?.quantity || 0;
                  const outOfStock = product.stock === 0;
                  const atMax = inCartQty >= product.stock;
                  const secRef = formatSecondaryMoney(product.price, settings);

                  return (
                    <div
                      key={product.id}
                      onClick={() => !outOfStock && !atMax && addToCart(product)}
                      className={`bg-white dark:bg-slate-800 rounded-xl border p-3.5 shadow-sm transition-all flex flex-col justify-between ${
                        outOfStock
                          ? 'border-slate-200 dark:border-slate-700/70 opacity-60 cursor-not-allowed'
                          : inCartQty > 0
                            ? 'border-indigo-400 dark:border-indigo-500 ring-1 ring-indigo-400/40 cursor-pointer hover:shadow-md'
                            : 'border-slate-200 dark:border-slate-700 cursor-pointer hover:border-indigo-300 dark:hover:border-indigo-600 hover:shadow-md'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <span className="text-[11px] font-mono text-slate-400">{product.sku}</span>
                          <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded-full ${
                            outOfStock
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400'
                              : product.stock <= product.minStock
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400'
                          }`}>
                            {outOfStock ? t.outOfStock : `${product.stock} ${t.units}`}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                          {translateProductName(product.name, lang)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {translateCategory(product.category, lang)}
                        </p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/60 flex items-end justify-between gap-2">
                        <div>
                          <p className="text-base font-bold text-indigo-600 dark:text-indigo-400 leading-none">
                            {formatMoney(product.price, settings)}
                          </p>
                          {secRef && <p className="text-[11px] text-slate-400 mt-0.5">{secRef}</p>}
                        </div>
                        <button
                          type="button"
                          disabled={outOfStock || atMax}
                          onClick={(e) => { e.stopPropagation(); addToCart(product); }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/40 hover:bg-indigo-600 hover:text-white text-indigo-700 dark:text-indigo-300 dark:hover:bg-indigo-600 text-xs font-semibold transition-colors disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {inCartQty > 0 ? `${t.inCart}: ${inCartQty}` : t.addToCart}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cart & Checkout Panel */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 sm:p-5 space-y-4 sticky top-20">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t.cartTitle} ({cartTotals.totalItems})
                </h3>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-medium text-red-500 hover:text-red-600 dark:text-red-400"
                >
                  {t.clearCart}
                </button>
              )}
            </div>

            {/* Cart Items */}
            {cart.length === 0 ? (
              <div className="py-8 text-center">
                <ShoppingCart className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{t.cartEmpty}</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{t.cartEmptyHint}</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {cart.map(item => {
                  const liveProd = products.find(p => p.id === item.productId);
                  const maxStock = liveProd ? liveProd.stock : item.maxStock;
                  return (
                    <div key={item.productId} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-700/40 border border-slate-200/60 dark:border-slate-700">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {translateProductName(item.productName, lang)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {formatMoney(item.unitPrice, settings)} × {item.quantity} = <span className="font-semibold text-slate-800 dark:text-slate-200">{formatMoney(item.unitPrice * item.quantity, settings)}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, -1)}
                          className="w-6 h-6 rounded flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-slate-800 dark:text-white">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={item.quantity >= maxStock}
                          onClick={() => updateCartQty(item.productId, 1)}
                          className="w-6 h-6 rounded flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          title={t.removeItem}
                          className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Checkout Fields */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-700">
              <div>
                <label className={labelClass}>{t.customerName}</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder={t.customerNamePlaceholder}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>{t.paymentMethod}</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {paymentOptions.map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaymentMethod(val)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                        paymentMethod === val
                          ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-400 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300'
                          : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-400">{t.discount}</label>
                  <div className="flex bg-slate-100 dark:bg-slate-700 rounded-md p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDiscountType('percent')}
                      className={`px-2 py-0.5 rounded font-semibold ${discountType === 'percent' ? 'bg-white dark:bg-slate-600 text-indigo-600 dark:text-indigo-300 shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType('fixed')}
                      className={`px-2 py-0.5 rounded font-semibold ${discountType === 'fixed' ? 'bg-white dark:bg-slate-600 text-indigo-600 dark:text-indigo-300 shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
                    >
                      {sym}
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={discountValue}
                  onChange={e => setDiscountValue(e.target.value)}
                  placeholder={discountType === 'percent' ? '0%' : `${sym}0.00`}
                  className={inputClass}
                />
              </div>
            </div>

            {/* Totals Summary */}
            <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg p-3 space-y-1.5 border border-slate-200/70 dark:border-slate-700">
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{t.subtotal}</span>
                <span className="font-medium text-slate-700 dark:text-slate-200">{formatMoney(cartTotals.subtotal, settings)}</span>
              </div>
              {cartTotals.discount > 0 && (
                <div className="flex justify-between text-xs text-red-600 dark:text-red-400">
                  <span>{t.discount}</span>
                  <span className="font-medium">-{formatMoney(cartTotals.discount, settings)}</span>
                </div>
              )}
              {cartTotals.taxRate > 0 && (
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{t.taxLabel} ({cartTotals.taxRate}%)</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200">{formatMoney(cartTotals.taxAmount, settings)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-1.5 border-t border-slate-200 dark:border-slate-600">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{t.totalLabel}</span>
                <div className="text-right">
                  <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{formatMoney(cartTotals.total, settings)}</p>
                  {formatSecondaryMoney(cartTotals.total, settings) && (
                    <p className="text-[11px] text-slate-400">≈ {formatSecondaryMoney(cartTotals.total, settings)}</p>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={handleCheckout}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-40 shadow-sm shadow-indigo-500/20"
            >
              {t.confirmSale}
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════ TAB 2: RESTOCK ═══════════════ */}
      {subTab === 'restock' && (
        <div className="max-w-lg bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">{t.registerMovement}</h3>
          <form onSubmit={handleRestockSubmit} className="space-y-4">
            <div>
              <label className={labelClass}>{t.product} *</label>
              <select
                required
                value={restockForm.productId}
                onChange={e => setRestockForm(f => ({ ...f, productId: e.target.value }))}
                className={inputClass}
              >
                <option value="">{t.selectProduct}</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>
                    {translateProductName(p.name, lang)} — {t.stockLabel} {p.stock}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>{t.quantity} *</label>
              <input
                type="number"
                min="1"
                required
                value={restockForm.quantity}
                onChange={e => setRestockForm(f => ({ ...f, quantity: e.target.value }))}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>{t.optionalNote}</label>
              <input
                type="text"
                value={restockForm.note}
                onChange={e => setRestockForm(f => ({ ...f, note: e.target.value }))}
                placeholder={t.notePlaceholder}
                className={inputClass}
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer py-1">
              <input
                type="checkbox"
                checked={restockForm.deductFromCash}
                onChange={e => setRestockForm(f => ({ ...f, deductFromCash: e.target.checked }))}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t.deductFromCashLabel}</span>
            </label>

            {selectedRestockProduct && (
              <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg p-3 flex justify-between items-center border border-slate-200/70 dark:border-slate-700">
                <span className="text-xs text-slate-500 dark:text-slate-400">{t.totalCalc}</span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">{formatMoney(restockPreviewTotal, settings)}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!restockForm.productId}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors disabled:opacity-40"
            >
              {t.registerBtn}
            </button>
          </form>
        </div>
      )}

      {/* ═══════════════ TAB 3: OPERATING EXPENSE ═══════════════ */}
      {subTab === 'expense' && (
        <div className="max-w-lg bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">{t.expenseTab}</h3>
          <form onSubmit={handleExpenseSubmit} className="space-y-4">
            <div>
              <label className={labelClass}>{t.expenseConcept} *</label>
              <input
                type="text"
                required
                value={expenseForm.concept}
                onChange={e => setExpenseForm(f => ({ ...f, concept: e.target.value }))}
                placeholder={t.expenseConceptPlaceholder}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t.expenseAmount} ({sym}) *</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={expenseForm.amount}
                  onChange={e => setExpenseForm(f => ({ ...f, amount: e.target.value }))}
                  placeholder="0.00"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>{t.expenseCategory}</label>
                <select
                  value={expenseForm.category}
                  onChange={e => setExpenseForm(f => ({ ...f, category: e.target.value }))}
                  className={inputClass}
                >
                  {expenseCategories.map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={!expenseForm.concept.trim() || !expenseForm.amount}
              className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors disabled:opacity-40"
            >
              {t.registerBtn}
            </button>
          </form>
        </div>
      )}

      {/* ═══════════════ TAB 4: MOVEMENT HISTORY ═══════════════ */}
      {subTab === 'history' && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.movementHistory}</h3>
            <div className="flex flex-wrap items-center bg-slate-100 dark:bg-slate-700 rounded-lg p-0.5 gap-0.5 text-xs">
              {[
                ['all', t.filterAll],
                ['sales', t.filterSales],
                ['purchases', t.filterPurchases],
                ['expenses', t.filterExpenses],
              ].map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setHistoryFilter(val)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                    historyFilter === val
                      ? 'bg-white dark:bg-slate-600 text-slate-800 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
                  {[t.dateTime, t.type, t.product, t.quantity, t.unitPrice, t.total, t.profit, t.note, t.actions].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-slate-500 dark:text-slate-400 px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {filteredMovements.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-10 text-sm text-slate-500 dark:text-slate-400">{t.noHistory}</td></tr>
                ) : filteredMovements.map(m => {
                  const isSale = m.type === 'sale';
                  const isExpense = m.type === 'expense';
                  const displayName = m.items && m.items.length > 1
                    ? `${m.items.length} ${t.multipleProducts}`
                    : translateProductName(m.productName, lang);

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/20 transition-colors">
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        <div>{new Date(m.date).toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                        <div className="text-slate-400">{new Date(m.date).toLocaleTimeString(lang === 'es' ? 'es-ES' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isSale ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400">{t.saleLabel}</span>
                        ) : isExpense ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-400">{t.expenseLabel}</span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">{t.purchaseLabel}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap max-w-[200px]">
                        <p className="font-medium text-slate-800 dark:text-slate-200 truncate">{displayName}</p>
                        {m.customerName && (
                          <p className="text-[11px] text-slate-400 truncate">{m.customerName}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-slate-600 dark:text-slate-300">{m.quantity}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">{formatMoney(m.unitPrice, settings)}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">{formatMoney(m.total, settings)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {m.profit > 0
                          ? <span className="text-emerald-600 dark:text-emerald-400 font-medium">{formatMoney(m.profit, settings)}</span>
                          : <span className="text-slate-400">—</span>
                        }
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-[160px] truncate">
                        {translateNote(m.note, lang) || '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isSale ? (
                          <button
                            type="button"
                            onClick={() => downloadReceiptPDF({
                              ...m,
                              productName: translateProductName(m.productName, lang),
                              receiptNumber: m.receiptNumber || m.id.replace(/\D/g, '').slice(-4) || '0001',
                            }, settings, lang)}
                            title={t.downloadReceipt}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800 transition-colors"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            {t.receiptBtn}
                          </button>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════ CONFIRMED SALE RECEIPT MODAL ═══════════════ */}
      {confirmedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm p-6 relative">
            <button
              onClick={() => setConfirmedSale(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/40 rounded-full flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white text-center">{t.saleConfirmedTitle}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-0.5">
              {t.receiptNumberLabel} #{String(confirmedSale.receiptNumber || 0).padStart(4, '0')}
            </p>

            <div className="my-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/70 dark:border-slate-700 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{t.totalLabel}</p>
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {formatMoney(confirmedSale.total, settings)}
              </p>
              {formatSecondaryMoney(confirmedSale.total, settings) && (
                <p className="text-xs text-slate-400 mt-0.5">
                  ≈ {formatSecondaryMoney(confirmedSale.total, settings)}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => downloadReceiptPDF(confirmedSale, settings, lang)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
              >
                <FileDown className="w-4 h-4" />
                {t.downloadReceipt}
              </button>
              <button
                type="button"
                onClick={() => setConfirmedSale(null)}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                {t.closeAndNew}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  );
}
