import React, { useState } from 'react';
import {
  ArrowDownLeft,
  Banknote,
  Building2,
  Check,
  Copy,
  Pencil,
  PhoneCall,
  Plus,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wallet as WalletIcon,
} from 'lucide-react';
import type {
  SecuritySettings,
  TransactionCategory,
  WalletAccount,
  WalletProviderId,
} from '../types/portfolio';
import {
  buildWalletUssdCode,
  detectEgyptianWalletFromPhone,
  EGYPTIAN_WALLET_PROVIDERS,
  estimateWalletFee,
  isMobileWalletProvider,
  isValidEgyptianMobile,
  normalizeEgyptianPhone,
} from '../utils/egyptianWallets';
import { formatEgp } from '../utils/portfolioMath';
import { ConfirmModal } from './ConfirmModal';
import { SecurityPromptModal } from './SecurityPromptModal';

interface WalletsTransferViewProps {
  wallets: WalletAccount[];
  security: SecuritySettings;
  onAddWallet: (wallet: Omit<WalletAccount, 'id' | 'dailyUsedEgp' | 'monthlyUsedEgp' | 'updatedAt'>) => void;
  onDeleteWallet: (walletId: string) => void;
  onUpdateWalletBalance: (walletId: string, newBalanceEgp: number) => void;
  onExecuteTransferOrWithdrawal: (payload: {
    mode: 'transfer' | 'withdrawal' | 'deposit';
    sourceWalletId: string;
    amountEgp: number;
    feeEgp: number;
    recipientPhone?: string;
    recipientProvider?: WalletProviderId;
    note?: string;
    depositCategory?: TransactionCategory;
    addToCashInHand?: boolean;
  }) => void;
}

export const WalletsTransferView: React.FC<WalletsTransferViewProps> = ({
  wallets,
  security,
  onAddWallet,
  onDeleteWallet,
  onUpdateWalletBalance,
  onExecuteTransferOrWithdrawal,
}) => {
  const [mode, setMode] = useState<'transfer' | 'deposit' | 'withdrawal'>('transfer');
  const [sourceWalletId, setSourceWalletId] = useState<string>(wallets[0]?.id ?? '');
  const [amountInput, setAmountInput] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [depositCategory, setDepositCategory] = useState<TransactionCategory>('استلام تحويل بنكي');
  const [addToCashInHand, setAddToCashInHand] = useState(true);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedUssd, setCopiedUssd] = useState(false);

  // Inline balance editing state
  const [editingWalletId, setEditingWalletId] = useState<string | null>(null);
  const [editingBalanceDraft, setEditingBalanceDraft] = useState('');

  // Add wallet form state
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newProvider, setNewProvider] = useState<WalletProviderId>('vodafone_cash');
  const [newPhone, setNewPhone] = useState('');
  const [newBalance, setNewBalance] = useState('');
  const [addWalletError, setAddWalletError] = useState('');

  // Security & delete prompts
  const [pendingAction, setPendingAction] = useState<{
    mode: 'transfer' | 'withdrawal' | 'deposit';
    sourceWalletId: string;
    amountEgp: number;
    feeEgp: number;
    recipientPhone?: string;
    recipientProvider?: WalletProviderId;
    note?: string;
    depositCategory?: TransactionCategory;
    addToCashInHand?: boolean;
  } | null>(null);
  const [walletToDelete, setWalletToDelete] = useState<WalletAccount | null>(null);

  const hasCashAccount = wallets.some((w) => w.provider === 'cash');
  const hasBankAccount = wallets.some((w) => w.provider === 'bank');

  const isAutoDepositTarget =
    mode === 'deposit' && (sourceWalletId === '__auto_cash__' || sourceWalletId === '__auto_bank__');

  const effectiveSourceId = isAutoDepositTarget
    ? sourceWalletId
    : wallets.some((w) => w.id === sourceWalletId)
      ? sourceWalletId
      : (wallets[0]?.id ?? (mode === 'deposit' ? '__auto_cash__' : ''));
  const sourceWallet = wallets.find((w) => w.id === effectiveSourceId) ?? null;

  const cleanRecipientPhone = normalizeEgyptianPhone(recipientPhone);
  const detectedRecipientProvider =
    mode === 'transfer' ? detectEgyptianWalletFromPhone(cleanRecipientPhone) : null;
  const requiresRecipientMobile =
    mode === 'transfer' && Boolean(sourceWallet && sourceWallet.provider !== 'cash');
  const isPhoneValid = !requiresRecipientMobile || isValidEgyptianMobile(cleanRecipientPhone);

  const numericAmount = Number(amountInput) || 0;
  const estimatedFee =
    mode === 'deposit' || !sourceWallet
      ? 0
      : estimateWalletFee(sourceWallet.provider, detectedRecipientProvider, numericAmount, mode);
  const totalDeduction = mode === 'deposit' ? numericAmount : numericAmount + estimatedFee;
  const generatedUssd =
    mode !== 'deposit' && sourceWallet
      ? buildWalletUssdCode(sourceWallet.provider, mode, cleanRecipientPhone, numericAmount)
      : null;

  const handleCopyUssd = async () => {
    if (!generatedUssd) return;
    try {
      await navigator.clipboard.writeText(generatedUssd);
      setCopiedUssd(true);
      setTimeout(() => setCopiedUssd(false), 2000);
    } catch {
      // Clipboard might be restricted in headless mode; fail silently
    }
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    if (mode !== 'deposit' && !sourceWallet) {
      setFormError('يرجى إضافة محفظة أو حساب أولاً');
      return;
    }
    if (mode === 'deposit' && !sourceWallet && !isAutoDepositTarget) {
      setFormError('يرجى اختيار الحساب المستلم (كاش أو بنكي أو محفظة)');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }
    if (mode === 'transfer' && requiresRecipientMobile && !isValidEgyptianMobile(cleanRecipientPhone)) {
      setFormError('يرجى إدخال رقم موبايل مصري صحيح مكوّن من 11 رقم (010 / 011 / 012 / 015)');
      return;
    }
    if (mode !== 'deposit' && sourceWallet && totalDeduction > sourceWallet.balanceEgp) {
      setFormError(
        `الرصيد غير كافٍ في ${sourceWallet.name}. المطلوب ${formatEgp(totalDeduction)} ج.م والمتاح ${formatEgp(sourceWallet.balanceEgp)} ج.م.`,
      );
      return;
    }

    const payload = {
      mode,
      sourceWalletId: effectiveSourceId,
      amountEgp: numericAmount,
      feeEgp: estimatedFee,
      recipientPhone:
        mode === 'transfer' && isValidEgyptianMobile(cleanRecipientPhone)
          ? cleanRecipientPhone
          : undefined,
      recipientProvider: detectedRecipientProvider ?? undefined,
      note: note.trim() || undefined,
      depositCategory: mode === 'deposit' ? depositCategory : undefined,
      addToCashInHand:
        mode === 'withdrawal' && sourceWallet && sourceWallet.provider !== 'cash'
          ? addToCashInHand
          : undefined,
    };

    if (mode !== 'deposit' && security.pinEnabled && security.requireAuthOnTransfer) {
      setPendingAction(payload);
      return;
    }

    completeTransfer(payload);
  };

  const completeTransfer = (payload: NonNullable<typeof pendingAction>) => {
    onExecuteTransferOrWithdrawal(payload);
    setPendingAction(null);
    setAmountInput('');
    setRecipientPhone('');
    setNote('');
    setSuccessMsg(
      payload.mode === 'deposit'
        ? `تم تسجيل استقبال وإضافة ${formatEgp(payload.amountEgp)} ج.م بنجاح`
        : payload.mode === 'transfer'
          ? `تم تسجيل التحويل بمبلغ ${formatEgp(payload.amountEgp)} ج.م بنجاح`
          : `تم تسجيل السحب النقدي بمبلغ ${formatEgp(payload.amountEgp)} ج.م بنجاح`,
    );
  };

  const handleCreateWallet = (e: React.FormEvent) => {
    e.preventDefault();
    setAddWalletError('');

    const bal = Number(newBalance);
    if (!newWalletName.trim()) {
      setAddWalletError('يرجى كتابة اسم المحفظة');
      return;
    }
    if (!Number.isFinite(bal) || bal < 0) {
      setAddWalletError('يرجى إدخال رصيد ابتدائي صحيح');
      return;
    }

    const cleanPhone = normalizeEgyptianPhone(newPhone);
    if (isMobileWalletProvider(newProvider) && !isValidEgyptianMobile(cleanPhone)) {
      setAddWalletError('يرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010/011/012/015)');
      return;
    }

    const detected = isMobileWalletProvider(newProvider)
      ? detectEgyptianWalletFromPhone(cleanPhone) ?? newProvider
      : newProvider;

    onAddWallet({
      name: newWalletName.trim(),
      provider: detected,
      phoneNumber: isMobileWalletProvider(newProvider) ? cleanPhone : undefined,
      accountHint: !isMobileWalletProvider(newProvider) ? newPhone.trim() || undefined : undefined,
      balanceEgp: bal,
    });

    setNewWalletName('');
    setNewPhone('');
    setNewBalance('');
    setShowAddWallet(false);
  };

  const handleNewPhoneChange = (val: string) => {
    setNewPhone(val);
    const autoDetected = detectEgyptianWalletFromPhone(val);
    if (autoDetected) {
      setNewProvider(autoDetected);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Smart Transfer, Deposit & Cash Withdrawal Form */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                تحويل، استقبال، وسحب أموال
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                إدارة التحويلات أو استقبال أموال على البنك والكاش والمحافظ
              </p>
            </div>
            {mode === 'deposit' ? (
              <ArrowDownLeft className="h-5 w-5 text-emerald-500" />
            ) : (
              <Send className="h-5 w-5 text-emerald-500" />
            )}
          </div>

          {/* Mode Toggle: Transfer / Deposit / Withdrawal */}
          <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('transfer');
                setFormError('');
                setSuccessMsg('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'transfer'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              تحويل لمحفظة
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('deposit');
                setFormError('');
                setSuccessMsg('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'deposit'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              استقبال / إيداع
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('withdrawal');
                setFormError('');
                setSuccessMsg('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'withdrawal'
                  ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              سحب نقدي (ATM)
            </button>
          </div>

          <form onSubmit={handleTransferSubmit} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="transfer-source-wallet"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                {mode === 'deposit' ? 'استلام الفلوس في حساب / محفظة:' : 'اختر المحفظة أو الحساب الذي معك'}
              </label>
              <select
                id="transfer-source-wallet"
                value={effectiveSourceId}
                onChange={(e) => setSourceWalletId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} — الرصيد: {formatEgp(w.balanceEgp)} ج.م
                  </option>
                ))}
                {mode === 'deposit' && !hasCashAccount && (
                  <option value="__auto_cash__">كاش في اليد (إنشاء خانة نقدي تلقائياً)</option>
                )}
                {mode === 'deposit' && !hasBankAccount && (
                  <option value="__auto_bank__">حساب بنكي (إنشاء حساب بنكي تلقائياً)</option>
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="transfer-amount"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                {mode === 'deposit' ? 'المبلغ المستلم (ج.م)' : 'المبلغ المطلوب (ج.م)'}
              </label>
              <input
                id="transfer-amount"
                type="number"
                min="1"
                step="1"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="مثال: 500"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-base font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {mode === 'deposit' && (
              <div>
                <label
                  htmlFor="deposit-category"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  نوع الإيداع / الاستقبال
                </label>
                <select
                  id="deposit-category"
                  value={depositCategory}
                  onChange={(e) => setDepositCategory(e.target.value as TransactionCategory)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="استلام تحويل بنكي">استلام تحويل بنكي</option>
                  <option value="استلام من شخص">استلام فلوس من شخص</option>
                  <option value="راتب وعمل">راتب وعمل</option>
                  <option value="أرباح استثمار">أرباح استثمار</option>
                  <option value="أخرى">إيداع / أخرى</option>
                </select>
              </div>
            )}

            {mode === 'transfer' && requiresRecipientMobile && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="transfer-recipient-phone"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    رقم المحفظة المستلمة (تحديد تلقائي للشبكة)
                  </label>
                  {detectedRecipientProvider && (
                    <span
                      data-testid="detected-carrier-label"
                      className="text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                    >
                      {EGYPTIAN_WALLET_PROVIDERS[detectedRecipientProvider].nameAr}
                    </span>
                  )}
                </div>
                <input
                  id="transfer-recipient-phone"
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="010xxxxxxxx / 011 / 012 / 015"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-base font-mono-num text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {cleanRecipientPhone.length >= 3 && !detectedRecipientProvider && (
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    يجب أن يبدأ الرقم المصري بـ 010 (فودافون) أو 011 (اتصالات) أو 012 (أورنج) أو 015 (وي)
                  </p>
                )}
              </div>
            )}

            {mode === 'withdrawal' && sourceWallet && sourceWallet.provider !== 'cash' && (
              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addToCashInHand}
                  onChange={(e) => setAddToCashInHand(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                <span>إضافة المبلغ المسحوب تلقائياً إلى الفلوس النقدي (كاش في اليد)</span>
              </label>
            )}

            <div>
              <label
                htmlFor="transfer-note"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                {mode === 'deposit' ? 'من المرسل / البيان (اختياري)' : 'بيان / ملاحظة (اختياري)'}
              </label>
              <input
                id="transfer-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  mode === 'deposit'
                    ? 'مثال: تحويل بنكي من أحمد / قبض كاش'
                    : mode === 'transfer'
                      ? 'مثال: سداد قسط / مصاريف'
                      : 'مثال: سحب من ماكينة ATM'
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Fee & USSD Preview */}
            {mode !== 'deposit' ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">الرسوم التقديرية</span>
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                    {formatEgp(estimatedFee)} ج.م
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">إجمالي المخصوم من الرصيد</span>
                  <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
                    {formatEgp(totalDeduction)} ج.م
                  </span>
                </div>

                {generatedUssd && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-slate-500 dark:text-slate-400">كود التنفيذ السريع (USSD)</p>
                      <p
                        data-testid="ussd-preview"
                        dir="ltr"
                        className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400 truncate mt-0.5"
                      >
                        {generatedUssd}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleCopyUssd}
                        aria-label="نسخ كود USSD"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedUssd ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedUssd ? 'تم النسخ' : 'نسخ'}</span>
                      </button>
                      <a
                        href={`tel:${encodeURIComponent(generatedUssd)}`}
                        aria-label="اتصال لتنفيذ الكود على الهاتف"
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        <span>اتصال</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-sky-500/10 border border-sky-500/20 p-3.5 flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  إجمالي المضاف للرصيد
                </span>
                <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                  +{formatEgp(numericAmount)} ج.م
                </span>
              </div>
            )}

            {formError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
            )}
            {successMsg && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{successMsg}</p>
            )}

            <button
              type="submit"
              disabled={mode !== 'deposit' && (!sourceWallet || (requiresRecipientMobile && !isPhoneValid && recipientPhone.length > 0))}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              {mode !== 'deposit' && security.pinEnabled && security.requireAuthOnTransfer && (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>
                {mode === 'deposit'
                  ? 'تأكيد الاستقبال وإضافة الرصيد'
                  : mode === 'transfer'
                    ? 'تأكيد التحويل وخصم المبلغ'
                    : 'تأكيد السحب النقدي'}
              </span>
            </button>
          </form>
        </section>

        {/* Egyptian E-Wallets & Cash Accounts List */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                محافظي وحساباتي ({wallets.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                دعم كامل لفودافون كاش، اتصالات كاش، أورنج كاش، وي باي، إنستاباي، والنقدي
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddWallet((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة محفظة</span>
            </button>
          </div>

          {showAddWallet && (
            <form
              onSubmit={handleCreateWallet}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                إضافة محفظة إلكترونية أو حساب جديد
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="new-wallet-name"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    اسم المحفظة
                  </label>
                  <input
                    id="new-wallet-name"
                    type="text"
                    value={newWalletName}
                    onChange={(e) => setNewWalletName(e.target.value)}
                    placeholder="مثال: أورنج كاش الشخصي"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-wallet-provider"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    النوع / المزود
                  </label>
                  <select
                    id="new-wallet-provider"
                    value={newProvider}
                    onChange={(e) => setNewProvider(e.target.value as WalletProviderId)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {Object.values(EGYPTIAN_WALLET_PROVIDERS).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="new-wallet-phone"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    {isMobileWalletProvider(newProvider) ? 'رقم الموبايل المصري' : 'رقم الحساب أو الوصف'}
                  </label>
                  <input
                    id="new-wallet-phone"
                    type="text"
                    dir="ltr"
                    value={newPhone}
                    onChange={(e) => handleNewPhoneChange(e.target.value)}
                    placeholder={isMobileWalletProvider(newProvider) ? '012xxxxxxxx' : 'مثال: CIB ****4321'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono-num text-right text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-wallet-balance"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    الرصيد الحالي (ج.م)
                  </label>
                  <input
                    id="new-wallet-balance"
                    type="number"
                    min="0"
                    step="0.01"
                    value={newBalance}
                    onChange={(e) => setNewBalance(e.target.value)}
                    placeholder="5000"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {addWalletError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{addWalletError}</p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddWallet(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  حفظ المحفظة
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {wallets.map((wallet) => {
              const meta = EGYPTIAN_WALLET_PROVIDERS[wallet.provider];
              const isSelected = wallet.id === effectiveSourceId;
              const monthlyPct =
                meta.monthlyLimitEgp > 0
                  ? Math.min(100, (wallet.monthlyUsedEgp / meta.monthlyLimitEgp) * 100)
                  : 0;

              return (
                <div
                  key={wallet.id}
                  data-testid={`wallet-card-${wallet.id}`}
                  className={`rounded-2xl border p-5 transition-colors bg-white dark:bg-slate-900 ${
                    isSelected
                      ? 'border-emerald-500 dark:border-emerald-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: meta.accentHex }}
                      >
                        {wallet.provider === 'cash' ? (
                          <Banknote className="h-5 w-5" />
                        ) : wallet.provider === 'bank' ? (
                          <Building2 className="h-5 w-5" />
                        ) : isMobileWalletProvider(wallet.provider) ? (
                          <Smartphone className="h-5 w-5" />
                        ) : (
                          <WalletIcon className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {wallet.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {meta.shortNameAr}
                          {wallet.phoneNumber || wallet.accountHint ? (
                            <>
                              {' · '}
                              <span dir="ltr" className="font-mono-num inline-block">
                                {wallet.phoneNumber || wallet.accountHint}
                              </span>
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    {wallets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setWalletToDelete(wallet)}
                        aria-label={`حذف محفظة ${wallet.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {editingWalletId === wallet.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = Number(editingBalanceDraft);
                        if (!Number.isFinite(val) || val < 0) return;
                        onUpdateWalletBalance(wallet.id, val);
                        setEditingWalletId(null);
                      }}
                      className="mt-4 flex items-center gap-2"
                    >
                      <label htmlFor={`edit-bal-${wallet.id}`} className="sr-only">
                        تعديل رصيد {wallet.name}
                      </label>
                      <input
                        id={`edit-bal-${wallet.id}`}
                        type="number"
                        min="0"
                        step="0.01"
                        autoFocus
                        value={editingBalanceDraft}
                        onChange={(e) => setEditingBalanceDraft(e.target.value)}
                        className="w-full rounded-lg border border-emerald-500 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                      >
                        حفظ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingWalletId(null)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap"
                      >
                        إلغاء
                      </button>
                    </form>
                  ) : (
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {formatEgp(wallet.balanceEgp)} <span className="text-xs font-normal text-slate-500">ج.م</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWalletId(wallet.id);
                            setEditingBalanceDraft(String(wallet.balanceEgp));
                          }}
                          aria-label={`تعديل رصيد ${wallet.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSourceWalletId(wallet.id)}
                          className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${
                            isSelected
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {isSelected ? 'مختارة' : 'اختيار'}
                        </button>
                      </div>
                    </div>
                  )}

                  {meta.monthlyLimitEgp > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>الحد الشهري المستخدم</span>
                        <span className="font-mono-num">
                          {formatEgp(wallet.monthlyUsedEgp)} / {formatEgp(meta.monthlyLimitEgp)} ج.م
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${monthlyPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <SecurityPromptModal
        open={Boolean(pendingAction)}
        security={security}
        actionTitle={
          pendingAction
            ? `تأكيد ${pendingAction.mode === 'transfer' ? 'تحويل' : 'سحب'} مبلغ ${formatEgp(pendingAction.amountEgp)} ج.م`
            : ''
        }
        onSuccess={() => pendingAction && completeTransfer(pendingAction)}
        onCancel={() => setPendingAction(null)}
      />

      <ConfirmModal
        open={Boolean(walletToDelete)}
        title="حذف المحفظة"
        description={`هل أنت متأكد من حذف "${walletToDelete?.name}"؟ لن يتم حذف سجل المعاملات السابقة المرتبط بها.`}
        confirmLabel="حذف المحفظة"
        destructive
        onConfirm={() => {
          if (walletToDelete) onDeleteWallet(walletToDelete.id);
          setWalletToDelete(null);
        }}
        onCancel={() => setWalletToDelete(null)}
      />
    </div>
  );
};
