// src/components/Dashboard.jsx
import { useMemo } from 'react';
import {
  DollarSign, TrendingUp, AlertTriangle, Package,
  ArrowUpRight, ArrowDownRight, Plus, Minus, ChevronRight
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { useApp } from '../context/AppContext';
import { translations, translateProductName } from '../data/translations';
import { getProductStatus } from '../utils/storage';

function KPICard({ title, value, icon: Icon, iconBg, change, changePositive, subtitle, subtitleColor = 'text-slate-500 dark:text-slate-400', prefix = '$' }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{title}</p>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${iconBg}`}>
          <Icon style={{ width: '18px', height: '18px' }} />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-900 dark:text-white mb-1">
        {prefix}{typeof value === 'number' ? value.toLocaleString('en-US', { minimumFractionDigits: prefix === '$' ? 2 : 0, maximumFractionDigits: prefix === '$' ? 2 : 0 }) : value}
      </p>
      {change !== undefined && (
        <div className={`flex items-center gap-1 text-xs font-medium ${changePositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'}`}>
          {changePositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
          {change}
        </div>
      )}
      {subtitle && (
        <p className={`text-xs font-medium mt-0.5 ${subtitleColor}`}>{subtitle}</p>
      )}
    </div>
  );
}

function StatusBadge({ status, t }) {
  if (status === 'out') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400">{t.outOfStock}</span>;
  if (status === 'low') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">{t.lowStock}</span>;
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">{t.available}</span>;
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 text-sm">
        <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1">{label}</p>
        {payload.map((entry, i) => (
          <p key={i} style={{ color: entry.color }} className="font-medium">
            {entry.name}: <span className="font-semibold">${Number(entry.value).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const { products, movements, lang, darkMode, adjustStock, setActiveTab } = useApp();
  const t = translations[lang];

  const kpis = useMemo(() => {
    const totalInventoryValue = products.reduce((sum, p) => sum + p.cost * p.stock, 0);
    const totalSales = movements.filter(m => m.type === 'sale').reduce((sum, m) => sum + m.total, 0);
    const netProfit = movements.filter(m => m.type === 'sale').reduce((sum, m) => sum + m.profit, 0);
    const lowOnlyCount = products.filter(p => getProductStatus(p) === 'low').length;
    const outOnlyCount = products.filter(p => getProductStatus(p) === 'out').length;
    const lowStockCount = lowOnlyCount + outOnlyCount;
    return { totalInventoryValue, totalSales, netProfit, lowStockCount, lowOnlyCount, outOnlyCount };
  }, [products, movements]);

  const chartData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const dayMovements = movements.filter(m => {
        const md = new Date(m.date);
        return md >= date && md < nextDate;
      });

      const revenue = dayMovements.filter(m => m.type === 'sale').reduce((s, m) => s + m.total, 0);
      const cost = dayMovements.filter(m => m.type === 'sale').reduce((s, m) => s + m.unitCost * m.quantity, 0);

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

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#334155' : '#e2e8f0';

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KPICard
          title={t.totalInventoryValue}
          value={kpis.totalInventoryValue}
          icon={Package}
          iconBg="bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
          change={`+5.2% ${t.vsLastWeek}`}
          changePositive
        />
        <KPICard
          title={t.totalSales}
          value={kpis.totalSales}
          icon={DollarSign}
          iconBg="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400"
          change={`+12.4% ${t.vsLastWeek}`}
          changePositive
        />
        <KPICard
          title={t.netProfit}
          value={kpis.netProfit}
          icon={TrendingUp}
          iconBg="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
          change={`+8.1% ${t.vsLastWeek}`}
          changePositive
        />
        <KPICard
          title={t.lowStockAlerts}
          value={kpis.lowStockCount}
          icon={AlertTriangle}
          iconBg={kpis.lowStockCount > 0 ? "bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400" : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400"}
          subtitle={kpis.lowStockCount > 0
            ? `${kpis.lowOnlyCount} ${t.lowStock} · ${kpis.outOnlyCount} ${t.outOfStock}`
            : t.allStockOk}
          subtitleColor={kpis.lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}
          prefix=""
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
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={v => `$${v >= 1000 ? (v/1000).toFixed(1)+'k' : v}`} />
                <Tooltip content={<CustomTooltip />} />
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
                        onClick={() => adjustStock(product.id, 10)}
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
          <button onClick={() => setActiveTab('sales')} className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5">
            {t.viewHistory} <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        {latestMovements.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">{t.noMovements}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {latestMovements.map(m => (
              <div key={m.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                  m.type === 'sale' ? 'bg-red-100 dark:bg-red-900/30' : 'bg-emerald-100 dark:bg-emerald-900/30'
                }`}>
                  {m.type === 'sale'
                    ? <Minus className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                    : <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                    {translateProductName(m.productName, lang)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {m.type === 'sale' ? t.saleLabel : t.purchaseLabel} · {m.quantity} {m.quantity === 1 ? t.unit : t.units}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className={`text-xs font-semibold ${m.type === 'sale' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>
                    {m.type === 'sale' ? '+' : '-'}${m.total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-slate-400">
                    {new Date(m.date).toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
