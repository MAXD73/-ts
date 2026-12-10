import test from 'node:test';
import assert from 'node:assert/strict';
import type { MarketRates, PortfolioState, PriceAlertRule } from '../types/portfolio';
import {
  applyQuickTransactionToWallets,
  calculateMonthlySummary,
  calculatePortfolioSummary,
  evaluatePriceAlerts,
  getEffectiveGoldPriceEgp,
} from './portfolioMath';

const sampleRates: MarketRates = {
  usdToEgp: 50,
  currencies: {
    EGP: 1,
    USD: 50,
    EUR: 54,
    SAR: 13.33,
  },
  goldUsdPerOunce: 3110.35,
  gold24kEgp: 5000,
  gold21kEgp: 4375,
  gold18kEgp: 3750,
  goldPoundEgp: 35000,
  localGoldPremiumPct: 0,
  updatedAt: '2026-12-10T12:00:00.000Z',
  source: 'test',
};

test('calculates gold price with local market premium', () => {
  assert.equal(getEffectiveGoldPriceEgp('21', sampleRates, 0), 4375);
  assert.equal(getEffectiveGoldPriceEgp('21', sampleRates, 2), 4462.5);
});

test('calculates total net worth and P&L across cash, gold, and FX', () => {
  const state: Pick<PortfolioState, 'wallets' | 'goldHoldings' | 'currencyHoldings'> = {
    wallets: [
      {
        id: 'w1',
        name: 'فودافون كاش',
        provider: 'vodafone_cash',
        phoneNumber: '01012345678',
        balanceEgp: 10000,
        dailyUsedEgp: 0,
        monthlyUsedEgp: 0,
        updatedAt: '2026-12-10T10:00:00Z',
      },
      {
        id: 'w2',
        name: 'نقدي',
        provider: 'cash',
        balanceEgp: 5000,
        dailyUsedEgp: 0,
        monthlyUsedEgp: 0,
        updatedAt: '2026-12-10T10:00:00Z',
      },
    ],
    goldHoldings: [
      {
        id: 'g1',
        label: 'سبيكة 24',
        karat: '24',
        quantity: 10,
        avgBuyPriceEgp: 4500,
        purchasedAt: '2026-10-01',
      },
    ],
    currencyHoldings: [
      {
        id: 'c1',
        currency: 'USD',
        amount: 1000,
        avgBuyRateEgp: 48,
      },
    ],
  };

  const summary = calculatePortfolioSummary(state, sampleRates);
  assert.equal(summary.cashInHandEgp, 5000);
  assert.equal(summary.eWalletsAndBankEgp, 10000);
  assert.equal(summary.cashAndWalletsEgp, 15000);
  assert.equal(summary.eWalletsOnlyEgp, 10000);
  assert.equal(summary.goldValueEgp, 50000);
  assert.equal(summary.goldPnlEgp, 5000);
  assert.equal(summary.fxValueEgp, 50000);
  assert.equal(summary.fxPnlEgp, 2000);
  assert.equal(summary.totalNetWorthEgp, 115000);
  assert.equal(summary.totalAssetPnlEgp, 7000);
});

test('calculates monthly income, expenses, fees, and category breakdown', () => {
  const monthly = calculateMonthlySummary(
    [
      {
        id: 't1',
        type: 'income',
        category: 'راتب وعمل',
        title: 'راتب شهري',
        amountEgp: 30000,
        date: '2026-12-01T10:00:00Z',
      },
      {
        id: 't2',
        type: 'expense',
        category: 'مشتريات ومعيشة',
        title: 'سوبرماركت',
        amountEgp: 4000,
        date: '2026-12-03T10:00:00Z',
      },
      {
        id: 't3',
        type: 'transfer',
        category: 'تحويل محفظة',
        title: 'تحويل فودافون كاش',
        amountEgp: 1000,
        feeEgp: 5,
        date: '2026-12-04T10:00:00Z',
      },
      {
        id: 't4',
        type: 'expense',
        category: 'فواتير واشتراكات',
        title: 'كهرباء نوفمبر',
        amountEgp: 500,
        date: '2026-11-28T10:00:00Z',
      },
    ],
    '2026-12',
  );

  assert.equal(monthly.totalIncomeEgp, 30000);
  assert.equal(monthly.totalExpensesEgp, 5005);
  assert.equal(monthly.totalFeesEgp, 5);
  assert.equal(monthly.netCashflowEgp, 24995);
  assert.equal(monthly.transactionCount, 3);
  assert.equal(monthly.expensesByCategory[0].category, 'مشتريات ومعيشة');
});

test('triggers price alert on significant percentage change and resets baseline', () => {
  const rules: PriceAlertRule[] = [
    {
      id: 'r1',
      asset: 'USD',
      condition: 'pct_change',
      threshold: 2,
      baselinePriceEgp: 48,
      enabled: true,
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];

  const { newAlerts, updatedRules } = evaluatePriceAlerts(rules, sampleRates, []);
  assert.equal(newAlerts.length, 1);
  assert.equal(newAlerts[0].currentPriceEgp, 50);
  assert.ok(newAlerts[0].changePct > 4);
  assert.equal(updatedRules[0].baselinePriceEgp, 50);
});

test('handles cash-in-hand, bank receipt, and unlinked transactions without requiring existing wallets', () => {
  // 1. Cash income with empty wallets auto-creates cash wallet
  const cashRes = applyQuickTransactionToWallets(
    [],
    { type: 'income', amountEgp: 2500, accountChannel: 'cash' },
    '2026-12-10T12:00:00Z',
  );
  assert.equal(cashRes.wallets.length, 1);
  assert.equal(cashRes.wallets[0].provider, 'cash');
  assert.equal(cashRes.wallets[0].balanceEgp, 2500);
  assert.equal(cashRes.resolvedWalletId, cashRes.wallets[0].id);

  // 2. Bank receipt auto-creates bank account when none exists
  const bankRes = applyQuickTransactionToWallets(
    cashRes.wallets,
    { type: 'income', amountEgp: 8000, accountChannel: 'bank' },
    '2026-12-10T12:05:00Z',
  );
  assert.equal(bankRes.wallets.length, 2);
  const bankWallet = bankRes.wallets.find((w) => w.provider === 'bank');
  assert.ok(bankWallet);
  assert.equal(bankWallet.balanceEgp, 8000);

  // 3. Unlinked transaction ('none') leaves wallets unchanged
  const unlinkedRes = applyQuickTransactionToWallets(
    bankRes.wallets,
    { type: 'expense', amountEgp: 500, accountChannel: 'none' },
    '2026-12-10T12:10:00Z',
  );
  assert.equal(unlinkedRes.resolvedWalletId, undefined);
  assert.equal(unlinkedRes.wallets.length, 2);
  assert.equal(unlinkedRes.wallets[0].balanceEgp, 2500);
});

