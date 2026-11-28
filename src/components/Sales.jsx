// src/components/Sales.jsx
import { useState, useMemo } from 'react';
import { ShoppingCart, Package, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations, translateProductName, translateNote } from '../data/translations';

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
  const { products, movements, registerMovement, lang } = useApp();
  const t = translations[lang];

  const [form, setForm] = useState({ type: 'sale', productId: '', quantity: 1, note: '' });
  const [toast, setToast] = useState(null);
  const [filter, setFilter] = useState('all');
  const [submitting, setSubmitting] = useState(false);

  const selectedProduct = products.find(p => p.id === form.productId);

  const preview = useMemo(() => {
    if (!selectedProduct || !form.quantity || form.quantity < 1) return null;
    const qty = parseInt(form.quantity, 10);
    if (form.type === 'sale') {
      return {
        total: selectedProduct.price * qty,
        profit: (selectedProduct.price - selectedProduct.cost) * qty,
      };
    } else {
      return {
        total: selectedProduct.cost * qty,
        profit: 0,
      };
    }
  }, [selectedProduct, form.quantity, form.type]);

  const showToast = (message, type) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.productId) return;
    const qty = parseInt(form.quantity, 10);
    if (!qty || qty < 1) return;

    setSubmitting(true);
    setTimeout(() => {
      const result = registerMovement({
        type: form.type,
        productId: form.productId,
        quantity: qty,
        note: form.note,
      });

      if (result.success) {
        showToast(
          form.type === 'sale' ? t.saleSuccessMsg : t.purchaseSuccessMsg,
          'success'
        );
        setForm(f => ({ ...f, productId: '', quantity: 1, note: '' }));
      } else {
        showToast(
          `${t.insufficientStock} ${selectedProduct?.stock ?? 0}`,
          'error'
        );
      }
      setSubmitting(false);
    }, 250);
  };

  const filteredMovements = useMemo(() => {
    return [...movements]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .filter(m => {
        if (filter === 'all') return true;
        if (filter === 'sales') return m.type === 'sale';
        if (filter === 'purchases') return m.type === 'purchase';
        return true;
      });
  }, [movements, filter]);

  const inputClass = "w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition";
  const labelClass = "block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5";

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t.salesTitle}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t.salesSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Form */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">{t.registerMovement}</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Type */}
            <div>
              <label className={labelClass}>{t.movementType}</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, type: 'sale' }))}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                    form.type === 'sale'
                      ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                      : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4 flex-shrink-0" />
                  <span className="text-xs">{t.sale}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, type: 'purchase' }))}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                    form.type === 'purchase'
                      ? 'bg-emerald-50 dark:bg-emerald-900/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                      : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600'
                  }`}
                >
                  <Package className="w-4 h-4 flex-shrink-0" />
                  <span className="text-xs">{t.purchase}</span>
                </button>
              </div>
            </div>

            {/* Product */}
            <div>
              <label className={labelClass}>{t.product} *</label>
              <select
                required
                value={form.productId}
                onChange={e => setForm(f => ({ ...f, productId: e.target.value }))}
                className={inputClass}
              >
                <option value="">{t.selectProduct}</option>
                {products
                  .filter(p => form.type === 'purchase' || p.stock > 0)
                  .map(p => (
                    <option key={p.id} value={p.id}>
                      {translateProductName(p.name, lang)} — {t.stockLabel} {p.stock}
                    </option>
                  ))}
              </select>
            </div>

            {/* Quantity */}
            <div>
              <label className={labelClass}>{t.quantity} *</label>
              <input
                type="number"
                min="1"
                max={form.type === 'sale' && selectedProduct ? selectedProduct.stock : 9999}
                required
                value={form.quantity}
                onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                className={inputClass}
              />
              {form.type === 'sale' && selectedProduct && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t.availableLabel} <span className="font-medium text-slate-700 dark:text-slate-200">{selectedProduct.stock} {selectedProduct.stock === 1 ? t.unit : t.units}</span>
                </p>
              )}
            </div>

            {/* Note */}
            <div>
              <label className={labelClass}>{t.optionalNote}</label>
              <input
                type="text"
                value={form.note}
                onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                placeholder={t.notePlaceholder}
                className={inputClass}
              />
            </div>

            {/* Preview */}
            {preview && (
              <div className="bg-slate-50 dark:bg-slate-700/50 border border-slate-200/70 dark:border-slate-600/50 rounded-lg p-3 space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{t.totalCalc}</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">${preview.total.toFixed(2)}</span>
                </div>
                {form.type === 'sale' && (
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500 dark:text-slate-400">{t.profitCalc}</span>
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">${preview.profit.toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={!form.productId || submitting}
              className={`w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                form.type === 'sale'
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {submitting ? t.saving : t.registerBtn}
            </button>
          </form>
        </div>

        {/* History */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.movementHistory}</h3>
            <div className="flex items-center bg-slate-100 dark:bg-slate-700 rounded-lg p-0.5 gap-0.5 text-xs">
              {[
                ['all', t.filterAll],
                ['sales', t.filterSales],
                ['purchases', t.filterPurchases],
              ].map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setFilter(val)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                    filter === val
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
                  {[t.dateTime, t.type, t.product, t.quantity, t.unitPrice, t.total, t.profit, t.note].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-slate-500 dark:text-slate-400 px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {filteredMovements.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-10 text-sm text-slate-500 dark:text-slate-400">{t.noHistory}</td></tr>
                ) : filteredMovements.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/20 transition-colors">
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      <div>{new Date(m.date).toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                      <div className="text-slate-400">{new Date(m.date).toLocaleTimeString(lang === 'es' ? 'es-ES' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {m.type === 'sale'
                        ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400">{t.saleLabel}</span>
                        : <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">{t.purchaseLabel}</span>
                      }
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap max-w-[180px] truncate">
                      {translateProductName(m.productName, lang)}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600 dark:text-slate-300">{m.quantity}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">${m.unitPrice.toFixed(2)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">${m.total.toFixed(2)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {m.profit > 0
                        ? <span className="text-emerald-600 dark:text-emerald-400 font-medium">${m.profit.toFixed(2)}</span>
                        : <span className="text-slate-400">—</span>
                      }
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-[160px] truncate">
                      {translateNote(m.note, lang) || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  );
}
