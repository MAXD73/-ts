import React, { useState } from 'react';
import { Fingerprint, Lock, X } from 'lucide-react';
import type { SecuritySettings } from '../types/portfolio';
import { verifyBiometricCredential, verifySecret } from '../utils/security';

interface SecurityPromptModalProps {
  open: boolean;
  security: SecuritySettings;
  actionTitle: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const SecurityPromptModal: React.FC<SecurityPromptModalProps> = ({
  open,
  security,
  actionTitle,
  onSuccess,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  if (!open) return null;

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setVerifying(true);
    try {
      const ok = await verifySecret(pin, security.pinSalt, security.pinHash);
      if (ok) {
        setPin('');
        onSuccess();
      } else {
        setError('رمز الأمان غير صحيح. حاول مرة أخرى.');
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleBiometric = async () => {
    if (!security.biometricCredentialId) return;
    setError('');
    setVerifying(true);
    try {
      const ok = await verifyBiometricCredential(security.biometricCredentialId);
      if (ok) {
        setPin('');
        onSuccess();
      } else {
        setError('تعذر التحقق من بصمة الإصبع');
      }
    } catch (err: any) {
      setError(err?.message || 'فشل التحقق الحيوي');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sec-prompt-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Lock className="h-4 w-4" />
            </div>
            <h2 id="sec-prompt-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
              تأكيد الأمان للعملية
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق التحقق الأمني"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{actionTitle}</p>

        <form onSubmit={handlePinSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="transfer-security-pin"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              كلمة المرور أو رمز PIN
            </label>
            <input
              id="transfer-security-pin"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="أدخل رمز الحماية"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={verifying || !pin}
              className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              {verifying ? 'جاري التحقق...' : 'تأكيد وتنفيذ'}
            </button>
            {security.biometricEnabled && security.biometricCredentialId && (
              <button
                type="button"
                onClick={handleBiometric}
                disabled={verifying}
                aria-label="تأكيد ببصمة الإصبع"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Fingerprint className="h-4 w-4 text-emerald-500" />
                <span>البصمة</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
