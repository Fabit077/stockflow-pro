// src/components/Reports.jsx
import { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, PieChart, Pie, Legend
} from 'recharts';
import { FileSpreadsheet, Download, Wallet, Banknote, ArrowRightLeft, CreditCard, Coins } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations, translateCategory, CATEGORY_TRANSLATIONS } from '../data/translations';
import { calcMargin, formatMoney, formatSecondaryMoney } from '../utils/storage';
import { exportInventoryExcel, exportSalesExcel } from '../utils/excelExport';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f43f5e', '#84cc16'];

const CustomBarTooltip = ({ active, payload, label, settings }) => {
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

const CustomPieTooltip = ({ active, payload, profitLabel, settings }) => {
  if (active && payload && payload.length) {
    const item = payload[0];
    return (
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 text-sm">
        <p className="font-semibold text-slate-800 dark:text-slate-100 mb-0.5">{item.name}</p>
        <p className="text-emerald-600 dark:text-emerald-400 font-semibold">
          {profitLabel}: {formatMoney(item.value, settings)}
        </p>
      </div>
    );
  }
  return null;
};

export default function Reports() {
  const { products, movements, settings, lang, darkMode } = useApp();
  const t = translations[lang];
  const sym = settings?.primaryCurrency?.symbol || '$';

  const categoryData = useMemo(() => {
    const cats = {};
    const getCanonical = (cat) => CATEGORY_TRANSLATIONS[cat]?.es || cat || 'Otros';

    products.forEach(p => {
      const canonicalCat = getCanonical(p.category);
      if (!cats[canonicalCat]) {
        cats[canonicalCat] = {
          rawName: canonicalCat,
          name: translateCategory(canonicalCat, lang),
          items: 0,
          revenue: 0,
          profit: 0,
          margins: [],
        };
      }
      cats[canonicalCat].items += p.stock;
      cats[canonicalCat].margins.push(calcMargin(p.cost, p.price));
    });

    movements.filter(m => m.type === 'sale').forEach(m => {
      if (m.items && m.items.length > 0) {
        const discountRatio = m.subtotal > 0 ? Math.max(0, (m.subtotal - (m.discount || 0)) / m.subtotal) : 1;
        m.items.forEach(it => {
          const prod = products.find(pr => pr.id === it.productId);
          if (prod) {
            const canonicalCat = getCanonical(prod.category);
            if (cats[canonicalCat]) {
              const lineRev = (it.unitPrice || 0) * (it.quantity || 1) * discountRatio;
              const lineCost = (it.unitCost || 0) * (it.quantity || 1);
              cats[canonicalCat].revenue += lineRev;
              cats[canonicalCat].profit += (lineRev - lineCost);
            }
          }
        });
      } else {
        const product = products.find(pr => pr.id === m.productId);
        if (product) {
          const canonicalCat = getCanonical(product.category);
          if (cats[canonicalCat]) {
            cats[canonicalCat].revenue += m.total;
            cats[canonicalCat].profit += m.profit;
          }
        }
      }
    });

    return Object.values(cats).map(c => ({
      ...c,
      avgMargin: c.margins.length > 0 ? Math.round(c.margins.reduce((a, b) => a + b, 0) / c.margins.length) : 0,
    }));
  }, [products, movements, lang]);

  const totalRevenue = movements.filter(m => m.type === 'sale').reduce((s, m) => s + (m.total || 0), 0);
  const grossProfit = movements.filter(m => m.type === 'sale').reduce((s, m) => s + (m.profit || 0), 0);
  const totalExpenses = movements.filter(m => m.type === 'expense').reduce((s, m) => s + (m.total || 0), 0);
  const netProfit = grossProfit - totalExpenses;
  const profitMargin = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;

  const todayClosing = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const todaySalesList = movements.filter(m => {
      if (m.type !== 'sale') return false;
      const d = new Date(m.date);
      return d >= start && d < end;
    });
    const todayExpensesList = movements.filter(m => {
      if (m.type !== 'expense') return false;
      const d = new Date(m.date);
      return d >= start && d < end;
    });

    const salesTotal = todaySalesList.reduce((s, m) => s + (m.total || 0), 0);
    const expensesTotal = todayExpensesList.reduce((s, m) => s + (m.total || 0), 0);
    const netBalance = salesTotal - expensesTotal;

    const byPayment = { cash: 0, transfer: 0, card: 0, crypto: 0 };
    todaySalesList.forEach(m => {
      const method = m.paymentMethod || 'cash';
      if (byPayment[method] !== undefined) {
        byPayment[method] += m.total || 0;
      } else {
        byPayment.cash += m.total || 0;
      }
    });

    return {
      salesTotal,
      salesCount: todaySalesList.length,
      expensesTotal,
      expensesCount: todayExpensesList.length,
      netBalance,
      byPayment,
    };
  }, [movements]);

  const pieData = categoryData.map((c, i) => ({
    name: c.name,
    value: Math.round(c.profit),
    color: COLORS[i % COLORS.length],
  })).filter(c => c.value > 0);

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#334155' : '#e2e8f0';

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t.reportsTitle}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t.reportsSubtitle}</p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: t.totalRevenue, value: formatMoney(totalRevenue, settings), color: 'text-indigo-600 dark:text-indigo-400' },
          { label: t.netProfit, value: formatMoney(netProfit, settings), color: netProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400' },
          { label: t.avgMargin, value: `${profitMargin}%`, color: profitMargin >= 30 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400' },
          { label: t.totalProductsLabel, value: products.length, color: 'text-slate-800 dark:text-slate-200' },
        ].map((item, i) => (
          <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{item.label}</p>
            <p className={`text-xl font-bold ${item.color}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* Today's Cash Closing Card */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t.todayClosingTitle}</h3>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {new Date().toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { weekday: 'long', day: 'numeric', month: 'short' })}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/70 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.todaySalesLabel} ({todayClosing.salesCount} {t.transactionsLabel})</p>
            <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">{formatMoney(todayClosing.salesTotal, settings)}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/70 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.todayExpensesLabel} ({todayClosing.expensesCount} {t.transactionsLabel})</p>
            <p className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">-{formatMoney(todayClosing.expensesTotal, settings)}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-200/80 dark:border-emerald-800">
            <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">{t.todayNetBalanceLabel}</p>
            <p className={`text-lg font-bold mt-0.5 ${todayClosing.netBalance >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatMoney(todayClosing.netBalance, settings)}
            </p>
            {formatSecondaryMoney(todayClosing.netBalance, settings) && (
              <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80">
                ≈ {formatSecondaryMoney(todayClosing.netBalance, settings)}
              </p>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">{t.paymentBreakdownLabel}</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              { key: 'cash', label: t.cash, icon: Banknote, value: todayClosing.byPayment.cash },
              { key: 'transfer', label: t.transfer, icon: ArrowRightLeft, value: todayClosing.byPayment.transfer },
              { key: 'card', label: t.card, icon: CreditCard, value: todayClosing.byPayment.card },
              { key: 'crypto', label: t.crypto, icon: Coins, value: todayClosing.byPayment.crypto },
            ].map(({ key, label, icon: Icon, value }) => (
              <div key={key} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  <span className="text-xs text-slate-600 dark:text-slate-300 truncate">{label}</span>
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white flex-shrink-0">
                  {formatMoney(value, settings)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Bar chart */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">{t.profitByCategory}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} strokeOpacity={0.7} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={v => `${sym}${v >= 1000 ? (v/1000).toFixed(1)+'k' : v}`} />
                <Tooltip content={<CustomBarTooltip settings={settings} />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', color: axisColor }} />
                <Bar dataKey="revenue" name={t.totalRevenue} fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name={t.totalProfit} fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie chart */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">{t.profitDistribution}</h3>
          {pieData.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-10">{t.noSalesData}</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomPieTooltip profitLabel={t.totalProfit} settings={settings} />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', color: axisColor }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Category Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.summaryByCategory}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
                {[
                  t.category,
                  t.totalItems,
                  t.totalRevenue,
                  t.totalProfit,
                  t.avgMargin,
                ].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-slate-500 dark:text-slate-400 px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {categoryData.map((c, i) => (
                <tr key={c.rawName} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/20 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="font-medium text-slate-800 dark:text-slate-200">{c.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{c.items} {c.items === 1 ? t.unit : t.units}</td>
                  <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">{formatMoney(c.revenue, settings)}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-400">{formatMoney(c.profit, settings)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      c.avgMargin >= 30 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400' :
                      c.avgMargin >= 15 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400' :
                      'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400'
                    }`}>
                      {c.avgMargin}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Export */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">{t.exportDataTitle}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.exportDescription}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => exportInventoryExcel(products, lang, sym)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors shadow-sm shadow-indigo-500/20"
            >
              <Download className="w-4 h-4" />
              {t.exportInventoryExcel}
            </button>
            <button
              onClick={() => exportSalesExcel(movements, lang, sym)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors shadow-sm shadow-emerald-500/20"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {t.exportSalesExcel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
