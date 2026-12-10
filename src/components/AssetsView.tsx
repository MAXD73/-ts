import React, { useState } from 'react';
import { Coins, Globe2, Plus, Trash2 } from 'lucide-react';
import type {
  CurrencyHolding,
  ForeignCurrencyCode,
  GoldHolding,
  GoldKarat,
  MarketRates,
} from '../types/portfolio';
import {
  formatEgp,
  formatNumber,
  getCurrencyHoldingMetrics,
  getEffectiveGoldPriceEgp,
  getGoldHoldingMetrics,
} from '../utils/portfolioMath';
import { ConfirmModal } from './ConfirmModal';

interface AssetsViewProps {
  goldHoldings: GoldHolding[];
  currencyHoldings: CurrencyHolding[];
  rates: MarketRates;
  localGoldPremiumPct: number;
  onUpdateLocalGoldPremium: (pct: number) => void;
  onAddGold: (item: Omit<GoldHolding, 'id'>) => void;
  onDeleteGold: (id: string) => void;
  onAddCurrency: (item: Omit<CurrencyHolding, 'id'>) => void;
  onDeleteCurrency: (id: string) => void;
}

const KARAT_LABELS: Record<GoldKarat, string> = {
  '24': 'عيار 24 (سبائك)',
  '21': 'عيار 21',
  '18': 'عيار 18',
  pound: 'جنيه ذهب (8 جم عيار 21)',
};

const CURRENCY_LABELS: Record<ForeignCurrencyCode, string> = {
  USD: 'دولار أمريكي (USD)',
  EUR: 'يورو (EUR)',
  SAR: 'ريال سعودي (SAR)',
  AED: 'درهم إماراتي (AED)',
  GBP: 'جنيه إسترليني (GBP)',
  KWD: 'دينار كويتي (KWD)',
  QAR: 'ريال قطري (QAR)',
};

export const AssetsView: React.FC<AssetsViewProps> = ({
  goldHoldings,
  currencyHoldings,
  rates,
  localGoldPremiumPct,
  onUpdateLocalGoldPremium,
  onAddGold,
  onDeleteGold,
  onAddCurrency,
  onDeleteCurrency,
}) => {
  const [showAddGold, setShowAddGold] = useState(false);
  const [goldLabel, setGoldLabel] = useState('');
  const [goldKarat, setGoldKarat] = useState<GoldKarat>('21');
  const [goldQty, setGoldQty] = useState('');
  const [goldBuyPrice, setGoldBuyPrice] = useState('');
  const [goldError, setGoldError] = useState('');

  const [showAddFx, setShowAddFx] = useState(false);
  const [fxCode, setFxCode] = useState<ForeignCurrencyCode>('USD');
  const [fxAmount, setFxAmount] = useState('');
  const [fxBuyRate, setFxBuyRate] = useState('');
  const [fxNote, setFxNote] = useState('');
  const [fxError, setFxError] = useState('');

  const [itemToDelete, setItemToDelete] = useState<{
    kind: 'gold' | 'fx';
    id: string;
    name: string;
  } | null>(null);

  const handleCreateGold = (e: React.FormEvent) => {
    e.preventDefault();
    setGoldError('');
    const qty = Number(goldQty);
    const buyPrice = Number(goldBuyPrice);
    if (!goldLabel.trim()) {
      setGoldError('يرجى كتابة وصف قطعة أو سبيكة الذهب');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setGoldError('يرجى إدخال الكمية / الوزن بشكل صحيح');
      return;
    }
    if (!Number.isFinite(buyPrice) || buyPrice <= 0) {
      setGoldError('يرجى إدخال متوسط سعر الشراء بالجنيه');
      return;
    }

    onAddGold({
      label: goldLabel.trim(),
      karat: goldKarat,
      quantity: qty,
      avgBuyPriceEgp: buyPrice,
      purchasedAt: new Date().toISOString().slice(0, 10),
    });

    setGoldLabel('');
    setGoldQty('');
    setGoldBuyPrice('');
    setShowAddGold(false);
  };

  const handleCreateFx = (e: React.FormEvent) => {
    e.preventDefault();
    setFxError('');
    const amt = Number(fxAmount);
    const buyRate = Number(fxBuyRate);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFxError('يرجى إدخال المبلغ بالعملة الأجنبية');
      return;
    }
    if (!Number.isFinite(buyRate) || buyRate <= 0) {
      setFxError('يرجى إدخال متوسط سعر الشراء بالجنيه');
      return;
    }

    onAddCurrency({
      currency: fxCode,
      amount: amt,
      avgBuyRateEgp: buyRate,
      note: fxNote.trim() || undefined,
    });

    setFxAmount('');
    setFxBuyRate('');
    setFxNote('');
    setShowAddFx(false);
  };

  return (
    <div className="space-y-6">
      {/* Gold Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                مدخرات الذهب
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                سعر عيار 24: <span className="font-mono-num">{formatEgp(getEffectiveGoldPriceEgp('24', rates))}</span> · عيار 21:{' '}
                <span className="font-mono-num">{formatEgp(getEffectiveGoldPriceEgp('21', rates))}</span> ج.م
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="gold-premium-input"
                className="text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap"
              >
                فارق السوق المحلي (%)
              </label>
              <input
                id="gold-premium-input"
                type="number"
                step="0.5"
                min="-15"
                max="30"
                value={localGoldPremiumPct}
                onChange={(e) => onUpdateLocalGoldPremium(Number(e.target.value) || 0)}
                className="w-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1.5 text-xs font-mono-num text-center text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddGold((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة ذهب</span>
            </button>
          </div>
        </div>

        {showAddGold && (
          <form
            onSubmit={handleCreateGold}
            className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label
                  htmlFor="gold-label-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  الوصف
                </label>
                <input
                  id="gold-label-input"
                  type="text"
                  value={goldLabel}
                  onChange={(e) => setGoldLabel(e.target.value)}
                  placeholder="مثال: سبيكة 10 جرام"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="gold-karat-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  العيار
                </label>
                <select
                  id="gold-karat-select"
                  value={goldKarat}
                  onChange={(e) => setGoldKarat(e.target.value as GoldKarat)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  {Object.entries(KARAT_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="gold-qty-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  {goldKarat === 'pound' ? 'عدد الجنيهات' : 'الوزن بالجرام'}
                </label>
                <input
                  id="gold-qty-input"
                  type="number"
                  step="0.01"
                  min="0.1"
                  value={goldQty}
                  onChange={(e) => setGoldQty(e.target.value)}
                  placeholder="10"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label
                  htmlFor="gold-buy-price-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  {goldKarat === 'pound' ? 'سعر شراء الجنيه (ج.م)' : 'سعر شراء الجرام (ج.م)'}
                </label>
                <input
                  id="gold-buy-price-input"
                  type="number"
                  step="1"
                  min="1"
                  value={goldBuyPrice}
                  onChange={(e) => setGoldBuyPrice(e.target.value)}
                  placeholder="4800"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                />
              </div>
            </div>
            {goldError && <p className="text-xs text-rose-600 dark:text-rose-400">{goldError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddGold(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                حفظ الذهب
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 font-medium">البند والعيار</th>
                <th className="py-3 font-medium">الكمية</th>
                <th className="py-3 font-medium">تكلفة الشراء</th>
                <th className="py-3 font-medium">القيمة الحالية</th>
                <th className="py-3 font-medium">الربح / الخسارة</th>
                <th className="py-3 font-medium text-left">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {goldHoldings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    لم تقم بإضافة أي مدخرات ذهبية بعد.
                  </td>
                </tr>
              ) : (
                goldHoldings.map((g) => {
                  const m = getGoldHoldingMetrics(g, rates);
                  return (
                    <tr key={g.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{g.label}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {KARAT_LABELS[g.karat]}
                        </p>
                      </td>
                      <td className="py-3.5 font-mono-num text-slate-700 dark:text-slate-300">
                        {formatNumber(g.quantity)} {g.karat === 'pound' ? 'جنيه' : 'جم'}
                      </td>
                      <td className="py-3.5 font-mono-num text-slate-600 dark:text-slate-400">
                        {formatEgp(m.costBasisEgp)} ج.م
                      </td>
                      <td className="py-3.5 font-mono-num font-bold text-slate-900 dark:text-slate-100">
                        {formatEgp(m.currentValueEgp)} ج.م
                      </td>
                      <td
                        className={`py-3.5 font-mono-num font-semibold ${
                          m.profitLossEgp >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {m.profitLossEgp >= 0 ? '+' : ''}
                        {formatEgp(m.profitLossEgp)} ({m.profitLossPct.toFixed(1)}%)
                      </td>
                      <td className="py-3.5 text-left">
                        <button
                          type="button"
                          onClick={() => setItemToDelete({ kind: 'gold', id: g.id, name: g.label })}
                          aria-label={`حذف ${g.label}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Foreign Currencies Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Globe2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                العملات الأجنبية
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تقييم تلقائي وفق أسعار الصرف الحية مقابل الجنيه المصري
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddFx((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors whitespace-nowrap self-start sm:self-center"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة عملة أجنبية</span>
          </button>
        </div>

        {showAddFx && (
          <form
            onSubmit={handleCreateFx}
            className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label
                  htmlFor="fx-code-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  العملة
                </label>
                <select
                  id="fx-code-select"
                  value={fxCode}
                  onChange={(e) => setFxCode(e.target.value as ForeignCurrencyCode)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  {Object.entries(CURRENCY_LABELS).map(([code, lbl]) => (
                    <option key={code} value={code}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="fx-amount-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  المبلغ
                </label>
                <input
                  id="fx-amount-input"
                  type="number"
                  step="0.01"
                  min="1"
                  value={fxAmount}
                  onChange={(e) => setFxAmount(e.target.value)}
                  placeholder="1000"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label
                  htmlFor="fx-buy-rate-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  متوسط سعر الشراء (ج.م)
                </label>
                <input
                  id="fx-buy-rate-input"
                  type="number"
                  step="0.01"
                  min="0.1"
                  value={fxBuyRate}
                  onChange={(e) => setFxBuyRate(e.target.value)}
                  placeholder="48.50"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label
                  htmlFor="fx-note-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  ملاحظة (اختياري)
                </label>
                <input
                  id="fx-note-input"
                  type="text"
                  value={fxNote}
                  onChange={(e) => setFxNote(e.target.value)}
                  placeholder="حساب دولاري"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </div>
            </div>
            {fxError && <p className="text-xs text-rose-600 dark:text-rose-400">{fxError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddFx(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                حفظ العملة
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 font-medium">العملة</th>
                <th className="py-3 font-medium">الرصيد</th>
                <th className="py-3 font-medium">سعر الشراء / الحالي</th>
                <th className="py-3 font-medium">القيمة بالجنيه</th>
                <th className="py-3 font-medium">الربح / الخسارة</th>
                <th className="py-3 font-medium text-left">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {currencyHoldings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    لا توجد عملات أجنبية مسجلة حالياً.
                  </td>
                </tr>
              ) : (
                currencyHoldings.map((fx) => {
                  const m = getCurrencyHoldingMetrics(fx, rates);
                  return (
                    <tr key={fx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {CURRENCY_LABELS[fx.currency]}
                        </p>
                        {fx.note && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">{fx.note}</p>
                        )}
                      </td>
                      <td className="py-3.5 font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                        {formatNumber(fx.amount, 2)} {fx.currency}
                      </td>
                      <td className="py-3.5 font-mono-num text-xs text-slate-600 dark:text-slate-400">
                        {formatNumber(fx.avgBuyRateEgp, 2)} → {formatNumber(m.currentRateEgp, 2)} ج.م
                      </td>
                      <td className="py-3.5 font-mono-num font-bold text-slate-900 dark:text-slate-100">
                        {formatEgp(m.currentValueEgp)} ج.م
                      </td>
                      <td
                        className={`py-3.5 font-mono-num font-semibold ${
                          m.profitLossEgp >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {m.profitLossEgp >= 0 ? '+' : ''}
                        {formatEgp(m.profitLossEgp)} ({m.profitLossPct.toFixed(1)}%)
                      </td>
                      <td className="py-3.5 text-left">
                        <button
                          type="button"
                          onClick={() =>
                            setItemToDelete({
                              kind: 'fx',
                              id: fx.id,
                              name: `${formatNumber(fx.amount)} ${fx.currency}`,
                            })
                          }
                          aria-label={`حذف ${fx.currency}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(itemToDelete)}
        title="تأكيد الحذف"
        description={`هل تريد حذف "${itemToDelete?.name}" من محفظة الأصول؟`}
        confirmLabel="حذف"
        destructive
        onConfirm={() => {
          if (itemToDelete) {
            if (itemToDelete.kind === 'gold') onDeleteGold(itemToDelete.id);
            else onDeleteCurrency(itemToDelete.id);
          }
          setItemToDelete(null);
        }}
        onCancel={() => setItemToDelete(null)}
      />
    </div>
  );
};
