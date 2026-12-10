import React from 'react';
import { Lock, Moon, Plus, RefreshCw, Sun } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import type { NavTabId } from './Sidebar';

interface TopHeaderProps {
  activeTab: NavTabId;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  isRefreshing: boolean;
  lastUpdatedIso: string;
  onRefreshRates: () => void;
  pinEnabled: boolean;
  onLockNow: () => void;
  onOpenQuickTx: () => void;
}

const TAB_TITLES: Record<NavTabId, string> = {
  dashboard: 'لوحة التحكم والثروة',
  wallets: 'النقدي والمحافظ والتحويلات',
  assets: 'محفظة الذهب والعملات الأجنبية',
  analytics: 'الملخص الشهري للمصروفات والأرباح',
  alerts: 'تنبيهات تغير الأسعار',
  security: 'الأمان والنسخ الاحتياطي',
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  theme,
  onToggleTheme,
  isRefreshing,
  lastUpdatedIso,
  onRefreshRates,
  pinEnabled,
  onLockNow,
  onOpenQuickTx,
}) => {
  const formattedTime = (() => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(lastUpdatedIso));
    } catch {
      return 'الآن';
    }
  })();

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between gap-4">
      <div className="min-w-0 flex items-center gap-3">
        <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
          {TAB_TITLES[activeTab]}
        </h1>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onRefreshRates}
          disabled={isRefreshing}
          aria-label="تحديث أسعار السوق الآن"
          className="inline-flex h-9 sm:h-10 items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 sm:px-3 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">تحديث الأسعار</span>
          <span className="hidden md:inline text-slate-400">·</span>
          <span className="hidden md:inline font-mono-num text-slate-500 dark:text-slate-400">
            {formattedTime}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع المظلم'}
          className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {pinEnabled && (
          <button
            type="button"
            onClick={onLockNow}
            aria-label="قفل التطبيق الآن"
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <Lock className="h-4 w-4" />
          </button>
        )}

        <PWAInstallButton variant="header" />

        <button
          type="button"
          onClick={onOpenQuickTx}
          aria-label="تسجيل معاملة جديدة"
          className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 sm:px-3.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span className="sm:hidden">معاملة</span>
          <span className="hidden sm:inline">تسجيل معاملة</span>
        </button>
      </div>
    </header>
  );
};
