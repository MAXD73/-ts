import type {
  AlertAssetKey,
  CurrencyHolding,
  GoldHolding,
  GoldKarat,
  MarketRates,
  PortfolioState,
  PriceAlertRule,
  TransactionCategory,
  TransactionRecord,
  TransactionType,
  TriggeredAlert,
  WalletAccount,
} from '../types/portfolio';

export function getEffectiveGoldPriceEgp(
  karat: GoldKarat,
  rates: MarketRates,
  premiumPct = rates.localGoldPremiumPct ?? 0,
): number {
  const multiplier = 1 + premiumPct / 100;
  switch (karat) {
    case '24':
      return rates.gold24kEgp * multiplier;
    case '21':
      return rates.gold21kEgp * multiplier;
    case '18':
      return rates.gold18kEgp * multiplier;
    case 'pound':
      return rates.goldPoundEgp * multiplier;
  }
}

export function getGoldHoldingMetrics(holding: GoldHolding, rates: MarketRates) {
  const currentUnitPriceEgp = getEffectiveGoldPriceEgp(holding.karat, rates);
  const currentValueEgp = holding.quantity * currentUnitPriceEgp;
  const costBasisEgp = holding.quantity * holding.avgBuyPriceEgp;
  const profitLossEgp = currentValueEgp - costBasisEgp;
  const profitLossPct = costBasisEgp > 0 ? (profitLossEgp / costBasisEgp) * 100 : 0;

  return {
    currentUnitPriceEgp,
    currentValueEgp,
    costBasisEgp,
    profitLossEgp,
    profitLossPct,
  };
}

export function getCurrencyHoldingMetrics(holding: CurrencyHolding, rates: MarketRates) {
  const currentRateEgp = rates.currencies[holding.currency] ?? holding.avgBuyRateEgp;
  const currentValueEgp = holding.amount * currentRateEgp;
  const costBasisEgp = holding.amount * holding.avgBuyRateEgp;
  const profitLossEgp = currentValueEgp - costBasisEgp;
  const profitLossPct = costBasisEgp > 0 ? (profitLossEgp / costBasisEgp) * 100 : 0;

  return {
    currentRateEgp,
    currentValueEgp,
    costBasisEgp,
    profitLossEgp,
    profitLossPct,
  };
}

export interface PortfolioSummary {
  cashInHandEgp: number;
  eWalletsAndBankEgp: number;
  cashAndWalletsEgp: number;
  eWalletsOnlyEgp: number;
  goldValueEgp: number;
  goldCostEgp: number;
  goldPnlEgp: number;
  fxValueEgp: number;
  fxCostEgp: number;
  fxPnlEgp: number;
  totalNetWorthEgp: number;
  totalAssetPnlEgp: number;
  totalAssetPnlPct: number;
}

export function calculatePortfolioSummary(
  state: Pick<PortfolioState, 'wallets' | 'goldHoldings' | 'currencyHoldings'>,
  rates: MarketRates,
): PortfolioSummary {
  let cashInHandEgp = 0;
  let eWalletsAndBankEgp = 0;
  let cashAndWalletsEgp = 0;
  let eWalletsOnlyEgp = 0;

  for (const w of state.wallets) {
    cashAndWalletsEgp += w.balanceEgp;
    if (w.provider === 'cash') {
      cashInHandEgp += w.balanceEgp;
    } else {
      eWalletsAndBankEgp += w.balanceEgp;
    }
    if (
      w.provider === 'vodafone_cash' ||
      w.provider === 'etisalat_cash' ||
      w.provider === 'orange_cash' ||
      w.provider === 'we_pay' ||
      w.provider === 'instapay'
    ) {
      eWalletsOnlyEgp += w.balanceEgp;
    }
  }

  let goldValueEgp = 0;
  let goldCostEgp = 0;
  for (const g of state.goldHoldings) {
    const m = getGoldHoldingMetrics(g, rates);
    goldValueEgp += m.currentValueEgp;
    goldCostEgp += m.costBasisEgp;
  }

  let fxValueEgp = 0;
  let fxCostEgp = 0;
  for (const fx of state.currencyHoldings) {
    const m = getCurrencyHoldingMetrics(fx, rates);
    fxValueEgp += m.currentValueEgp;
    fxCostEgp += m.costBasisEgp;
  }

  const goldPnlEgp = goldValueEgp - goldCostEgp;
  const fxPnlEgp = fxValueEgp - fxCostEgp;
  const totalAssetCost = goldCostEgp + fxCostEgp;
  const totalAssetPnlEgp = goldPnlEgp + fxPnlEgp;
  const totalAssetPnlPct = totalAssetCost > 0 ? (totalAssetPnlEgp / totalAssetCost) * 100 : 0;

  return {
    cashInHandEgp,
    eWalletsAndBankEgp,
    cashAndWalletsEgp,
    eWalletsOnlyEgp,
    goldValueEgp,
    goldCostEgp,
    goldPnlEgp,
    fxValueEgp,
    fxCostEgp,
    fxPnlEgp,
    totalNetWorthEgp: cashAndWalletsEgp + goldValueEgp + fxValueEgp,
    totalAssetPnlEgp,
    totalAssetPnlPct,
  };
}

export interface MonthlySummary {
  monthKey: string; // YYYY-MM
  totalIncomeEgp: number;
  totalExpensesEgp: number;
  totalFeesEgp: number;
  netCashflowEgp: number;
  transactionCount: number;
  expensesByCategory: Array<{ category: TransactionCategory; amountEgp: number; pct: number }>;
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function calculateMonthlySummary(
  transactions: TransactionRecord[],
  monthKey: string,
): MonthlySummary {
  let totalIncomeEgp = 0;
  let totalExpensesEgp = 0;
  let totalFeesEgp = 0;
  let transactionCount = 0;
  const categoryTotals = new Map<TransactionCategory, number>();

  for (const tx of transactions) {
    if (getMonthKey(tx.date) !== monthKey) continue;
    transactionCount += 1;
    const fee = tx.feeEgp ?? 0;
    totalFeesEgp += fee;

    if (tx.type === 'income' || tx.type === 'asset_sell') {
      totalIncomeEgp += tx.amountEgp;
    } else if (
      tx.type === 'expense' ||
      tx.type === 'transfer' ||
      tx.type === 'withdrawal' ||
      tx.type === 'asset_buy'
    ) {
      const outflow = tx.amountEgp + fee;
      totalExpensesEgp += outflow;
      categoryTotals.set(tx.category, (categoryTotals.get(tx.category) ?? 0) + outflow);
    }
  }

  const expensesByCategory = Array.from(categoryTotals.entries())
    .map(([category, amountEgp]) => ({
      category,
      amountEgp,
      pct: totalExpensesEgp > 0 ? (amountEgp / totalExpensesEgp) * 100 : 0,
    }))
    .sort((a, b) => b.amountEgp - a.amountEgp);

  return {
    monthKey,
    totalIncomeEgp,
    totalExpensesEgp,
    totalFeesEgp,
    netCashflowEgp: totalIncomeEgp - totalExpensesEgp,
    transactionCount,
    expensesByCategory,
  };
}

export function getAlertAssetPriceEgp(asset: AlertAssetKey, rates: MarketRates): number {
  switch (asset) {
    case 'USD':
      return rates.currencies.USD ?? rates.usdToEgp;
    case 'EUR':
      return rates.currencies.EUR ?? 0;
    case 'SAR':
      return rates.currencies.SAR ?? 0;
    case 'AED':
      return rates.currencies.AED ?? 0;
    case 'GBP':
      return rates.currencies.GBP ?? 0;
    case 'GOLD_24K':
      return getEffectiveGoldPriceEgp('24', rates);
    case 'GOLD_21K':
      return getEffectiveGoldPriceEgp('21', rates);
    case 'GOLD_18K':
      return getEffectiveGoldPriceEgp('18', rates);
    case 'GOLD_POUND':
      return getEffectiveGoldPriceEgp('pound', rates);
  }
}

export const ALERT_ASSET_LABELS: Record<AlertAssetKey, string> = {
  USD: 'الدولار الأمريكي (USD)',
  EUR: 'اليورو (EUR)',
  SAR: 'الريال السعودي (SAR)',
  AED: 'الدرهم الإماراتي (AED)',
  GBP: 'الجنيه الإسترليني (GBP)',
  GOLD_24K: 'ذهب عيار 24 (جرام)',
  GOLD_21K: 'ذهب عيار 21 (جرام)',
  GOLD_18K: 'ذهب عيار 18 (جرام)',
  GOLD_POUND: 'الجنيه الذهب',
};

export function evaluatePriceAlerts(
  rules: PriceAlertRule[],
  rates: MarketRates,
  existingTriggered: TriggeredAlert[],
): { newAlerts: TriggeredAlert[]; updatedRules: PriceAlertRule[] } {
  const newAlerts: TriggeredAlert[] = [];
  const updatedRules: PriceAlertRule[] = [];
  const nowIso = new Date().toISOString();

  for (const rule of rules) {
    if (!rule.enabled) {
      updatedRules.push(rule);
      continue;
    }

    const currentPrice = getAlertAssetPriceEgp(rule.asset, rates);
    if (currentPrice <= 0) {
      updatedRules.push(rule);
      continue;
    }

    const baseline = rule.baselinePriceEgp > 0 ? rule.baselinePriceEgp : currentPrice;
    const changePct = ((currentPrice - baseline) / baseline) * 100;
    const absChangePct = Math.abs(changePct);
    const label = ALERT_ASSET_LABELS[rule.asset];

    let shouldTrigger = false;
    let title = '';
    let message = '';

    if (rule.condition === 'pct_change' && absChangePct >= rule.threshold) {
      shouldTrigger = true;
      const dir = changePct >= 0 ? 'ارتفاع' : 'انخفاض';
      title = `تنبيه تغير كبير في ${label}`;
      message = `شهد ${label} ${dir}اً بنسبة ${Math.abs(changePct).toFixed(2)}% ليصل إلى ${currentPrice.toFixed(2)} ج.م.`;
    } else if (rule.condition === 'above_price' && currentPrice >= rule.threshold) {
      shouldTrigger = true;
      title = `تجاوز السعر المستهدف: ${label}`;
      message = `ارتفع سعر ${label} فوق الحد المحدد (${rule.threshold.toFixed(2)} ج.م) وسجل الآن ${currentPrice.toFixed(2)} ج.م.`;
    } else if (rule.condition === 'below_price' && currentPrice <= rule.threshold) {
      shouldTrigger = true;
      title = `هبوط دون السعر المستهدف: ${label}`;
      message = `انخفض سعر ${label} دون الحد المحدد (${rule.threshold.toFixed(2)} ج.م) وسجل الآن ${currentPrice.toFixed(2)} ج.م.`;
    }

    // Avoid duplicate alert for same rule at exact same price within the last 10 minutes
    const recentDuplicate = existingTriggered.some(
      (a) =>
        a.ruleId === rule.id &&
        Math.abs(a.currentPriceEgp - currentPrice) < 0.01 &&
        Date.now() - new Date(a.triggeredAt).getTime() < 10 * 60 * 1000,
    );

    if (shouldTrigger && !recentDuplicate) {
      newAlerts.push({
        id: `alert-${rule.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ruleId: rule.id,
        asset: rule.asset,
        title,
        message,
        previousPriceEgp: baseline,
        currentPriceEgp: Number(currentPrice.toFixed(2)),
        changePct: Number(changePct.toFixed(2)),
        triggeredAt: nowIso,
        read: false,
      });

      // Reset baseline on pct_change after firing so future swings compare against the new level
      updatedRules.push(
        rule.condition === 'pct_change'
          ? { ...rule, baselinePriceEgp: Number(currentPrice.toFixed(2)) }
          : rule,
      );
    } else {
      updatedRules.push(rule);
    }
  }

  return { newAlerts, updatedRules };
}

export function formatEgp(amount: number, showDecimals = false): string {
  return new Intl.NumberFormat('ar-EG', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
}

export function formatNumber(amount: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('ar-EG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(amount);
}

export type QuickTxAccountChannel = 'cash' | 'bank' | 'ewallet' | 'none';

export function applyQuickTransactionToWallets(
  wallets: WalletAccount[],
  payload: {
    type: TransactionType;
    amountEgp: number;
    accountChannel: QuickTxAccountChannel;
    walletId?: string;
  },
  nowIso = new Date().toISOString(),
): { wallets: WalletAccount[]; resolvedWalletId?: string } {
  const delta = payload.type === 'income' || payload.type === 'asset_sell'
    ? payload.amountEgp
    : -payload.amountEgp;

  if (payload.accountChannel === 'none') {
    return { wallets, resolvedWalletId: undefined };
  }

  // Prefer explicitly chosen walletId if it exists
  const explicitMatch = payload.walletId
    ? wallets.find((w) => w.id === payload.walletId)
    : undefined;

  if (explicitMatch) {
    return {
      resolvedWalletId: explicitMatch.id,
      wallets: wallets.map((w) =>
        w.id === explicitMatch.id
          ? { ...w, balanceEgp: Math.max(0, w.balanceEgp + delta), updatedAt: nowIso }
          : w,
      ),
    };
  }

  if (payload.accountChannel === 'cash') {
    const existingCash = wallets.find((w) => w.provider === 'cash');
    if (existingCash) {
      return {
        resolvedWalletId: existingCash.id,
        wallets: wallets.map((w) =>
          w.id === existingCash.id
            ? { ...w, balanceEgp: Math.max(0, w.balanceEgp + delta), updatedAt: nowIso }
            : w,
        ),
      };
    }
    const createdCash: WalletAccount = {
      id: `w-cash-${Date.now()}`,
      name: 'سيولة نقدية (كاش)',
      provider: 'cash',
      balanceEgp: Math.max(0, delta),
      dailyUsedEgp: 0,
      monthlyUsedEgp: 0,
      updatedAt: nowIso,
    };
    return {
      resolvedWalletId: createdCash.id,
      wallets: [...wallets, createdCash],
    };
  }

  if (payload.accountChannel === 'bank') {
    const existingBank =
      wallets.find((w) => w.provider === 'bank') ??
      wallets.find((w) => w.provider === 'instapay');
    if (existingBank) {
      return {
        resolvedWalletId: existingBank.id,
        wallets: wallets.map((w) =>
          w.id === existingBank.id
            ? { ...w, balanceEgp: Math.max(0, w.balanceEgp + delta), updatedAt: nowIso }
            : w,
        ),
      };
    }
    const createdBank: WalletAccount = {
      id: `w-bank-${Date.now()}`,
      name: 'حساب بنكي',
      provider: 'bank',
      balanceEgp: Math.max(0, delta),
      dailyUsedEgp: 0,
      monthlyUsedEgp: 0,
      updatedAt: nowIso,
    };
    return {
      resolvedWalletId: createdBank.id,
      wallets: [...wallets, createdBank],
    };
  }

  return { wallets, resolvedWalletId: undefined };
}

