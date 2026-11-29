// src/components/Inventory.jsx
import { useState, useMemo, useRef } from 'react';
import {
  Search, Edit2, Trash2, Plus, Minus, FileSpreadsheet, Upload,
  CheckCircle2, AlertCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations, translateCategory, translateProductName } from '../data/translations';
import { getProductStatus, calcMargin, formatMoney, formatSecondaryMoney } from '../utils/storage';
import { downloadInventoryTemplate, importProductsFromExcel } from '../utils/excelImport';
import ProductModal from './ProductModal';

function StatusBadge({ status, t }) {
  if (status === 'out') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400">{t.outOfStock}</span>;
  if (status === 'low') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">{t.lowStock}</span>;
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">{t.available}</span>;
}

function DeleteConfirm({ productName, onConfirm, onCancel, t }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm p-6">
        <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-xl flex items-center justify-center mb-4 mx-auto">
          <Trash2 className="w-5 h-5 text-red-600 dark:text-red-400" />
        </div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white text-center mb-1">{t.confirmDelete}</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-6">
          <strong>{productName}</strong> — {t.confirmDeleteMsg}
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">{t.cancel}</button>
          <button onClick={onConfirm} className="flex-1 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors">{t.delete}</button>
        </div>
      </div>
    </div>
  );
}

export default function Inventory() {
  const { products, settings, deleteProduct, adjustStock, bulkAddProducts, lang } = useApp();
  const t = translations[lang];

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalProduct, setModalProduct] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);
  const importInputRef = useRef(null);

  const categories = useMemo(() => {
    const set = new Set([...(settings?.categories || []), ...products.map(p => p.category)]);
    return [...set].sort();
  }, [products, settings?.categories]);

  const filtered = useMemo(() => {
    return products.filter(p => {
      const q = search.toLowerCase();
      const localizedName = translateProductName(p.name, lang).toLowerCase();
      const matchSearch = !q || p.name.toLowerCase().includes(q) || localizedName.includes(q) || p.sku.toLowerCase().includes(q);
      const matchCat = !categoryFilter || p.category === categoryFilter;
      const status = getProductStatus(p);
      const matchStatus = !statusFilter ||
        (statusFilter === 'ok' && status === 'ok') ||
        (statusFilter === 'low' && status === 'low') ||
        (statusFilter === 'out' && status === 'out');
      return matchSearch && matchCat && matchStatus;
    });
  }, [products, search, categoryFilter, statusFilter, lang]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { imported, errors } = await importProductsFromExcel(file);
      if (imported.length > 0) {
        bulkAddProducts(imported);
        const skippedNote = errors > 0 ? ` (${errors} ${t.importSkipped})` : '';
        showToast(`${imported.length} ${t.importSuccess}${skippedNote}`, 'success');
      } else {
        showToast(`${t.importErrorMsg}${errors > 0 ? ` (${errors} ${t.importSkipped})` : ''}`, 'error');
      }
    } catch (_err) {
      showToast(t.importErrorMsg, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const selectClass = "text-sm border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition";

  return (
    <div className="p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t.inventoryTitle}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.inventorySubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadInventoryTemplate(lang)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm font-medium transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {t.downloadTemplate}
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm font-medium transition-colors"
          >
            <Upload className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            {t.importExcel}
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportExcel}
            className="hidden"
          />
          <button
            onClick={() => { setModalProduct(null); setShowModal(true); }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-medium rounded-lg transition-colors shadow-sm shadow-indigo-500/20"
          >
            <Plus className="w-4 h-4" />
            {t.addProduct}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full text-sm pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
          />
        </div>
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className={selectClass}>
          <option value="">{t.allCategories}</option>
          {categories.map(c => <option key={c} value={c}>{translateCategory(c, lang)}</option>)}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={selectClass}>
          <option value="">{t.allStatus}</option>
          <option value="ok">{t.available}</option>
          <option value="low">{t.lowStock}</option>
          <option value="out">{t.outOfStock}</option>
        </select>
      </div>

      {/* Count */}
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
        {filtered.length} {t.of} {products.length} {t.productsCountLabel}
      </p>

      {/* Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
                {[t.sku, t.name, t.category, t.cost, t.salePrice, t.margin, t.stock, t.minStock, t.status, t.actions].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-slate-500 dark:text-slate-400 px-4 py-3 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-10 text-sm text-slate-500 dark:text-slate-400">{t.noProducts}</td>
                </tr>
              ) : filtered.map(p => {
                const margin = calcMargin(p.cost, p.price);
                const status = getProductStatus(p);
                const secPrice = formatSecondaryMoney(p.price, settings);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/20 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{p.sku}</td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {translateProductName(p.name, lang)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-xs font-medium">
                        {translateCategory(p.category, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">{formatMoney(p.cost, settings)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{formatMoney(p.price, settings)}</p>
                      {secPrice && <p className="text-[11px] text-slate-400">{secPrice}</p>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`text-xs font-semibold ${margin >= 30 ? 'text-emerald-600 dark:text-emerald-400' : margin >= 15 ? 'text-amber-600 dark:text-amber-400' : 'text-red-500 dark:text-red-400'}`}>
                        {margin}%
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button onClick={() => adjustStock(p.id, -1)} className="w-6 h-6 rounded flex items-center justify-center bg-slate-100 dark:bg-slate-700 hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 transition-colors">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className={`font-semibold text-sm w-8 text-center ${status === 'out' ? 'text-red-600 dark:text-red-400' : status === 'low' ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-slate-200'}`}>
                          {p.stock}
                        </span>
                        <button onClick={() => adjustStock(p.id, 1)} className="w-6 h-6 rounded flex items-center justify-center bg-slate-100 dark:bg-slate-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-center">{p.minStock}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={status} t={t} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => { setModalProduct(p); setShowModal(true); }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                          title={t.edit}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                          title={t.delete}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      {showModal && (
        <ProductModal
          product={modalProduct}
          onClose={() => { setShowModal(false); setModalProduct(null); }}
        />
      )}
      {deleteTarget && (
        <DeleteConfirm
          productName={translateProductName(deleteTarget.name, lang)}
          t={t}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => { deleteProduct(deleteTarget.id); setDeleteTarget(null); }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
          toast.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-900/60 border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
            : 'bg-red-50 dark:bg-red-900/60 border-red-200 dark:border-red-700 text-red-800 dark:text-red-200'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.message}
        </div>
      )}
    </div>
  );
}
