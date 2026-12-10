import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BellRing,
  Coins,
  Landmark,
  Pencil,
  Smartphone,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { MarketRates, PortfolioState } from '../types/portfolio';
import { EGYPTIAN_WALLET_PROVIDERS } from '../utils/egyptianWallets';
import {
  calculateMonthlySummary,
  calculatePortfolioSummary,
  formatEgp,
  formatNumber,
  getEffectiveGoldPriceEgp,
} from '../utils/portfolioMath';
import type { NavTabId } from './Sidebar';

interface DashboardViewProps {
  state: PortfolioState;
  rates: MarketRates;
  onNavigate: (tab: NavTabId) => void;
  onUpdateCashBalance: (newBalanceEgp: number) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  rates,
  onNavigate,
  onUpdateCashBalance,
}) => {
  const [editingCash, setEditingCash] = useState(false);
  const [cashDraft, setCashDraft] = useState('');

  const summary = calculatePortfolioSummary(state, rates);
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const monthly = calculateMonthlySummary(state.transactions, currentMonthKey);

  const totalNetWorth = summary.totalNetWorthEgp || 1;
  const cashInHandShare = (summary.cashInHandEgp / totalNetWorth) * 100;
  const walletsBankShare = (summary.eWalletsAndBankEgp / totalNetWorth) * 100;
  const goldShare = (summary.goldValueEgp / totalNetWorth) * 100;
  const fxShare = (summary.fxValueEgp / totalNetWorth) * 100;

  const handleOpenCashEdit = () => {
    setCashDraft(String(summary.cashInHandEgp));
    setEditingCash(true);
  };

  const handleSaveCash = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(cashDraft);
    if (!Number.isFinite(val) || val < 0) return;
    onUpdateCashBalance(val);
    setEditingCash(false);
  };

  const unreadAlerts = state.triggeredAlerts.filter((a) => !a.read);
  const recentTx = [...state.transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  const g24 = getEffectiveGoldPriceEgp('24', rates);
  const g21 = getEffectiveGoldPriceEgp('21', rates);
  const g18 = getEffectiveGoldPriceEgp('18', rates);
  const gPound = getEffectiveGoldPriceEgp('pound', rates);

  return (
    <div className="space-y-6">
      {/* Unread Price Alerts Strip */}
      {unreadAlerts.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <BellRing className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {unreadAlerts[0].title}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                {unreadAlerts[0].message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('alerts')}
            className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            عرض التنبيهات ({unreadAlerts.length})
          </button>
        </div>
      )}

      {/* Primary Focal Anchor: Net Worth & Breakdown */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              إجمالي صافي الثروة المقدرة · مقومة بالجنيه المصري
            </p>
            <div className="mt-2 flex items-baseline gap-2.5 flex-wrap">
              <span
                data-testid="net-worth-value"
                className="font-mono-num text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50"
              >
                {formatEgp(summary.totalNetWorthEgp)}
              </span>
              <span className="text-base font-semibold text-slate-500 dark:text-slate-400">
                ج.م
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2 text-xs">
              {summary.totalAssetPnlEgp >= 0 ? (
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <TrendingDown className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              )}
              <span
                dir="ltr"
                className={`font-mono-num font-semibold inline-block ${
                  summary.totalAssetPnlEgp >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {summary.totalAssetPnlEgp >= 0 ? '+' : ''}
                {formatEgp(summary.totalAssetPnlEgp)} ({summary.totalAssetPnlPct >= 0 ? '+' : ''}
                {summary.totalAssetPnlPct.toFixed(1)}%)
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">ج.م</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500 dark:text-slate-400">
                صافي أرباح إعادة تقييم الذهب والعملات
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('wallets')}
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              تحويل أو سحب من محفظة
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assets')}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              إدارة الذهب والعملات
            </button>
          </div>
        </div>

        {/* 4-Column Asset Class Summary: Cash, E-Wallets/Banks, Gold, FX */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 pt-6">
          {/* 1. Cash in Hand */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Banknote className="h-3.5 w-3.5 text-emerald-500" />
                <span>الفلوس النقدي (كاش)</span>
              </span>
              <span className="font-mono-num">{cashInHandShare.toFixed(1)}%</span>
            </div>

            {editingCash ? (
              <form onSubmit={handleSaveCash} className="pt-1 space-y-2">
                <label htmlFor="dashboard-cash-input" className="sr-only">
                  تعديل رصيد الفلوس النقدي
                </label>
                <input
                  id="dashboard-cash-input"
                  type="number"
                  min="0"
                  step="1"
                  autoFocus
                  value={cashDraft}
                  onChange={(e) => setCashDraft(e.target.value)}
                  className="w-full rounded-lg border border-emerald-500 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    حفظ
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCash(false)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p
                  data-testid="cash-in-hand-value"
                  className="font-mono-num text-xl font-bold text-slate-900 dark:text-slate-100"
                >
                  {formatEgp(summary.cashInHandEgp)} ج.م
                </p>
                <button
                  type="button"
                  onClick={handleOpenCashEdit}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <Pencil className="h-3 w-3" />
                  <span>تعديل رصيد الكاش</span>
                </button>
              </>
            )}
          </div>

          {/* 2. Egyptian E-Wallets & Banks */}
          <div className="space-y-1.5 sm:border-r sm:border-slate-200 sm:dark:border-slate-800 sm:pr-6">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Smartphone className="h-3.5 w-3.5 text-teal-500" />
                <span>المحافظ الإلكترونية والبنوك</span>
              </span>
              <span className="font-mono-num">{walletsBankShare.toFixed(1)}%</span>
            </div>
            <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-slate-100">
              {formatEgp(summary.eWalletsAndBankEgp)} ج.م
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              فودافون · اتصالات · إنستاباي
            </p>
          </div>

          {/* 3. Gold */}
          <div className="space-y-1.5 xl:border-r xl:border-slate-200 xl:dark:border-slate-800 xl:pr-6">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Coins className="h-3.5 w-3.5 text-amber-500" />
                <span>محفظة الذهب</span>
              </span>
              <span className="font-mono-num">{goldShare.toFixed(1)}%</span>
            </div>
            <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-slate-100">
              {formatEgp(summary.goldValueEgp)} ج.م
            </p>
            <p
              className={`text-xs font-mono-num ${
                summary.goldPnlEgp >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {summary.goldPnlEgp >= 0 ? 'ربح ' : 'خسارة '}
              <span dir="ltr" className="inline-block">
                {summary.goldPnlEgp >= 0 ? '+' : ''}
                {formatEgp(summary.goldPnlEgp)}
              </span>{' '}
              ج.م
            </p>
          </div>

          {/* 4. Foreign Currencies */}
          <div className="space-y-1.5 sm:border-r sm:border-slate-200 sm:dark:border-slate-800 sm:pr-6">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Landmark className="h-3.5 w-3.5 text-sky-500" />
                <span>العملات الأجنبية</span>
              </span>
              <span className="font-mono-num">{fxShare.toFixed(1)}%</span>
            </div>
            <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-slate-100">
              {formatEgp(summary.fxValueEgp)} ج.م
            </p>
            <p
              className={`text-xs font-mono-num ${
                summary.fxPnlEgp >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {summary.fxPnlEgp >= 0 ? 'ربح ' : 'خسارة '}
              <span dir="ltr" className="inline-block">
                {summary.fxPnlEgp >= 0 ? '+' : ''}
                {formatEgp(summary.fxPnlEgp)}
              </span>{' '}
              ج.م
            </p>
          </div>
        </div>

        {/* Stacked Allocation Bar */}
        <div className="mt-6">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 flex">
            <div
              style={{ width: `${Math.max(0, cashInHandShare)}%` }}
              className="bg-emerald-500 transition-all duration-300"
              title="الفلوس النقدي (كاش)"
            />
            <div
              style={{ width: `${Math.max(0, walletsBankShare)}%` }}
              className="bg-teal-500 transition-all duration-300"
              title="المحافظ والبنوك"
            />
            <div
              style={{ width: `${Math.max(0, goldShare)}%` }}
              className="bg-amber-500 transition-all duration-300"
              title="الذهب"
            />
            <div
              style={{ width: `${Math.max(0, fxShare)}%` }}
              className="bg-sky-500 transition-all duration-300"
              title="العملات الأجنبية"
            />
          </div>
        </div>
      </section>

      {/* Live Market Rates Strip (Free APIs) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              أسعار الذهب والعملات الحية
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              المصدر: {rates.source} · الأوقية العالمية <span className="font-mono-num">${formatNumber(rates.goldUsdPerOunce, 2)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('alerts')}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline self-start sm:self-center"
          >
            إعداد تنبيهات الأسعار
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-4">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">الدولار الأمريكي (USD)</p>
            <p className="font-mono-num text-base font-bold text-slate-900 dark:text-slate-100">
              {formatNumber(rates.currencies.USD ?? rates.usdToEgp, 2)} ج.م
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">اليورو (EUR)</p>
            <p className="font-mono-num text-base font-bold text-slate-900 dark:text-slate-100">
              {formatNumber(rates.currencies.EUR ?? 0, 2)} ج.م
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">الريال السعودي (SAR)</p>
            <p className="font-mono-num text-base font-bold text-slate-900 dark:text-slate-100">
              {formatNumber(rates.currencies.SAR ?? 0, 2)} ج.م
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">ذهب عيار 24 (جرام)</p>
            <p className="font-mono-num text-base font-bold text-amber-600 dark:text-amber-400">
              {formatEgp(g24)} ج.م
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">ذهب عيار 21 (جرام)</p>
            <p className="font-mono-num text-base font-bold text-amber-600 dark:text-amber-400">
              {formatEgp(g21)} ج.م
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">الجنيه الذهب / عيار 18</p>
            <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-slate-100">
              {formatEgp(gPound)} · {formatEgp(g18)}
            </p>
          </div>
        </div>
      </section>

      {/* Two-column Bottom Grid: Monthly Snapshot + Wallets & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Monthly Summary Card */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                ملخص الشهر الحالي
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                التفاصيل الكاملة
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">الدخل والأرباح</p>
                <p dir="ltr" className="mt-1 font-mono-num text-lg font-bold text-emerald-600 dark:text-emerald-400 text-right">
                  +{formatEgp(monthly.totalIncomeEgp)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">المصروفات</p>
                <p dir="ltr" className="mt-1 font-mono-num text-lg font-bold text-rose-600 dark:text-rose-400 text-right">
                  -{formatEgp(monthly.totalExpensesEgp)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">صافي التدفق</p>
                <p dir="ltr" className="mt-1 font-mono-num text-lg font-bold text-slate-900 dark:text-slate-100 text-right">
                  {monthly.netCashflowEgp >= 0 ? '+' : ''}
                  {formatEgp(monthly.netCashflowEgp)}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              {monthly.expensesByCategory.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  لا توجد مصروفات مسجلة في هذا الشهر حتى الآن.
                </p>
              ) : (
                monthly.expensesByCategory.slice(0, 4).map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {cat.category}
                      </span>
                      <span className="font-mono-num text-slate-600 dark:text-slate-400">
                        {formatEgp(cat.amountEgp)} ج.م · {cat.pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.min(100, cat.pct)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
              أرصدة المحافظ السريعة
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {state.wallets.slice(0, 4).map((w) => {
                const meta = EGYPTIAN_WALLET_PROVIDERS[w.provider];
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {meta.shortNameAr}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono-num">
                        {w.phoneNumber || w.accountHint || 'سيولة'}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-slate-900 dark:text-slate-100 shrink-0 mr-2">
                      {formatEgp(w.balanceEgp)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Recent Transactions */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              أحدث المعاملات
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              عرض السجل
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
            {recentTx.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                لا توجد معاملات مسجلة بعد.
              </p>
            ) : (
              recentTx.map((tx) => {
                const isCredit = tx.type === 'income' || tx.type === 'asset_sell';
                return (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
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
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {tx.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {tx.category} · {new Date(tx.date).toLocaleDateString('ar-EG')}
                        </p>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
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
                          رسوم {formatEgp(tx.feeEgp)} ج.م
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
