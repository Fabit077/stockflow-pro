// src/components/ProductModal.jsx
import { useState, useEffect, useMemo } from 'react';
import { X, Wand2, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations, translateCategory } from '../data/translations';
import { generateSKU } from '../utils/storage';

const emptyForm = {
  sku: '', name: '', category: 'Electrónica',
  cost: '', price: '', stock: '', minStock: '',
};

export default function ProductModal({ product, onClose }) {
  const { products, settings, addProduct, updateProduct, addCategory, lang } = useApp();
  const t = translations[lang];
  const isEdit = !!product;
  const sym = settings?.primaryCurrency?.symbol || '$';

  const availableCategories = useMemo(() => {
    const base = settings?.categories || [];
    const set = new Set(base);
    if (product?.category) set.add(product.category);
    if (set.size === 0) set.add('Otros');
    return [...set];
  }, [settings?.categories, product]);

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');

  useEffect(() => {
    if (product) {
      setForm({
        sku: product.sku,
        name: product.name,
        category: product.category,
        cost: String(product.cost),
        price: String(product.price),
        stock: String(product.stock),
        minStock: String(product.minStock),
      });
    } else {
      setForm({
        ...emptyForm,
        category: availableCategories[0] || 'Otros',
      });
    }
    setErrors({});
    setShowNewCat(false);
    setNewCatInput('');
  }, [product]); // eslint-disable-line react-hooks/exhaustive-deps

  const margin = form.cost !== '' && form.price !== '' && parseFloat(form.price) > 0
    ? Math.round(((parseFloat(form.price) - parseFloat(form.cost)) / parseFloat(form.price)) * 100)
    : 0;

  function validate() {
    const e = {};
    if (isEdit && !form.sku.trim()) e.sku = t.requiredField;
    if (!form.name.trim()) e.name = t.requiredField;
    if (form.cost === '' || isNaN(parseFloat(form.cost)) || parseFloat(form.cost) < 0) e.cost = t.requiredField;
    if (form.price === '' || isNaN(parseFloat(form.price)) || parseFloat(form.price) < 0) e.price = t.requiredField;
    if (!e.cost && !e.price && parseFloat(form.price) <= parseFloat(form.cost)) e.price = t.priceMustBeHigher;
    if (form.stock === '' || isNaN(parseInt(form.stock, 10)) || parseInt(form.stock, 10) < 0) e.stock = t.requiredField;
    if (form.minStock === '' || isNaN(parseInt(form.minStock, 10)) || parseInt(form.minStock, 10) < 0) e.minStock = t.requiredField;
    return e;
  }

  function handleGenerateSKU() {
    const sku = generateSKU(form.category, products);
    setForm(f => ({ ...f, sku }));
    setErrors(e => ({ ...e, sku: undefined }));
  }

  function handleCreateCategory() {
    const trimmed = newCatInput.trim();
    if (!trimmed) return;
    addCategory(trimmed);
    setForm(f => ({ ...f, category: trimmed }));
    setNewCatInput('');
    setShowNewCat(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setSaving(true);
    setTimeout(() => {
      const finalSku = form.sku.trim() || generateSKU(form.category, products);
      const data = {
        sku: finalSku,
        name: form.name.trim(),
        category: form.category,
        cost: parseFloat(form.cost),
        price: parseFloat(form.price),
        stock: parseInt(form.stock, 10),
        minStock: parseInt(form.minStock, 10),
      };
      if (isEdit) {
        updateProduct(product.id, data);
      } else {
        addProduct(data);
      }
      setSaving(false);
      onClose();
    }, 250);
  }

  const inputClass = "w-full text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition";
  const errorClass = "text-xs text-red-500 mt-1";
  const labelClass = "block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {isEdit ? t.editProduct : t.newProduct}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* SKU + Name */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t.productSKU}{isEdit ? ' *' : ''}
                </label>
                <button
                  type="button"
                  onClick={handleGenerateSKU}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Wand2 className="w-3 h-3" />
                  {t.generateSKU}
                </button>
              </div>
              <input
                className={`${inputClass} ${errors.sku ? 'border-red-400 focus:ring-red-400' : ''}`}
                value={form.sku}
                onChange={e => setForm(f => ({ ...f, sku: e.target.value }))}
                placeholder={isEdit ? 'ELEC-001' : t.skuAutoPlaceholder}
              />
              {errors.sku && <p className={errorClass}>{errors.sku}</p>}
            </div>
            <div className="sm:col-span-3">
              <label className={labelClass}>{t.productName} *</label>
              <input
                className={`${inputClass} ${errors.name ? 'border-red-400 focus:ring-red-400' : ''}`}
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder={t.productNamePlaceholder}
              />
              {errors.name && <p className={errorClass}>{errors.name}</p>}
            </div>
          </div>

          {/* Category + inline creator */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">{t.productCategory} *</label>
              <button
                type="button"
                onClick={() => setShowNewCat(v => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <Plus className="w-3 h-3" />
                {t.addCategoryInline}
              </button>
            </div>
            <select
              className={inputClass}
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
            >
              {availableCategories.map(c => (
                <option key={c} value={c}>{translateCategory(c, lang)}</option>
              ))}
            </select>

            {showNewCat && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newCatInput}
                  onChange={e => setNewCatInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleCreateCategory(); } }}
                  placeholder={t.newCategoryPlaceholder}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleCreateCategory}
                  className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium whitespace-nowrap"
                >
                  {t.addCategoryBtn}
                </button>
              </div>
            )}
          </div>

          {/* Cost + Price + Margin */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>{t.cost} ({sym}) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className={`${inputClass} ${errors.cost ? 'border-red-400 focus:ring-red-400' : ''}`}
                value={form.cost}
                onChange={e => setForm(f => ({ ...f, cost: e.target.value }))}
                placeholder="0.00"
              />
              {errors.cost && <p className={errorClass}>{errors.cost}</p>}
            </div>
            <div>
              <label className={labelClass}>{t.salePrice} ({sym}) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className={`${inputClass} ${errors.price ? 'border-red-400 focus:ring-red-400' : ''}`}
                value={form.price}
                onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                placeholder="0.00"
              />
              {errors.price && <p className={errorClass}>{errors.price}</p>}
            </div>
            <div>
              <label className={labelClass}>{t.margin}</label>
              <div className={`w-full text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 font-semibold ${margin >= 30 ? 'text-emerald-600 dark:text-emerald-400' : margin >= 15 ? 'text-amber-600 dark:text-amber-400' : 'text-red-500 dark:text-red-400'}`}>
                {margin}%
              </div>
            </div>
          </div>

          {/* Stock + Min Stock */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t.productStock} *</label>
              <input
                type="number"
                min="0"
                className={`${inputClass} ${errors.stock ? 'border-red-400 focus:ring-red-400' : ''}`}
                value={form.stock}
                onChange={e => setForm(f => ({ ...f, stock: e.target.value }))}
                placeholder="0"
              />
              {errors.stock && <p className={errorClass}>{errors.stock}</p>}
            </div>
            <div>
              <label className={labelClass}>{t.productMinStock} *</label>
              <input
                type="number"
                min="0"
                className={`${inputClass} ${errors.minStock ? 'border-red-400 focus:ring-red-400' : ''}`}
                value={form.minStock}
                onChange={e => setForm(f => ({ ...f, minStock: e.target.value }))}
                placeholder="5"
              />
              {errors.minStock && <p className={errorClass}>{errors.minStock}</p>}
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {saving ? t.saving : (isEdit ? t.updateProductBtn : t.addProductBtn)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
