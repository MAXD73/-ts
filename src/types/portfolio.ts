export type WalletProviderId =
  | 'cash'
  | 'bank'
  | 'vodafone_cash'
  | 'etisalat_cash'
  | 'orange_cash'
  | 'we_pay'
  | 'instapay';

export interface WalletAccount {
  id: string;
  name: string;
  provider: WalletProviderId;
  phoneNumber?: string; // For Egyptian e-wallets (11 digits: 010/011/012/015)
  accountHint?: string; // e.g. last 4 digits or IPA
  balanceEgp: number;
  dailyUsedEgp: number;
  monthlyUsedEgp: number;
  updatedAt: string;
}

export type GoldKarat = '24' | '21' | '18' | 'pound';

export interface GoldHolding {
  id: string;
  label: string;
  karat: GoldKarat;
  quantity: number; // Grams for 24/21/18, count of coins (each 8g 21K) for 'pound'
  avgBuyPriceEgp: number; // Cost per gram (or per coin for 'pound') in EGP
  purchasedAt: string;
}

export type ForeignCurrencyCode = 'USD' | 'EUR' | 'SAR' | 'AED' | 'GBP' | 'KWD' | 'QAR';

export interface CurrencyHolding {
  id: string;
  currency: ForeignCurrencyCode;
  amount: number;
  avgBuyRateEgp: number;
  note?: string;
}

export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'withdrawal'
  | 'asset_buy'
  | 'asset_sell';

export type TransactionCategory =
  | 'راتب وعمل'
  | 'أرباح استثمار'
  | 'استلام تحويل بنكي'
  | 'استلام من شخص'
  | 'مشتريات ومعيشة'
  | 'فواتير واشتراكات'
  | 'تحويل محفظة'
  | 'سحب نقدي'
  | 'ذهب وعملات'
  | 'أخرى';

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  title: string;
  amountEgp: number;
  feeEgp?: number;
  walletId?: string;
  recipientPhone?: string;
  recipientProvider?: WalletProviderId;
  date: string; // ISO string
  notes?: string;
}

export type AlertAssetKey =
  | 'USD'
  | 'EUR'
  | 'SAR'
  | 'AED'
  | 'GBP'
  | 'GOLD_24K'
  | 'GOLD_21K'
  | 'GOLD_18K'
  | 'GOLD_POUND';

export type AlertRuleCondition = 'pct_change' | 'above_price' | 'below_price';

export interface PriceAlertRule {
  id: string;
  asset: AlertAssetKey;
  condition: AlertRuleCondition;
  threshold: number; // % if pct_change, EGP price if above/below
  baselinePriceEgp: number;
  enabled: boolean;
  createdAt: string;
}

export interface TriggeredAlert {
  id: string;
  ruleId: string;
  asset: AlertAssetKey;
  title: string;
  message: string;
  previousPriceEgp: number;
  currentPriceEgp: number;
  changePct: number;
  triggeredAt: string;
  read: boolean;
}

export interface MarketRates {
  usdToEgp: number;
  currencies: Record<string, number>;
  goldUsdPerOunce: number;
  gold24kEgp: number;
  gold21kEgp: number;
  gold18kEgp: number;
  goldPoundEgp: number;
  localGoldPremiumPct: number; // User-adjustable Egyptian local market spread (%)
  updatedAt: string;
  source: string;
  cached?: boolean;
}

export interface SecuritySettings {
  pinEnabled: boolean;
  pinHash: string | null;
  pinSalt: string | null;
  biometricEnabled: boolean;
  biometricCredentialId: string | null;
  requireAuthOnTransfer: boolean;
}

export interface PortfolioState {
  version: number;
  wallets: WalletAccount[];
  goldHoldings: GoldHolding[];
  currencyHoldings: CurrencyHolding[];
  transactions: TransactionRecord[];
  alertRules: PriceAlertRule[];
  triggeredAlerts: TriggeredAlert[];
  localGoldPremiumPct: number;
  autoRefreshSeconds: number; // 0 = manual, 60 = 1m, 300 = 5m
  theme: 'dark' | 'light';
  security: SecuritySettings;
  lastBackupAt?: string;
}
