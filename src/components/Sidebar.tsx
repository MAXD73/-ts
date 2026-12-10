import React from 'react';
import {
  BarChart3,
  Bell,
  Coins,
  LayoutDashboard,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';

export type NavTabId =
  | 'dashboard'
  | 'wallets'
  | 'assets'
  | 'analytics'
  | 'alerts'
  | 'security';

interface SidebarProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  unreadAlertsCount: number;
}

const NAV_ITEMS: Array<{
  id: NavTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'نظرة عامة', shortLabel: 'الرئيسية', icon: LayoutDashboard },
  { id: 'wallets', label: 'النقدي والمحافظ', shortLabel: 'النقدي', icon: Smartphone },
  { id: 'assets', label: 'الذهب والعملات', shortLabel: 'الأصول', icon: Coins },
  { id: 'analytics', label: 'الملخص الشهري', shortLabel: 'الشهري', icon: BarChart3 },
  { id: 'alerts', label: 'تنبيهات الأسعار', shortLabel: 'التنبيهات', icon: Bell },
  { id: 'security', label: 'الأمان والنسخ الاحتياطي', shortLabel: 'الأمان', icon: ShieldCheck },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  unreadAlertsCount,
}) => {
  return (
    <>
      {/* Desktop RTL Right Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex h-16 items-center gap-3 px-6 border-b border-slate-200 dark:border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Wallet className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            خزنتي
          </span>
        </div>

        <nav aria-label="التنقل الرئيسي" className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'alerts' && unreadAlertsCount > 0 && (
                  <span className="font-mono-num text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <p className="font-medium text-slate-700 dark:text-slate-300">العملة الأساسية: الجنيه المصري</p>
          <p>تحديث تلقائي للذهب والعملات</p>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (<= 64px height, < 15% viewport cap) */}
      <nav
        aria-label="التنقل السريع للهاتف"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md grid grid-cols-6"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors relative ${
                active
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
              {item.id === 'alerts' && unreadAlertsCount > 0 && (
                <span className="absolute top-1 left-2 font-mono-num text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  {unreadAlertsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
};
