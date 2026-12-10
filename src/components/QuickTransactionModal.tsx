import React, { useState } from 'react';
import { Banknote, Building2, FileText, Smartphone, X } from 'lucide-react';
import type { TransactionCategory, TransactionType, WalletAccount } from '../types/portfolio';
import { isMobileWalletProvider } from '../utils/egyptianWallets';
import { formatEgp, type QuickTxAccountChannel } from '../utils/portfolioMath';

interface QuickTransactionModalProps {
  open: boolean;
  wallets: WalletAccount[];
  onClose: () => void;
  onSubmit: (payload: {
    type: TransactionType;
    category: TransactionCategory;
    title: string;
    amountEgp: number;
    accountChannel: QuickTxAccountChannel;
    walletId?: string;
    date: string;
    notes?: string;
  }) => void;
}

const CATEGORIES_BY_TYPE: Record<'income' | 'expense', TransactionCategory[]> = {
  income: ['استلام تحويل بنكي', 'استلام من شخص', 'راتب وعمل', 'أرباح استثمار', 'أخرى'],
  expense: ['مشتريات ومعيشة', 'فواتير واشتراكات', 'سحب نقدي', 'تحويل محفظة', 'أخرى'],
};

export const QuickTransactionModal: React.FC<QuickTransactionModalProps> = ({
  open,
  wallets,
  onClose,
  onSubmit,
}) => {
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState<TransactionCategory>('مشتريات ومعيشة');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [accountChannel, setAccountChannel] = useState<QuickTxAccountChannel>('cash');
  const [walletId, setWalletId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const cashAccount = wallets.find((w) => w.provider === 'cash');
  const bankAccounts = wallets.filter((w) => w.provider === 'bank' || w.provider === 'instapay');
  const eWalletAccounts = wallets.filter((w) => isMobileWalletProvider(w.provider));

  const effectiveWalletId = (() => {
    if (accountChannel === 'cash') {
      return cashAccount?.id;
    }
    if (accountChannel === 'bank') {
      if (bankAccounts.some((w) => w.id === walletId)) return walletId;
      return bankAccounts[0]?.id;
    }
    if (accountChannel === 'ewallet') {
      if (eWalletAccounts.some((w) => w.id === walletId)) return walletId;
      return eWalletAccounts[0]?.id;
    }
    return undefined;
  })();

  const handleTypeChange = (next: 'income' | 'expense') => {
    setTxType(next);
    setCategory(CATEGORIES_BY_TYPE[next][0]);
  };

  const handleChannelChange = (next: QuickTxAccountChannel) => {
    setAccountChannel(next);
    setError('');
    if (next === 'bank') {
      setWalletId(bankAccounts[0]?.id ?? '');
      if (txType === 'income' && category === 'مشتريات ومعيشة') {
        setCategory('استلام تحويل بنكي');
      }
    } else if (next === 'ewallet') {
      setWalletId(eWalletAccounts[0]?.id ?? '');
    } else if (next === 'cash') {
      setWalletId(cashAccount?.id ?? '');
    } else {
      setWalletId('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numAmount = Number(amount);
    if (!title.trim()) {
      setError('يرجى كتابة وصف المعاملة');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }
    if (accountChannel === 'ewallet' && !effectiveWalletId) {
      setError('لا توجد محفظة إلكترونية مسجلة حالياً، يمكنك اختيار «كاش في اليد» أو «حساب بنكي» أو «بدون محفظة»');
      return;
    }

    onSubmit({
      type: txType,
      category,
      title: title.trim(),
      amountEgp: numAmount,
      accountChannel,
      walletId: effectiveWalletId,
      date: new Date(`${date}T12:00:00`).toISOString(),
      notes: notes.trim() || undefined,
    });

    setTitle('');
    setAmount('');
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-tx-title"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="quick-tx-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
            تسجيل معاملة أو استقبال أموال
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة تسجيل المعاملة"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => handleTypeChange('expense')}
            className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
              txType === 'expense'
                ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            مصروف / دفع (خصم)
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('income')}
            className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
              txType === 'income'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            دخل / استقبال فلوس (إضافة)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Payment / Receipt Channel Pills */}
          <div>
            <p className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              {txType === 'income' ? 'تم استلام المبلغ في:' : 'تم الدفع من:'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                data-testid="channel-cash"
                onClick={() => handleChannelChange('cash')}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  accountChannel === 'cash'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>كاش في اليد</span>
              </button>

              <button
                type="button"
                data-testid="channel-bank"
                onClick={() => handleChannelChange('bank')}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  accountChannel === 'bank'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Building2 className="h-4 w-4" />
                <span>حساب بنكي</span>
              </button>

              <button
                type="button"
                data-testid="channel-ewallet"
                onClick={() => handleChannelChange('ewallet')}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  accountChannel === 'ewallet'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>محفظة إلكترونية</span>
              </button>

              <button
                type="button"
                data-testid="channel-none"
                onClick={() => handleChannelChange('none')}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors ${
                  accountChannel === 'none'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>بدون محفظة</span>
              </button>
            </div>

            {accountChannel === 'cash' && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {cashAccount
                  ? `رصيد الفلوس النقدي الحالي: ${formatEgp(cashAccount.balanceEgp)} ج.م`
                  : 'سيتم إنشاء خانة الفلوس النقدي (كاش) وتحديث رصيدها تلقائياً.'}
              </p>
            )}

            {accountChannel === 'bank' && (
              <div className="mt-2">
                {bankAccounts.length > 0 ? (
                  <select
                    id="quick-tx-bank"
                    aria-label="اختيار الحساب البنكي"
                    value={effectiveWalletId ?? ''}
                    onChange={(e) => setWalletId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {bankAccounts.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatEgp(w.balanceEgp)} ج.م)
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    سيتم إنشاء «حساب بنكي» تلقائياً وإضافة/خصم المبلغ منه دون حاجة لإعداد مسبق.
                  </p>
                )}
              </div>
            )}

            {accountChannel === 'ewallet' && (
              <div className="mt-2">
                {eWalletAccounts.length > 0 ? (
                  <select
                    id="quick-tx-wallet"
                    aria-label="اختيار المحفظة الإلكترونية"
                    value={effectiveWalletId ?? ''}
                    onChange={(e) => setWalletId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {eWalletAccounts.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatEgp(w.balanceEgp)} ج.م)
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    لا توجد محافظ موبايل مضافة حالياً. يمكنك استخدام «كاش في اليد» أو «حساب بنكي» أو «بدون محفظة».
                  </p>
                )}
              </div>
            )}

            {accountChannel === 'none' && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                سيتم تسجيل المعاملة في الملخص الشهري والسجل فقط دون ربطها بأي محفظة أو تعديل أرصدة.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="quick-tx-amount"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                المبلغ (ج.م)
              </label>
              <input
                id="quick-tx-amount"
                type="number"
                step="0.01"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="مثال: 750"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="quick-tx-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                التاريخ
              </label>
              <input
                id="quick-tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="quick-tx-title-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                الوصف
              </label>
              <input
                id="quick-tx-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  txType === 'income'
                    ? 'مثال: تحويل بنكي من محمد / استلام نقدي'
                    : 'مثال: مشتريات نقدية / مصاريف يومية'
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="quick-tx-category"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                التصنيف
              </label>
              <select
                id="quick-tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {CATEGORIES_BY_TYPE[txType].map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-tx-notes"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              ملاحظات (اختياري)
            </label>
            <input
              id="quick-tx-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="تفاصيل إضافية (مثل اسم المحوّل أو رقم العملية)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              حفظ المعاملة
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
