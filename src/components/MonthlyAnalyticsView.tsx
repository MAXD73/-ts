import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Search, Trash2 } from 'lucide-react';
import type { MarketRates, PortfolioState, TransactionType } from '../types/portfolio';
import {
  calculateMonthlySummary,
  calculatePortfolioSummary,
  formatEgp,
  getMonthKey,
} from '../utils/portfolioMath';

interface MonthlyAnalyticsViewProps {
  state: PortfolioState;
  rates: MarketRates;
  onDeleteTransaction: (txId: string) => void;
}

function formatArabicMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(d);
}

export const MonthlyAnalyticsView: React.FC<MonthlyAnalyticsViewProps> = ({
  state,
  rates,
  onDeleteTransaction,
}) => {
  const availableMonths = useMemo(() => {
    const keys = new Set<string>([new Date().toISOString().slice(0, 7)]);
    for (const tx of state.transactions) {
      keys.add(getMonthKey(tx.date));
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [state.transactions]);

  const [selectedMonth, setSelectedMonth] = useState(availableMonths[0] ?? new Date().toISOString().slice(0, 7));
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const monthly = useMemo(
    () => calculateMonthlySummary(state.transactions, selectedMonth),
    [state.transactions, selectedMonth],
  );
  const portfolioSummary = useMemo(
    () => calculatePortfolioSummary(state, rates),
    [state, rates],
  );

  // Build 6-month trend data
  const trendMonths = useMemo(() => {
    const base = new Date();
    const list: Array<{ monthKey: string; label: string; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const sum = calculateMonthlySummary(state.transactions, mk);
      list.push({
        monthKey: mk,
        label: new Intl.DateTimeFormat('ar-EG', { month: 'short' }).format(d),
        income: sum.totalIncomeEgp,
        expense: sum.totalExpensesEgp,
      });
    }
    return list;
  }, [state.transactions]);

  const maxChartValue = Math.max(
    1000,
    ...trendMonths.map((t) => Math.max(t.income, t.expense)),
  );

  const filteredTx = useMemo(() => {
    return state.transactions
      .filter((tx) => getMonthKey(tx.date) === selectedMonth)
      .filter((tx) => {
        if (typeFilter === 'income') {
          return tx.type === 'income' || tx.type === 'asset_sell';
        }
        if (typeFilter === 'expense') {
          return (
            tx.type === 'expense' ||
            tx.type === 'transfer' ||
            tx.type === 'withdrawal' ||
            tx.type === 'asset_buy'
          );
        }
        return true;
      })
      .filter((tx) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        return (
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          (tx.recipientPhone ?? '').includes(q)
        );
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [state.transactions, selectedMonth, typeFilter, searchQuery]);

  const TX_TYPE_LABELS: Record<TransactionType, string> = {
    income: 'دخل',
    expense: 'مصروف',
    transfer: 'تحويل',
    withdrawal: 'سحب نقدي',
    asset_buy: 'شراء أصل',
    asset_sell: 'بيع أصل',
  };

  return (
    <div className="space-y-6">
      {/* Month Header & KPI Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              التقرير الشهري: {formatArabicMonth(selectedMonth)}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              إجمالي العمليات في هذا الشهر: <span className="font-mono-num">{monthly.transactionCount}</span> عملية
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="analytics-month-select"
              className="text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              اختر الشهر:
            </label>
            <select
              id="analytics-month-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatArabicMonth(mk)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-5">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">إجمالي الدخل الشهري</p>
            <p className="mt-1 font-mono-num text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              <span dir="ltr" className="inline-block">+{formatEgp(monthly.totalIncomeEgp)}</span>{' '}
              <span className="text-xs font-normal">ج.م</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">إجمالي المصروفات والتحويلات</p>
            <p className="mt-1 font-mono-num text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
              <span dir="ltr" className="inline-block">-{formatEgp(monthly.totalExpensesEgp)}</span>{' '}
              <span className="text-xs font-normal">ج.م</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">صافي الفائض / العجز الشهري</p>
            <p
              className={`mt-1 font-mono-num text-xl sm:text-2xl font-bold ${
                monthly.netCashflowEgp >= 0
                  ? 'text-slate-900 dark:text-slate-100'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              <span dir="ltr" className="inline-block">
                {monthly.netCashflowEgp >= 0 ? '+' : ''}
                {formatEgp(monthly.netCashflowEgp)}
              </span>{' '}
              <span className="text-xs font-normal">ج.م</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">أرباح الأصول غير المحققة</p>
            <p
              className={`mt-1 font-mono-num text-xl sm:text-2xl font-bold ${
                portfolioSummary.totalAssetPnlEgp >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              <span dir="ltr" className="inline-block">
                {portfolioSummary.totalAssetPnlEgp >= 0 ? '+' : ''}
                {formatEgp(portfolioSummary.totalAssetPnlEgp)}
              </span>{' '}
              <span className="text-xs font-normal">ج.م</span>
            </p>
          </div>
        </div>
      </section>

      {/* Chart + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              مقارنة الدخل والمصروفات (آخر 6 أشهر)
            </h3>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                <span>الدخل</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-rose-500" />
                <span>المصروفات</span>
              </span>
            </div>
          </div>

          <div className="mt-6 h-56 flex items-end justify-between gap-3 px-2" dir="ltr">
            {trendMonths.map((item) => {
              const incH = Math.round((item.income / maxChartValue) * 100);
              const expH = Math.round((item.expense / maxChartValue) * 100);
              const isCurrent = item.monthKey === selectedMonth;
              return (
                <div
                  key={item.monthKey}
                  className={`flex-1 flex flex-col items-center gap-2 h-full justify-end rounded-xl p-1.5 ${
                    isCurrent ? 'bg-slate-100/70 dark:bg-slate-800/50' : ''
                  }`}
                >
                  <div className="w-full flex items-end justify-center gap-1.5 h-40">
                    <div
                      className="w-4 sm:w-5 rounded-t-md bg-emerald-500 transition-all duration-300"
                      style={{ height: `${Math.max(4, incH)}%` }}
                      title={`الدخل: ${formatEgp(item.income)} ج.م`}
                    />
                    <div
                      className="w-4 sm:w-5 rounded-t-md bg-rose-500 transition-all duration-300"
                      style={{ height: `${Math.max(4, expH)}%` }}
                      title={`المصروفات: ${formatEgp(item.expense)} ج.م`}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 pb-4 border-b border-slate-200 dark:border-slate-800">
            توزيع المصروفات حسب الفئة
          </h3>

          <div className="mt-4 space-y-4">
            {monthly.expensesByCategory.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                لا توجد مصروفات مسجلة في {formatArabicMonth(selectedMonth)}.
              </p>
            ) : (
              monthly.expensesByCategory.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {cat.category}
                    </span>
                    <span className="font-mono-num text-slate-600 dark:text-slate-400">
                      {formatEgp(cat.amountEgp)} ج.م · {cat.pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-rose-500"
                      style={{ width: `${Math.min(100, cat.pct)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Filterable Ledger */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 self-start">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                typeFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              الكل
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('income')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                typeFilter === 'income'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              الدخل
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('expense')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                typeFilter === 'expense'
                  ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              المصروفات والتحويلات
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <label htmlFor="ledger-search" className="sr-only">
              بحث في سجل المعاملات
            </label>
            <input
              id="ledger-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالوصف أو رقم الهاتف..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pr-9 pl-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <Search className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
          {filteredTx.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد معاملات مطابقة للبحث في هذا الشهر.
            </p>
          ) : (
            filteredTx.map((tx) => {
              const isCredit = tx.type === 'income' || tx.type === 'asset_sell';
              return (
                <div key={tx.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isCredit
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {TX_TYPE_LABELS[tx.type]} · {tx.category} ·{' '}
                        {new Date(tx.date).toLocaleDateString('ar-EG')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-left">
                      <p
                        className={`font-mono-num text-sm font-bold ${
                          isCredit
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatEgp(tx.amountEgp + (tx.feeEgp ?? 0))} ج.م
                      </p>
                      {tx.feeEgp ? (
                        <p className="font-mono-num text-[11px] text-slate-400">
                          شامل {formatEgp(tx.feeEgp)} ج.م رسوم
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx.id)}
                      aria-label={`حذف معاملة ${tx.title}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
