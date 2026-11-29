// src/components/Dashboard.jsx
import { useMemo, useState } from 'react';
import {
  DollarSign, TrendingUp, AlertTriangle, Package, Wallet,
  ArrowUpRight, ArrowDownRight, Plus, Minus, ChevronRight, Edit3, Receipt, X, CheckCircle2
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { useApp } from '../context/AppContext';
import { translations, translateProductName, translateNote } from '../data/translations';
import { getProductStatus, formatMoney, formatSecondaryMoney } from '../utils/storage';

function KPICard({
  title, formattedValue, secondaryValue, icon: Icon, iconBg,
  change, changePositive, subtitle, subtitleColor = 'text-slate-500 dark:text-slate-400',
  actionButton
}) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium leading-snug">{title}</p>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
        <p className="text-xl 2xl:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
          {formattedValue}
        </p>
        {secondaryValue && (
          <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5 truncate">
            ≈ {secondaryValue}
          </p>
        )}
      </div>

      <div className="mt-2 pt-1 flex items-center justify-between gap-2">
        <div className="min-w-0">
          {change !== undefined && (
            <div className={`flex items-center gap-1 text-xs font-medium ${changePositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'}`}>
              {changePositive ? <ArrowUpRight className="w-3.5 h-3.5 flex-shrink-0" /> : <ArrowDownRight className="w-3.5 h-3.5 flex-shrink-0" />}
              <span className="truncate">{change}</span>
            </div>
          )}
          {subtitle && (
            <p className={`text-xs font-medium truncate ${subtitleColor}`}>{subtitle}</p>
          )}
        </div>
        {actionButton}
      </div>
    </div>
  );
}

function StatusBadge({ status, t }) {
  if (status === 'out') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400">{t.outOfStock}</span>;
  if (status === 'low') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">{t.lowStock}</span>;
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">{t.available}</span>;
}

const CustomTooltip = ({ active, payload, label, settings }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 text-sm">
        <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1">{label}</p>
        {payload.map((entry, i) => (
          <p key={i} style={{ color: entry.color }} className="font-medium">
            {entry.name}: <span className="font-semibold">{formatMoney(entry.value, settings)}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const { products, movements, settings, caja, lang, darkMode, registerMovement, setActiveTab, setSalesSubTab, updateSettings } = useApp();
  const t = translations[lang];

  const [showCapitalModal, setShowCapitalModal] = useState(false);
  const [capitalInput, setCapitalInput] = useState(String(settings?.capitalInicial ?? 0));
  const [toast, setToast] = useState(null);

  const handleQuickRestock = (product) => {
    const result = registerMovement({
      type: 'purchase',
      productId: product.id,
      quantity: 10,
      note: 'Reposición rápida (+10)',
      deductFromCash: true,
    });
    if (result.success) {
      const costAmount = formatMoney((product.cost || 0) * 10, settings);
      setToast(`${t.restockSuccessToast} · ${translateProductName(product.name, lang)} (-${costAmount})`);
      setTimeout(() => setToast(null), 3500);
    }
  };

  const sym = settings?.primaryCurrency?.symbol || '$';

  const kpis = useMemo(() => {
    const totalInventoryValue = products.reduce((sum, p) => sum + p.cost * p.stock, 0);
    const totalSales = movements.filter(m => m.type === 'sale').reduce((sum, m) => sum + (m.total || 0), 0);
    const grossProfit = movements.filter(m => m.type === 'sale').reduce((sum, m) => sum + (m.profit || 0), 0);
    const totalExpenses = movements.filter(m => m.type === 'expense').reduce((sum, m) => sum + (m.total || 0), 0);
    const netProfit = grossProfit - totalExpenses;
    const lowOnlyCount = products.filter(p => getProductStatus(p) === 'low').length;
    const outOnlyCount = products.filter(p => getProductStatus(p) === 'out').length;
    const lowStockCount = lowOnlyCount + outOnlyCount;
    return { totalInventoryValue, totalSales, netProfit, totalExpenses, lowStockCount, lowOnlyCount, outOnlyCount };
  }, [products, movements]);

  const chartData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const daySales = movements.filter(m => {
        if (m.type !== 'sale') return false;
        const md = new Date(m.date);
        return md >= date && md < nextDate;
      });

      const revenue = daySales.reduce((s, m) => s + (m.total || 0), 0);
      const cost = daySales.reduce((s, m) => {
        if (m.items && m.items.length > 0) {
          return s + m.items.reduce((acc, it) => acc + (it.unitCost || 0) * (it.quantity || 1), 0);
        }
        return s + (m.unitCost || 0) * (m.quantity || 1);
      }, 0);

      const label = i === 0
        ? t.today
        : date.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { weekday: 'short', day: 'numeric' });

      days.push({ name: label, [t.revenue]: Math.round(revenue), [t.chartCosts]: Math.round(cost) });
    }
    return days;
  }, [movements, lang, t]);

  const criticalProducts = useMemo(() =>
    products
      .filter(p => getProductStatus(p) !== 'ok')
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 6),
    [products]
  );

  const latestMovements = useMemo(() =>
    [...movements].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 8),
    [movements]
  );

  const handleSaveCapital = (e) => {
    e.preventDefault();
    const val = parseFloat(capitalInput);
    updateSettings({ capitalInicial: isNaN(val) || val < 0 ? 0 : val });
    setShowCapitalModal(false);
  };

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#334155' : '#e2e8f0';

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {/* 1. Cash / Available Capital */}
        <KPICard
          title={t.cashAvailable}
          formattedValue={formatMoney(caja, settings)}
          secondaryValue={formatSecondaryMoney(caja, settings)}
          icon={Wallet}
          iconBg={caja >= 0
            ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'
            : 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400'}
          subtitle={`${t.capitalInicialLabel}: ${formatMoney(settings?.capitalInicial ?? 0, settings)}`}
          actionButton={
            <button
              type="button"
              onClick={() => {
                setCapitalInput(String(settings?.capitalInicial ?? 0));
                setShowCapitalModal(true);
              }}
              title={t.editCapital}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex-shrink-0"
            >
              <Edit3 className="w-3 h-3" />
              {t.edit}
            </button>
          }
        />

        {/* 2. Total Inventory Value */}
        <KPICard
          title={t.totalInventoryValue}
          formattedValue={formatMoney(kpis.totalInventoryValue, settings)}
          secondaryValue={formatSecondaryMoney(kpis.totalInventoryValue, settings)}
          icon={Package}
          iconBg="bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
          change={`+5.2% ${t.vsLastWeek}`}
          changePositive
        />

        {/* 3. Total Sales */}
        <KPICard
          title={t.totalSales}
          formattedValue={formatMoney(kpis.totalSales, settings)}
          secondaryValue={formatSecondaryMoney(kpis.totalSales, settings)}
          icon={DollarSign}
          iconBg="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400"
          change={`+12.4% ${t.vsLastWeek}`}
          changePositive
        />

        {/* 4. Net Profit */}
        <KPICard
          title={t.netProfit}
          formattedValue={formatMoney(kpis.netProfit, settings)}
          secondaryValue={formatSecondaryMoney(kpis.netProfit, settings)}
          icon={TrendingUp}
          iconBg={kpis.netProfit >= 0
            ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'
            : 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400'}
          change={kpis.totalExpenses === 0 ? `+8.1% ${t.vsLastWeek}` : undefined}
          changePositive={kpis.netProfit >= 0}
          subtitle={kpis.totalExpenses > 0 ? `${t.expensesDeductedLabel} -${formatMoney(kpis.totalExpenses, settings)}` : undefined}
          subtitleColor="text-rose-500 dark:text-rose-400"
        />

        {/* 5. Low Stock Alerts */}
        <KPICard
          title={t.lowStockAlerts}
          formattedValue={String(kpis.lowStockCount)}
          icon={AlertTriangle}
          iconBg={kpis.lowStockCount > 0 ? "bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400" : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400"}
          subtitle={kpis.lowStockCount > 0
            ? `${kpis.lowOnlyCount} ${t.lowStock} · ${kpis.outOnlyCount} ${t.outOfStock}`
            : t.allStockOk}
          subtitleColor={kpis.lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}
        />
      </div>

      {/* Chart + Critical Stock */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Chart */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">{t.revenueVsCost}</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} strokeOpacity={0.7} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={v => `${sym}${v >= 1000 ? (v/1000).toFixed(1)+'k' : v}`} />
                <Tooltip content={<CustomTooltip settings={settings} />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', paddingTop: '12px', color: axisColor }} />
                <Area type="monotone" dataKey={t.revenue} stroke="#6366f1" strokeWidth={2} fill="url(#colorRev)" />
                <Area type="monotone" dataKey={t.chartCosts} stroke="#f59e0b" strokeWidth={2} fill="url(#colorCost)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Critical Stock */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.criticalStock}</h2>
            <button onClick={() => setActiveTab('inventory')} className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5">
              {t.viewAll} <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          {criticalProducts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">{t.noCriticalStock}</p>
          ) : (
            <div className="space-y-3">
              {criticalProducts.map(product => {
                const status = getProductStatus(product);
                return (
                  <div key={product.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {translateProductName(product.name, lang)}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <StatusBadge status={status} t={t} />
                        <span className="text-xs text-slate-500 dark:text-slate-400">{product.stock}/{product.minStock}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => handleQuickRestock(product)}
                        title={t.restock}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-900/20 rounded-md px-2.5 py-1 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                      >
                        {t.restock}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Latest Movements */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.latestMovements}</h2>
          <button onClick={() => { setSalesSubTab('history'); setActiveTab('sales'); }} className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5">
            {t.viewHistory} <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        {latestMovements.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">{t.noMovements}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {latestMovements.map(m => {
              const isSale = m.type === 'sale';
              const isExpense = m.type === 'expense';
              const displayName = m.items && m.items.length > 1
                ? `${m.items.length} ${t.multipleProducts}`
                : translateProductName(m.productName, lang);

              return (
                <div key={m.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                    isSale
                      ? 'bg-indigo-100 dark:bg-indigo-900/30'
                      : isExpense
                        ? 'bg-rose-100 dark:bg-rose-900/30'
                        : 'bg-emerald-100 dark:bg-emerald-900/30'
                  }`}>
                    {isSale
                      ? <Minus className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      : isExpense
                        ? <Receipt className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        : <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {displayName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {isSale ? t.saleLabel : isExpense ? t.expenseLabel : t.purchaseLabel}
                      {isExpense && m.note ? ` · ${translateNote(m.note, lang)}` : ` · ${m.quantity} ${m.quantity === 1 ? t.unit : t.units}`}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`text-xs font-semibold ${
                      isSale
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : isExpense
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-600 dark:text-slate-400'
                    }`}>
                      {isSale ? '+' : '-'}{formatMoney(m.total, settings)}
                    </p>
                    <p className="text-xs text-slate-400">
                      {new Date(m.date).toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Capital Modal */}
      {showCapitalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t.capitalModalTitle}</h3>
              <button onClick={() => setShowCapitalModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCapital} className="p-5 space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.capitalModalDesc}</p>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t.capitalInicialLabel} ({sym})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  autoFocus
                  required
                  value={capitalInput}
                  onChange={e => setCapitalInput(e.target.value)}
                  className="w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowCapitalModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border bg-emerald-50 dark:bg-emerald-900/60 border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          {toast}
        </div>
      )}
    </div>
  );
}
