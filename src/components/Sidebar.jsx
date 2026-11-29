// src/components/Sidebar.jsx
import { LayoutDashboard, Package, ShoppingCart, BarChart3, Settings, X, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations, translateBusinessSubtitle } from '../data/translations';

const navItems = [
  { key: 'dashboard', icon: LayoutDashboard },
  { key: 'inventory', icon: Package },
  { key: 'sales', icon: ShoppingCart },
  { key: 'reports', icon: BarChart3 },
  { key: 'settings', icon: Settings },
];

export default function Sidebar() {
  const { activeTab, setActiveTab, setSalesSubTab, lang, sidebarOpen, setSidebarOpen, settings } = useApp();
  const t = translations[lang];

  const handleNav = (key) => {
    setActiveTab(key);
    if (key === 'sales') setSalesSubTab('pos');
    setSidebarOpen(false);
  };

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed top-0 left-0 h-full w-64 z-30 flex flex-col
        bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800
        transition-transform duration-300
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0 lg:static lg:z-auto
      `}>
        {/* Logo */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-sm shadow-indigo-500/20 flex-shrink-0">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate">
                {settings?.businessName || t.appName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {settings?.businessSubtitle ? translateBusinessSubtitle(settings.businessSubtitle, lang) : t.appTagline}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden text-slate-400 hover:text-slate-600 dark:hover:text-white flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ key, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                onClick={() => handleNav(key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className={`flex-shrink-0 ${active ? 'text-indigo-600 dark:text-indigo-400' : ''}`} style={{ width: '18px', height: '18px' }} />
                {t[key]}
                {active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 text-center">StockFlow Pro v2.0</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 text-center mt-0.5">{t.portfolioDemo}</p>
        </div>
      </aside>
    </>
  );
}
