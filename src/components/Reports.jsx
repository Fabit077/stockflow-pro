// src/components/Reports.jsx
import { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, PieChart, Pie, Legend
} from 'recharts';
import { FileSpreadsheet, Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { translations, translateCategory, CATEGORY_TRANSLATIONS } from '../data/translations';
import { calcMargin } from '../utils/storage';
import { exportInventoryExcel, exportSalesExcel } from '../utils/excelExport';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f43f5e', '#84cc16'];

const CustomBarTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 text-sm">
        <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1">{label}</p>
        {payload.map((entry, i) => (
          <p key={i} style={{ color: entry.color }} className="font-medium">
            {entry.name}: <span className="font-semibold">${Number(entry.value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const CustomPieTooltip = ({ active, payload, profitLabel }) => {
  if (active && payload && payload.length) {
    const item = payload[0];
    return (
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 text-sm">
        <p className="font-semibold text-slate-800 dark:text-slate-100 mb-0.5">{item.name}</p>
        <p className="text-emerald-600 dark:text-emerald-400 font-semibold">
          {profitLabel}: ${Number(item.value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
      </div>
    );
  }
  return null;
};

export default function Reports() {
  const { products, movements, lang, darkMode } = useApp();
  const t = translations[lang];

  const categoryData = useMemo(() => {
    const cats = {};
    products.forEach(p => {
      const canonicalCat = CATEGORY_TRANSLATIONS[p.category]?.es || p.category;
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
      const product = products.find(pr => pr.id === m.productId);
      if (product) {
        const canonicalCat = CATEGORY_TRANSLATIONS[product.category]?.es || product.category;
        if (cats[canonicalCat]) {
          cats[canonicalCat].revenue += m.total;
          cats[canonicalCat].profit += m.profit;
        }
      }
    });
    return Object.values(cats).map(c => ({
      ...c,
      avgMargin: c.margins.length > 0 ? Math.round(c.margins.reduce((a, b) => a + b, 0) / c.margins.length) : 0,
    }));
  }, [products, movements, lang]);

  const totalRevenue = movements.filter(m => m.type === 'sale').reduce((s, m) => s + m.total, 0);
  const totalProfit = movements.filter(m => m.type === 'sale').reduce((s, m) => s + m.profit, 0);
  const profitMargin = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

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
          { label: t.totalRevenue, value: `$${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, color: 'text-indigo-600 dark:text-indigo-400' },
          { label: t.totalProfit, value: `$${totalProfit.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, color: 'text-emerald-600 dark:text-emerald-400' },
          { label: t.avgMargin, value: `${profitMargin}%`, color: profitMargin >= 30 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400' },
          { label: t.totalProductsLabel, value: products.length, color: 'text-slate-800 dark:text-slate-200' },
        ].map((item, i) => (
          <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{item.label}</p>
            <p className={`text-xl font-bold ${item.color}`}>{item.value}</p>
          </div>
        ))}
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
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={v => `$${v >= 1000 ? (v/1000).toFixed(1)+'k' : v}`} />
                <Tooltip content={<CustomBarTooltip />} />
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
                  <Tooltip content={<CustomPieTooltip profitLabel={t.totalProfit} />} />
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
                  <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">${c.revenue.toFixed(2)}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-400">${c.profit.toFixed(2)}</td>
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
              onClick={() => exportInventoryExcel(products, lang)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors shadow-sm shadow-indigo-500/20"
            >
              <Download className="w-4 h-4" />
              {t.exportInventoryExcel}
            </button>
            <button
              onClick={() => exportSalesExcel(movements, lang)}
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
