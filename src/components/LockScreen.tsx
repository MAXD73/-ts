import React, { useState } from 'react';
import { Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import type { SecuritySettings } from '../types/portfolio';
import { verifyBiometricCredential, verifySecret } from '../utils/security';

interface LockScreenProps {
  security: SecuritySettings;
  onUnlock: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ security, onUnlock }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handlePinUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const ok = await verifySecret(pin, security.pinSalt, security.pinHash);
      if (ok) {
        setPin('');
        onUnlock();
      } else {
        setError('كلمة المرور أو رمز PIN غير صحيح');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBiometricUnlock = async () => {
    if (!security.biometricCredentialId) return;
    setError('');
    setBusy(true);
    try {
      const ok = await verifyBiometricCredential(security.biometricCredentialId);
      if (ok) {
        onUnlock();
      } else {
        setError('تعذر التحقق من بصمة الإصبع');
      }
    } catch (err: any) {
      setError(err?.message || 'فشل فتح القفل بالبصمة');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4"
      data-testid="lock-screen"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-slate-100">
            خزنتي محمية
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            أدخل كلمة المرور أو استخدم بصمة الإصبع لعرض أرصدتك ومحفظتك
          </p>
        </div>

        <form onSubmit={handlePinUnlock} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="unlock-pin-input"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              كلمة المرور / رمز PIN
            </label>
            <div className="relative">
              <input
                id="unlock-pin-input"
                type="password"
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-4 py-3 text-base font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={busy || !pin}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            {busy ? 'جاري التحقق...' : 'فتح الخزنة'}
          </button>

          {security.biometricEnabled && security.biometricCredentialId && (
            <button
              type="button"
              onClick={handleBiometricUnlock}
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Fingerprint className="h-5 w-5 text-emerald-500" />
              <span>الفتح ببصمة الإصبع</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
