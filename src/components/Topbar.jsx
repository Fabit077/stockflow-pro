// src/components/Topbar.jsx
import { Menu, Sun, Moon, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations } from '../data/translations';

export default function Topbar() {
  const { lang, setLang, darkMode, setDarkMode, setSidebarOpen, handleRestore, activeTab, settings } = useApp();
  const t = translations[lang];

  const tabTitles = {
    dashboard: t.dashboard,
    inventory: t.inventoryTitle,
    sales: t.salesTitle,
    reports: t.reportsTitle,
    settings: t.settingsTitle,
  };

  return (
    <header className="sticky top-0 z-10 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between gap-3">
      {/* Left */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation"
          className="lg:hidden text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white p-1"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-base font-semibold text-slate-900 dark:text-white truncate">
          {tabTitles[activeTab] || settings?.businessName || t.appName}
        </h1>
        {settings?.secondaryCurrency?.enabled && (
          <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            1 {settings.primaryCurrency?.code || 'USD'} = {settings.secondaryCurrency.rate} {settings.secondaryCurrency.symbol}
          </span>
        )}
      </div>

      {/* Right */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Restore demo button */}
        <button
          onClick={() => {
            if (window.confirm(t.restoreDemoConfirm)) {
              handleRestore();
            }
          }}
          title={t.restoreDemo}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg px-2.5 py-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.restoreDemo}</span>
        </button>

        {/* Language selector */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200/70 dark:border-slate-700">
          <button
            onClick={() => setLang('es')}
            className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-all ${
              lang === 'es'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            ES
          </button>
          <button
            onClick={() => setLang('en')}
            className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-all ${
              lang === 'en'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            EN
          </button>
        </div>

        {/* Dark mode toggle */}
        <button
          onClick={() => setDarkMode(prev => !prev)}
          title={darkMode ? t.lightMode : t.darkMode}
          aria-label={darkMode ? t.lightMode : t.darkMode}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 bg-slate-100/70 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700 transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
        </button>
      </div>
    </header>
  );
}
