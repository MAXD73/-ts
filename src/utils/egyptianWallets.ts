import type { WalletProviderId } from '../types/portfolio';

export interface EgyptianWalletMeta {
  id: WalletProviderId;
  nameAr: string;
  shortNameAr: string;
  prefixes: string[];
  accentHex: string;
  dailyLimitEgp: number;
  monthlyLimitEgp: number;
  transferFeeRate: number; // e.g. 0.005 = 0.5%
  minFeeEgp: number;
  maxFeeEgp: number;
  ussdMenu: string;
}

export const EGYPTIAN_WALLET_PROVIDERS: Record<WalletProviderId, EgyptianWalletMeta> = {
  vodafone_cash: {
    id: 'vodafone_cash',
    nameAr: 'فودافون كاش',
    shortNameAr: 'فودافون',
    prefixes: ['010'],
    accentHex: '#E60000',
    dailyLimitEgp: 60000,
    monthlyLimitEgp: 200000,
    transferFeeRate: 0.005,
    minFeeEgp: 1,
    maxFeeEgp: 15,
    ussdMenu: '*9#',
  },
  etisalat_cash: {
    id: 'etisalat_cash',
    nameAr: 'اتصالات كاش (e& money)',
    shortNameAr: 'اتصالات',
    prefixes: ['011'],
    accentHex: '#16A34A',
    dailyLimitEgp: 60000,
    monthlyLimitEgp: 200000,
    transferFeeRate: 0.005,
    minFeeEgp: 1,
    maxFeeEgp: 15,
    ussdMenu: '*777#',
  },
  orange_cash: {
    id: 'orange_cash',
    nameAr: 'أورنج كاش',
    shortNameAr: 'أورنج',
    prefixes: ['012'],
    accentHex: '#EA580C',
    dailyLimitEgp: 60000,
    monthlyLimitEgp: 200000,
    transferFeeRate: 0.005,
    minFeeEgp: 1,
    maxFeeEgp: 15,
    ussdMenu: '#115#',
  },
  we_pay: {
    id: 'we_pay',
    nameAr: 'وي باي (WE Pay)',
    shortNameAr: 'وي باي',
    prefixes: ['015'],
    accentHex: '#7C3AED',
    dailyLimitEgp: 60000,
    monthlyLimitEgp: 200000,
    transferFeeRate: 0.005,
    minFeeEgp: 1,
    maxFeeEgp: 15,
    ussdMenu: '*322#',
  },
  instapay: {
    id: 'instapay',
    nameAr: 'إنستاباي (InstaPay)',
    shortNameAr: 'إنستاباي',
    prefixes: [],
    accentHex: '#0284C7',
    dailyLimitEgp: 120000,
    monthlyLimitEgp: 400000,
    transferFeeRate: 0,
    minFeeEgp: 0,
    maxFeeEgp: 0,
    ussdMenu: 'تطبيق InstaPay',
  },
  bank: {
    id: 'bank',
    nameAr: 'حساب بنكي',
    shortNameAr: 'بنك',
    prefixes: [],
    accentHex: '#0F766E',
    dailyLimitEgp: 250000,
    monthlyLimitEgp: 1000000,
    transferFeeRate: 0,
    minFeeEgp: 0,
    maxFeeEgp: 0,
    ussdMenu: 'تحويل بنكي',
  },
  cash: {
    id: 'cash',
    nameAr: 'نقدي (كاش في اليد)',
    shortNameAr: 'نقدي',
    prefixes: [],
    accentHex: '#475569',
    dailyLimitEgp: 0,
    monthlyLimitEgp: 0,
    transferFeeRate: 0,
    minFeeEgp: 0,
    maxFeeEgp: 0,
    ussdMenu: 'دفع يدوي',
  },
};

export function normalizeEgyptianPhone(input: string): string {
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  let normalized = '';
  for (const ch of input.trim()) {
    const idx = arabicDigits.indexOf(ch);
    if (idx !== -1) {
      normalized += String(idx);
    } else if (/\d/.test(ch)) {
      normalized += ch;
    }
  }
  if (normalized.startsWith('20') && normalized.length === 12) {
    normalized = normalized.slice(1);
  } else if (normalized.startsWith('0020') && normalized.length === 14) {
    normalized = normalized.slice(3);
  }
  return normalized;
}

export function isValidEgyptianMobile(phone: string): boolean {
  const clean = normalizeEgyptianPhone(phone);
  return /^01[0125]\d{8}$/.test(clean);
}

export function detectEgyptianWalletFromPhone(phone: string): WalletProviderId | null {
  const clean = normalizeEgyptianPhone(phone);
  if (clean.startsWith('010')) return 'vodafone_cash';
  if (clean.startsWith('011')) return 'etisalat_cash';
  if (clean.startsWith('012')) return 'orange_cash';
  if (clean.startsWith('015')) return 'we_pay';
  return null;
}

export function estimateWalletFee(
  sourceProvider: WalletProviderId,
  recipientProvider: WalletProviderId | null,
  amountEgp: number,
  mode: 'transfer' | 'withdrawal',
): number {
  if (amountEgp <= 0) return 0;
  if (sourceProvider === 'cash' || sourceProvider === 'bank' || sourceProvider === 'instapay') {
    return 0;
  }

  if (mode === 'withdrawal') {
    // Standard Egyptian wallet ATM / branch withdrawal fee ~1% (min 3 EGP)
    return Math.max(3, Math.round(amountEgp * 0.01));
  }

  // Same-network transfer: Vodafone -> Vodafone is often 1 EGP flat up to 2000 EGP, cross-network 0.5% (min 1, max 15)
  if (recipientProvider && sourceProvider === recipientProvider) {
    return 1;
  }

  const meta = EGYPTIAN_WALLET_PROVIDERS[sourceProvider];
  const rawFee = Math.round(amountEgp * meta.transferFeeRate);
  return Math.min(meta.maxFeeEgp, Math.max(meta.minFeeEgp, rawFee));
}

export function buildWalletUssdCode(
  sourceProvider: WalletProviderId,
  mode: 'transfer' | 'withdrawal',
  recipientPhone: string,
  amountEgp: number,
): string | null {
  const cleanPhone = normalizeEgyptianPhone(recipientPhone);
  const roundedAmount = Math.round(amountEgp);

  if (sourceProvider === 'vodafone_cash') {
    if (mode === 'withdrawal') {
      return `*9*3*${roundedAmount}#`;
    }
    if (isValidEgyptianMobile(cleanPhone)) {
      return `*9*7*${cleanPhone}*${roundedAmount}#`;
    }
    return '*9*7#';
  }

  if (sourceProvider === 'etisalat_cash') {
    if (mode === 'withdrawal') {
      return `*777*3*${roundedAmount}#`;
    }
    if (isValidEgyptianMobile(cleanPhone)) {
      return `*777*2*${cleanPhone}*${roundedAmount}#`;
    }
    return '*777#';
  }

  if (sourceProvider === 'orange_cash') {
    if (mode === 'withdrawal') {
      return '#115*4#';
    }
    return '#115#';
  }

  if (sourceProvider === 'we_pay') {
    return '*322#';
  }

  return null;
}

export function isMobileWalletProvider(provider: WalletProviderId): boolean {
  return (
    provider === 'vodafone_cash' ||
    provider === 'etisalat_cash' ||
    provider === 'orange_cash' ||
    provider === 'we_pay'
  );
}
