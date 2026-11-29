// src/components/Settings.jsx
import { useState, useRef, useEffect, useMemo } from 'react';
import {
  Building2, Coins, Tags, Database, Plus, X, Download, Upload,
  RefreshCw, Sparkles, CheckCircle2, AlertCircle, Save
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations, translateCategory, translateBusinessSubtitle } from '../data/translations';
import StartFreshWizard from './StartFreshWizard';

const PRIMARY_CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'USD $' },
  { code: 'EUR', symbol: '€', label: 'EUR €' },
  { code: 'MXN', symbol: 'MX$', label: 'MXN $' },
  { code: 'COP', symbol: 'COP$', label: 'COP $' },
];

export default function Settings() {
  const {
    settings, updateSettings, addCategory, removeCategory,
    handleRestore, downloadBackup, loadBackup, lang, setActiveTab,
  } = useApp();
  const t = translations[lang];

  const [formState, setFormState] = useState(() => ({
    businessName: settings.businessName || '',
    businessSubtitle: settings.businessSubtitle || '',
    businessPhone: settings.businessPhone || '',
    capitalInicial: String(settings.capitalInicial ?? 0),
    primaryCode: settings.primaryCurrency?.code || 'USD',
    secEnabled: !!settings.secondaryCurrency?.enabled,
    secCode: settings.secondaryCurrency?.code || 'VES',
    secSymbol: settings.secondaryCurrency?.symbol || 'Bs.',
    secRate: String(settings.secondaryCurrency?.rate ?? 36.5),
    taxRate: String(settings.taxRate ?? 0),
  }));

  const [newCategory, setNewCategory] = useState('');
  const [showWizard, setShowWizard] = useState(false);
  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);

  // Sync only when external actions change business/currency settings (NOT category edits)
  useEffect(() => {
    setFormState({
      businessName: settings.businessName || '',
      businessSubtitle: settings.businessSubtitle || '',
      businessPhone: settings.businessPhone || '',
      capitalInicial: String(settings.capitalInicial ?? 0),
      primaryCode: settings.primaryCurrency?.code || 'USD',
      secEnabled: !!settings.secondaryCurrency?.enabled,
      secCode: settings.secondaryCurrency?.code || 'VES',
      secSymbol: settings.secondaryCurrency?.symbol || 'Bs.',
      secRate: String(settings.secondaryCurrency?.rate ?? 36.5),
      taxRate: String(settings.taxRate ?? 0),
    });
  }, [
    settings.businessName,
    settings.businessSubtitle,
    settings.businessPhone,
    settings.capitalInicial,
    settings.primaryCurrency?.code,
    settings.secondaryCurrency?.enabled,
    settings.secondaryCurrency?.code,
    settings.secondaryCurrency?.symbol,
    settings.secondaryCurrency?.rate,
    settings.taxRate,
  ]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      formState.businessName !== (settings.businessName || '') ||
      formState.businessSubtitle !== (settings.businessSubtitle || '') ||
      formState.businessPhone !== (settings.businessPhone || '') ||
      formState.capitalInicial !== String(settings.capitalInicial ?? 0) ||
      formState.primaryCode !== (settings.primaryCurrency?.code || 'USD') ||
      formState.secEnabled !== !!settings.secondaryCurrency?.enabled ||
      formState.secCode !== (settings.secondaryCurrency?.code || 'VES') ||
      formState.secSymbol !== (settings.secondaryCurrency?.symbol || 'Bs.') ||
      formState.secRate !== String(settings.secondaryCurrency?.rate ?? 36.5) ||
      formState.taxRate !== String(settings.taxRate ?? 0)
    );
  }, [formState, settings]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleSaveAll = (e) => {
    e.preventDefault();
    const cap = parseFloat(formState.capitalInicial);
    const selectedPrimary = PRIMARY_CURRENCIES.find(c => c.code === formState.primaryCode) || PRIMARY_CURRENCIES[0];
    const rate = parseFloat(formState.secRate);
    const tax = parseFloat(formState.taxRate);

    updateSettings({
      businessName: formState.businessName.trim() || 'StockFlow Pro',
      businessSubtitle: formState.businessSubtitle.trim(),
      businessPhone: formState.businessPhone.trim(),
      capitalInicial: isNaN(cap) || cap < 0 ? 0 : cap,
      primaryCurrency: selectedPrimary,
      secondaryCurrency: {
        enabled: formState.secEnabled,
        code: formState.secCode.trim() || 'VES',
        symbol: formState.secSymbol.trim() || 'Bs.',
        label: `${formState.secSymbol.trim() || 'Bs.'} / ${formState.secCode.trim() || 'VES'}`,
        rate: isNaN(rate) || rate <= 0 ? 1 : rate,
      },
      taxRate: isNaN(tax) || tax < 0 ? 0 : Math.min(tax, 100),
    });
    showToast(t.changesSavedMsg, 'success');
  };

  const handleAddCategory = (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    const ok = addCategory(newCategory);
    if (ok) {
      setNewCategory('');
      showToast(t.changesSavedMsg, 'success');
    }
  };

  const handleBackupUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await loadBackup(file);
      showToast(t.backupLoadedMsg, 'success');
    } catch (_err) {
      showToast(t.backupErrorMsg, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const cardClass = "bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-5";
  const inputClass = "w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition";
  const labelClass = "block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5";

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header + Unified Save Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t.settingsTitle}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.settingsSubtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          {hasUnsavedChanges && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              {t.unsavedChanges}
            </span>
          )}
          <button
            type="submit"
            form="settings-main-form"
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all shadow-sm ${
              hasUnsavedChanges
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/25 ring-2 ring-indigo-500/30'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20'
            }`}
          >
            <Save className="w-4 h-4" />
            {t.saveSettingsBtn}
          </button>
        </div>
      </div>

      {/* Unified Form for Business Profile + Currency & Taxes */}
      <form id="settings-main-form" onSubmit={handleSaveAll} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Business Profile */}
        <div className={`${cardClass} space-y-4`}>
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-700">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.businessProfile}</h3>
          </div>

          <div>
            <label className={labelClass}>{t.businessNameLabel}</label>
            <input
              type="text"
              value={formState.businessName}
              onChange={e => setFormState(f => ({ ...f, businessName: e.target.value }))}
              placeholder={t.businessNamePlaceholder}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t.businessSubtitleLabel}</label>
              <input
                type="text"
                value={
                  formState.businessSubtitle === 'Gestión Inteligente' || formState.businessSubtitle === 'Smart Management'
                    ? translateBusinessSubtitle(formState.businessSubtitle, lang)
                    : formState.businessSubtitle
                }
                onChange={e => setFormState(f => ({ ...f, businessSubtitle: e.target.value }))}
                placeholder={t.businessSubtitlePlaceholder}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t.businessPhoneLabel}</label>
              <input
                type="text"
                value={formState.businessPhone}
                onChange={e => setFormState(f => ({ ...f, businessPhone: e.target.value }))}
                placeholder={t.businessPhonePlaceholder}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>{t.capitalInicialSettingsLabel}</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={formState.capitalInicial}
              onChange={e => setFormState(f => ({ ...f, capitalInicial: e.target.value }))}
              className={inputClass}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.capitalInicialHint}</p>
          </div>
        </div>

        {/* 2. Currency & Taxes */}
        <div className={`${cardClass} space-y-4`}>
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-700">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.currencyTaxes}</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t.primaryCurrencyLabel}</label>
              <select
                value={formState.primaryCode}
                onChange={e => setFormState(f => ({ ...f, primaryCode: e.target.value }))}
                className={inputClass}
              >
                {PRIMARY_CURRENCIES.map(c => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>{t.taxRateLabel}</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={formState.taxRate}
                onChange={e => setFormState(f => ({ ...f, taxRate: e.target.value }))}
                className={inputClass}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.taxRateHint}</p>
            </div>
          </div>

          {/* Secondary currency */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-700/40 border border-slate-200/70 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{t.secondaryCurrencyLabel}</span>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.secEnabled}
                  onChange={e => setFormState(f => ({ ...f, secEnabled: e.target.checked }))}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-600 dark:text-slate-300">{t.secondaryCurrencyEnabled}</span>
              </label>
            </div>

            {formState.secEnabled && (
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className={labelClass}>{t.secCurrencyCode}</label>
                  <input
                    type="text"
                    value={formState.secCode}
                    onChange={e => setFormState(f => ({ ...f, secCode: e.target.value }))}
                    placeholder="VES"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t.secCurrencySymbol}</label>
                  <input
                    type="text"
                    value={formState.secSymbol}
                    onChange={e => setFormState(f => ({ ...f, secSymbol: e.target.value }))}
                    placeholder="Bs."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t.secCurrencyRate}</label>
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={formState.secRate}
                    onChange={e => setFormState(f => ({ ...f, secRate: e.target.value }))}
                    className={inputClass}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </form>

      {/* Independent Sections: Categories & Data Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 3. Categories Manager */}
        <div className={`${cardClass} space-y-4`}>
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-700">
            <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Tags className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.categoryManagerTitle}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.categoryManagerDesc}</p>
            </div>
          </div>

          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCategory}
              onChange={e => setNewCategory(e.target.value)}
              placeholder={t.addCategoryPlaceholder}
              className={inputClass}
            />
            <button
              type="submit"
              disabled={!newCategory.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {t.addCategoryBtn}
            </button>
          </form>

          {settings.categories.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">{t.noCategoriesMsg}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {settings.categories.map(cat => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-600"
                >
                  {translateCategory(cat, lang)}
                  <button
                    type="button"
                    onClick={() => removeCategory(cat)}
                    title={t.delete}
                    className="text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 4. Data & Workspace Management */}
        <div className={`${cardClass} space-y-4`}>
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-700">
            <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.dataManagement}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.dataManagementDesc}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-900/20 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40 text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                <Sparkles className="w-4 h-4" />
                {t.startFreshBtn}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{t.startFreshDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm(t.restoreDemoConfirm)) {
                  handleRestore();
                  showToast(t.changesSavedMsg, 'success');
                }
              }}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                <RefreshCw className="w-4 h-4" />
                {t.restoreDemoBtn}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{t.restoreDemoDesc}</p>
            </button>

            <button
              type="button"
              onClick={downloadBackup}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-900/20 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                <Download className="w-4 h-4" />
                {t.backupDownloadBtn}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{t.backupDownloadDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                <Upload className="w-4 h-4" />
                {t.backupUploadBtn}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{t.backupUploadDesc}</p>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleBackupUpload}
              className="hidden"
            />
          </div>
        </div>
      </div>

      {showWizard && (
        <StartFreshWizard
          onClose={() => setShowWizard(false)}
          onSuccess={() => {
            showToast(t.wizardSuccessMsg, 'success');
            setActiveTab('inventory');
          }}
        />
      )}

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
