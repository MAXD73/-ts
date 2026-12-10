import React, { useState } from 'react';
import { Bell, BellRing, CheckCheck, Plus, Trash2 } from 'lucide-react';
import type {
  AlertAssetKey,
  AlertRuleCondition,
  MarketRates,
  PriceAlertRule,
  TriggeredAlert,
} from '../types/portfolio';
import {
  ALERT_ASSET_LABELS,
  formatNumber,
  getAlertAssetPriceEgp,
} from '../utils/portfolioMath';

interface AlertsViewProps {
  rules: PriceAlertRule[];
  triggeredAlerts: TriggeredAlert[];
  rates: MarketRates;
  autoRefreshSeconds: number;
  onChangeAutoRefresh: (seconds: number) => void;
  onAddRule: (rule: Omit<PriceAlertRule, 'id' | 'createdAt'>) => void;
  onToggleRule: (ruleId: string) => void;
  onDeleteRule: (ruleId: string) => void;
  onMarkAllRead: () => void;
  onClearAlerts: () => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  rules,
  triggeredAlerts,
  rates,
  autoRefreshSeconds,
  onChangeAutoRefresh,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onMarkAllRead,
  onClearAlerts,
}) => {
  const [asset, setAsset] = useState<AlertAssetKey>('GOLD_21K');
  const [condition, setCondition] = useState<AlertRuleCondition>('pct_change');
  const [threshold, setThreshold] = useState('2');
  const [formError, setFormError] = useState('');
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const handleRequestNotifications = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const num = Number(threshold);
    if (!Number.isFinite(num) || num <= 0) {
      setFormError('يرجى إدخال قيمة صحيحة أكبر من صفر');
      return;
    }

    const currentPrice = getAlertAssetPriceEgp(asset, rates);
    onAddRule({
      asset,
      condition,
      threshold: num,
      baselinePriceEgp: Number(currentPrice.toFixed(2)),
      enabled: true,
    });
    setThreshold(condition === 'pct_change' ? '2' : String(Math.round(currentPrice)));
  };

  const handleConditionChange = (next: AlertRuleCondition) => {
    setCondition(next);
    if (next === 'pct_change') {
      setThreshold('2');
    } else {
      const current = getAlertAssetPriceEgp(asset, rates);
      setThreshold(String(Math.round(current)));
    }
  };

  return (
    <div className="space-y-6">
      {/* Auto Refresh & Browser Notification Preferences */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              إعدادات المراقبة التلقائية للأسعار
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              يتم فحص قواعد التنبيه تلقائياً مع كل تحديث لأسعار الصرف والذهب الحية
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="auto-refresh-select"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                فترة التحديث التلقائي:
              </label>
              <select
                id="auto-refresh-select"
                value={autoRefreshSeconds}
                onChange={(e) => onChangeAutoRefresh(Number(e.target.value))}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value={60}>كل دقيقة (موصى به)</option>
                <option value={300}>كل 5 دقائق</option>
                <option value={0}>يدوي فقط</option>
              </select>
            </div>

            {notifStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={handleRequestNotifications}
                disabled={notifStatus === 'granted'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
              >
                <Bell className="h-3.5 w-3.5 text-emerald-500" />
                <span>
                  {notifStatus === 'granted'
                    ? 'إشعارات المتصفح مفعلة'
                    : notifStatus === 'denied'
                      ? 'إشعارات المتصفح مرفوضة'
                      : 'تفعيل إشعارات المتصفح'}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Rule & Rules List */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              قواعد التنبيه الذكية ({rules.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              احصل على تنبيه فوري عند تغير سعر الذهب أو الدولار بنسبة كبيرة أو عند بلوغ سعر مستهدف
            </p>
          </div>

          <form onSubmit={handleCreateRule} className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="alert-asset-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  الأصل / العملة
                </label>
                <select
                  id="alert-asset-select"
                  value={asset}
                  onChange={(e) => setAsset(e.target.value as AlertAssetKey)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                >
                  {Object.entries(ALERT_ASSET_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="alert-condition-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  شرط التنبيه
                </label>
                <select
                  id="alert-condition-select"
                  value={condition}
                  onChange={(e) => handleConditionChange(e.target.value as AlertRuleCondition)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                >
                  <option value="pct_change">تغير بنسبة مئوية (%)</option>
                  <option value="above_price">تجاوز سعر معين (ج.م)</option>
                  <option value="below_price">هبوط دون سعر معين (ج.م)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="alert-threshold-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  {condition === 'pct_change' ? 'نسبة التغير (%)' : 'السعر المستهدف (ج.م)'}
                </label>
                <input
                  id="alert-threshold-input"
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono-num"
                />
              </div>
            </div>

            {formError && <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>}

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                السعر الحالي: <span className="font-mono-num">{formatNumber(getAlertAssetPriceEgp(asset, rates), 2)} ج.م</span>
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة قاعدة تنبيه</span>
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {rules.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                لا توجد قواعد تنبيه مضافة حالياً.
              </p>
            ) : (
              rules.map((rule) => (
                <div key={rule.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {ALERT_ASSET_LABELS[rule.asset]}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rule.condition === 'pct_change'
                        ? `عند تغير السعر بنسبة ±${rule.threshold}% عن ${formatNumber(rule.baselinePriceEgp, 2)} ج.م`
                        : rule.condition === 'above_price'
                          ? `عند الصعود فوق ${formatNumber(rule.threshold, 2)} ج.م`
                          : `عند الهبوط دون ${formatNumber(rule.threshold, 2)} ج.م`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        rule.enabled
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {rule.enabled ? 'مفعل' : 'متوقف'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      aria-label={`حذف قاعدة تنبيه ${ALERT_ASSET_LABELS[rule.asset]}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Triggered Alerts Log */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-amber-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                سجل التنبيهات الواردة
              </h2>
            </div>
            {triggeredAlerts.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>تحديد كمقروء</span>
                </button>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <button
                  type="button"
                  onClick={onClearAlerts}
                  className="text-xs font-semibold text-slate-500 hover:text-rose-500"
                >
                  مسح السجل
                </button>
              </div>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
            {triggeredAlerts.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                لم يتم رصد تغيرات سعرية كبيرة تتجاوز قواعد التنبيه حتى الآن.
              </p>
            ) : (
              triggeredAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`py-3.5 space-y-1 ${!alert.read ? 'bg-amber-500/5 -mx-2 px-2 rounded-xl' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {alert.title}
                    </p>
                    <span
                      className={`font-mono-num text-xs font-semibold ${
                        alert.changePct >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {alert.changePct >= 0 ? '+' : ''}
                      {alert.changePct}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{alert.message}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(alert.triggeredAt).toLocaleString('ar-EG')}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
