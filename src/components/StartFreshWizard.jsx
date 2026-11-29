// src/components/StartFreshWizard.jsx
import { useState } from 'react';
import { AlertTriangle, Building2, Coins, ArrowRight, ArrowLeft, Check, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations } from '../data/translations';

const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'USD $' },
  { code: 'EUR', symbol: '€', label: 'EUR €' },
  { code: 'MXN', symbol: 'MX$', label: 'MXN $' },
  { code: 'COP', symbol: 'COP$', label: 'COP $' },
];

export default function StartFreshWizard({ onClose, onSuccess }) {
  const { startFresh, lang } = useApp();
  const t = translations[lang];

  // step 0 = warning confirmation, 1 = business profile, 2 = financial setup
  const [step, setStep] = useState(0);
  const [businessName, setBusinessName] = useState('');
  const [businessSubtitle, setBusinessSubtitle] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [capitalInicial, setCapitalInicial] = useState('0');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [nameError, setNameError] = useState('');

  const handleNextFromStep1 = (e) => {
    e.preventDefault();
    if (!businessName.trim()) {
      setNameError(t.requiredField);
      return;
    }
    setNameError('');
    setStep(2);
  };

  const handleFinish = (e) => {
    e.preventDefault();
    const selectedCurrency = CURRENCIES.find(c => c.code === currencyCode) || CURRENCIES[0];
    const parsedCapital = parseFloat(capitalInicial);
    startFresh({
      businessName: businessName.trim(),
      businessSubtitle: businessSubtitle.trim(),
      businessPhone: businessPhone.trim(),
      capitalInicial: isNaN(parsedCapital) || parsedCapital < 0 ? 0 : parsedCapital,
      primaryCurrency: selectedCurrency,
    });
    if (onSuccess) onSuccess();
    onClose();
  };

  const inputClass = "w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition";
  const labelClass = "block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden">
        {/* Step 0: Confirmation Warning */}
        {step === 0 && (
          <div className="p-6">
            <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/40 rounded-xl flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white text-center mb-2">
              {t.wizardWarningTitle}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 text-center mb-6">
              {t.wizardWarningDesc}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
              >
                {t.wizardProceedBtn}
              </button>
            </div>
          </div>
        )}

        {/* Step 1 & 2 Header */}
        {step > 0 && (
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t.wizardTitle}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.wizardSubtitle}</p>
              </div>
              <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Progress indicator */}
            <div className="px-6 pt-4 flex items-center gap-2">
              <div className={`h-1.5 flex-1 rounded-full ${step >= 1 ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`} />
              <div className={`h-1.5 flex-1 rounded-full ${step >= 2 ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`} />
            </div>
          </>
        )}

        {/* Step 1: Business Profile */}
        {step === 1 && (
          <form onSubmit={handleNextFromStep1} className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              <Building2 className="w-4 h-4" />
              {t.wizardStep1Title}
            </div>

            <div>
              <label className={labelClass}>{t.wizardNameLabel}</label>
              <input
                type="text"
                autoFocus
                value={businessName}
                onChange={e => { setBusinessName(e.target.value); setNameError(''); }}
                placeholder={t.wizardNamePlaceholder}
                className={`${inputClass} ${nameError ? 'border-red-400 focus:ring-red-400' : ''}`}
              />
              {nameError && <p className="text-xs text-red-500 mt-1">{nameError}</p>}
            </div>

            <div>
              <label className={labelClass}>{t.wizardSubtitleLabel}</label>
              <input
                type="text"
                value={businessSubtitle}
                onChange={e => setBusinessSubtitle(e.target.value)}
                placeholder={t.businessSubtitlePlaceholder}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>{t.wizardPhoneLabel}</label>
              <input
                type="text"
                value={businessPhone}
                onChange={e => setBusinessPhone(e.target.value)}
                placeholder={t.businessPhonePlaceholder}
                className={inputClass}
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
              >
                {t.wizardNextBtn.replace(' →', '')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* Step 2: Financial Setup */}
        {step === 2 && (
          <form onSubmit={handleFinish} className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              <Coins className="w-4 h-4" />
              {t.wizardStep2Title}
            </div>

            <div>
              <label className={labelClass}>{t.wizardCapitalLabel}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={capitalInicial}
                onChange={e => setCapitalInicial(e.target.value)}
                placeholder="120.00"
                className={inputClass}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.wizardCapitalHint}</p>
            </div>

            <div>
              <label className={labelClass}>{t.wizardCurrencyLabel}</label>
              <div className="grid grid-cols-2 gap-2">
                {CURRENCIES.map(c => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setCurrencyCode(c.code)}
                    className={`px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                      currencyCode === c.code
                        ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-400 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300'
                        : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                {t.wizardBackBtn.replace('← ', '')}
              </button>
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
              >
                <Check className="w-4 h-4" />
                {t.wizardFinishBtn}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
