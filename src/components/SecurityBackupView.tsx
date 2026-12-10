import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CloudUpload,
  Download,
  Fingerprint,
  HardDriveDownload,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import {
  deleteDriveBackup,
  downloadDriveBackup,
  getDriveAccessToken,
  initDriveAuth,
  listDriveBackups,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  uploadDriveBackup,
  type DriveBackupFile,
} from '../services/driveBackup';
import type { PortfolioState, SecuritySettings } from '../types/portfolio';
import {
  generateSalt,
  hashSecret,
  isBiometricAvailable,
  registerBiometricCredential,
} from '../utils/security';
import { ConfirmModal } from './ConfirmModal';

interface SecurityBackupViewProps {
  state: PortfolioState;
  onUpdateSecurity: (next: SecuritySettings) => void;
  onLockNow: () => void;
  onRestoreState: (restored: PortfolioState) => void;
  onMarkBackedUp: (isoTime: string) => void;
}

export const SecurityBackupView: React.FC<SecurityBackupViewProps> = ({
  state,
  onUpdateSecurity,
  onLockNow,
  onRestoreState,
  onMarkBackedUp,
}) => {
  // Security Vault state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [secMessage, setSecMessage] = useState('');
  const [secError, setSecError] = useState('');
  const [biometricSupported, setBiometricSupported] = useState(false);

  // Local backup state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [localMsg, setLocalMsg] = useState('');
  const [localError, setLocalError] = useState('');
  const [pendingLocalRestore, setPendingLocalRestore] = useState<PortfolioState | null>(null);

  // Google Drive state
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [needsDriveAuth, setNeedsDriveAuth] = useState(true);
  const [driveBackups, setDriveBackups] = useState<DriveBackupFile[]>([]);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveMsg, setDriveMsg] = useState('');
  const [driveError, setDriveError] = useState('');
  const [pendingDriveRestore, setPendingDriveRestore] = useState<DriveBackupFile | null>(null);
  const [pendingDriveDelete, setPendingDriveDelete] = useState<DriveBackupFile | null>(null);

  useEffect(() => {
    isBiometricAvailable().then(setBiometricSupported);
    const unsub = initDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setNeedsDriveAuth(!token);
        if (token) {
          refreshDriveList(token);
        }
      },
      () => {
        setDriveUser(null);
        setNeedsDriveAuth(true);
        setDriveBackups([]);
      },
    );
    return () => unsub();
  }, []);

  const refreshDriveList = async (tokenOverride?: string) => {
    const token = tokenOverride ?? getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      return;
    }
    setDriveBusy(true);
    setDriveError('');
    try {
      const files = await listDriveBackups(token);
      setDriveBackups(files);
    } catch (err: any) {
      setDriveError(err?.message || 'تعذر جلب النسخ الاحتياطية من Drive');
    } finally {
      setDriveBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setDriveError('');
    setDriveMsg('');
    setDriveBusy(true);
    try {
      const { user, accessToken } = await signInWithGoogleDrive();
      setDriveUser(user);
      setNeedsDriveAuth(false);
      await refreshDriveList(accessToken);
    } catch (err: any) {
      setDriveError(err?.message || 'تعذر تسجيل الدخول عبر Google');
    } finally {
      setDriveBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleDrive();
    setDriveUser(null);
    setNeedsDriveAuth(true);
    setDriveBackups([]);
    setDriveMsg('');
  };

  const handleUploadToDrive = async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      setDriveError('يرجى تسجيل الدخول بحساب Google أولاً');
      return;
    }
    setDriveBusy(true);
    setDriveError('');
    setDriveMsg('');
    try {
      const uploaded = await uploadDriveBackup(token, state);
      onMarkBackedUp(new Date().toISOString());
      setDriveMsg(`تم رفع النسخة الاحتياطية "${uploaded.name}" إلى Google Drive بنجاح.`);
      await refreshDriveList(token);
    } catch (err: any) {
      setDriveError(err?.message || 'فشل رفع النسخة إلى Drive');
    } finally {
      setDriveBusy(false);
    }
  };

  const confirmDriveRestore = async () => {
    if (!pendingDriveRestore) return;
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      setPendingDriveRestore(null);
      return;
    }
    setDriveBusy(true);
    setDriveError('');
    try {
      const restored = await downloadDriveBackup(token, pendingDriveRestore.id);
      onRestoreState(restored);
      setDriveMsg(`تمت استعادة البيانات من "${pendingDriveRestore.name}" بنجاح.`);
    } catch (err: any) {
      setDriveError(err?.message || 'تعذر استعادة النسخة الاحتياطية');
    } finally {
      setDriveBusy(false);
      setPendingDriveRestore(null);
    }
  };

  const confirmDriveDelete = async () => {
    if (!pendingDriveDelete) return;
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      setPendingDriveDelete(null);
      return;
    }
    setDriveBusy(true);
    setDriveError('');
    try {
      await deleteDriveBackup(token, pendingDriveDelete.id);
      setDriveMsg(`تم حذف النسخة "${pendingDriveDelete.name}" من Google Drive.`);
      await refreshDriveList(token);
    } catch (err: any) {
      setDriveError(err?.message || 'تعذر حذف الملف من Google Drive');
    } finally {
      setDriveBusy(false);
      setPendingDriveDelete(null);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecError('');
    setSecMessage('');
    if (newPin.trim().length < 4) {
      setSecError('يجب أن تتكون كلمة المرور أو رمز PIN من 4 أحرف/أرقام على الأقل');
      return;
    }
    if (newPin !== confirmPin) {
      setSecError('كلمتا المرور غير متطابقتين');
      return;
    }

    const salt = generateSalt();
    const hash = await hashSecret(newPin, salt);
    onUpdateSecurity({
      ...state.security,
      pinEnabled: true,
      pinSalt: salt,
      pinHash: hash,
    });
    setNewPin('');
    setConfirmPin('');
    setSecMessage('تم تفعيل الحماية بكلمة المرور وتشفيرها بنجاح.');
  };

  const handleDisablePin = () => {
    onUpdateSecurity({
      ...state.security,
      pinEnabled: false,
      pinHash: null,
      pinSalt: null,
      biometricEnabled: false,
      biometricCredentialId: null,
    });
    setSecMessage('تم تعطيل قفل الأمان.');
  };

  const handleEnableBiometric = async () => {
    setSecError('');
    setSecMessage('');
    if (!state.security.pinEnabled) {
      setSecError('قم بتعيين كلمة مرور/PIN احتياطية أولاً قبل تفعيل بصمة الإصبع');
      return;
    }
    try {
      const credId = await registerBiometricCredential('خزنتي');
      onUpdateSecurity({
        ...state.security,
        biometricEnabled: true,
        biometricCredentialId: credId,
      });
      setSecMessage('تم تسجيل بصمة الإصبع (WebAuthn) وربطها بهذا الجهاز بنجاح.');
    } catch (err: any) {
      setSecError(err?.message || 'تعذر تسجيل البصمة على هذا المتصفح أو الجهاز');
    }
  };

  const handleExportLocalBackup = () => {
    setLocalError('');
    const nowIso = new Date().toISOString();
    const payload: PortfolioState = { ...state, lastBackupAt: nowIso };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khaznaty-backup-${nowIso.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onMarkBackedUp(nowIso);
    setLocalMsg('تم تنزيل ملف النسخة الاحتياطية المحلي بنجاح.');
  };

  const handleLocalFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalError('');
    setLocalMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.wallets) || !Array.isArray(parsed.transactions)) {
        throw new Error('صيغة الملف غير مطابقة لنسخة خزنتي الاحتياطية');
      }
      setPendingLocalRestore(parsed as PortfolioState);
    } catch (err: any) {
      setLocalError(err?.message || 'تعذر قراءة ملف النسخة الاحتياطية');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Security: Password / PIN & Fingerprint */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  الحماية بكلمة مرور وبصمة الإصبع
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {state.security.pinEnabled ? 'القفل الأمني مفعل' : 'القفل الأمني غير مفعل'}
                </p>
              </div>
            </div>
            {state.security.pinEnabled && (
              <button
                type="button"
                onClick={onLockNow}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>قفل الآن</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSavePin} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="security-new-pin"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  {state.security.pinEnabled ? 'تغيير كلمة المرور / PIN' : 'تعيين كلمة مرور / PIN'}
                </label>
                <input
                  id="security-new-pin"
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="4 أحرف أو أرقام فأكثر"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label
                  htmlFor="security-confirm-pin"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  تأكيد كلمة المرور
                </label>
                <input
                  id="security-confirm-pin"
                  type="password"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="أعد الإدخال للتأكيد"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-sm font-mono-num"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {state.security.pinEnabled ? 'تحديث كلمة المرور' : 'تفعيل كلمة المرور'}
              </button>
              {state.security.pinEnabled && (
                <button
                  type="button"
                  onClick={handleDisablePin}
                  className="rounded-xl border border-rose-200 dark:border-rose-900/50 px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                >
                  إلغاء القفل
                </button>
              )}
            </div>
          </form>

          {/* Biometric & Transfer Gate */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  بصمة الإصبع (WebAuthn)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {biometricSupported
                    ? state.security.biometricEnabled
                      ? 'البصمة مسجلة ومفعلة على هذا الجهاز'
                      : 'جهازك يدعم بصمة الإصبع للفتح السريع'
                    : 'مستشعر البصمة غير متاح في بيئة المتصفح الحالية (كلمة المرور متاحة دائماً)'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleEnableBiometric}
                disabled={!biometricSupported || !state.security.pinEnabled}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Fingerprint className="h-4 w-4 text-emerald-500" />
                <span>{state.security.biometricEnabled ? 'إعادة تسجيل البصمة' : 'تفعيل البصمة'}</span>
              </button>
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                طلب التحقق الأمني قبل أي تحويل أو سحب نقدي من المحفظة
              </span>
              <input
                type="checkbox"
                checked={state.security.requireAuthOnTransfer}
                onChange={(e) =>
                  onUpdateSecurity({
                    ...state.security,
                    requireAuthOnTransfer: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-emerald-600 rounded"
              />
            </label>
          </div>

          {secError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{secError}</p>}
          {secMessage && <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{secMessage}</p>}
        </section>

        {/* Local Backup & Google Drive Cloud Backup */}
        <div className="space-y-6">
          {/* Local Backup */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <HardDriveDownload className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  النسخ الاحتياطي المحلي (ملف JSON)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {state.lastBackupAt
                    ? `آخر نسخة احتياطية: ${new Date(state.lastBackupAt).toLocaleString('ar-EG')}`
                    : 'احفظ نسخة كاملة من بياناتك على جهازك أو استعدها في أي وقت'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExportLocalBackup}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>تصدير نسخة احتياطية محلية</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleLocalFilePick}
                className="hidden"
                aria-label="اختيار ملف نسخة احتياطية محلية"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Upload className="h-4 w-4" />
                <span>استيراد واستعادة من ملف</span>
              </button>
            </div>

            {localError && <p className="text-xs text-rose-600 dark:text-rose-400">{localError}</p>}
            {localMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{localMsg}</p>}
          </section>

          {/* Google Drive Cloud Backup */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <CloudUpload className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    النسخ الاحتياطي السحابي (Google Drive)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {driveUser ? `متصل بحساب: ${driveUser.email}` : 'ارفع واستعد نسخك الاحتياطية بأمان على Drive'}
                  </p>
                </div>
              </div>

              {!needsDriveAuth && (
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>تسجيل الخروج</span>
                </button>
              )}
            </div>

            {needsDriveAuth ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  سجل الدخول بحساب Google لمنح التطبيق إذن حفظ وقراءة ملفات النسخ الاحتياطي الخاصة بك فقط على Google Drive.
                </p>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={driveBusy}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-icon">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span>Sign in with Google</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUploadToDrive}
                    disabled={driveBusy}
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                  >
                    <CloudUpload className="h-4 w-4" />
                    <span>{driveBusy ? 'جاري المزامنة...' : 'رفع نسخة احتياطية الآن إلى Drive'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => refreshDriveList()}
                    disabled={driveBusy}
                    aria-label="تحديث قائمة النسخ السحابية"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${driveBusy ? 'animate-spin' : ''}`} />
                    <span>تحديث القائمة</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {driveBackups.length === 0 ? (
                    <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                      لا توجد نسخ احتياطية مرفوعة على Google Drive حتى الآن.
                    </p>
                  ) : (
                    driveBackups.map((file) => (
                      <div key={file.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate font-mono-num">
                            {file.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {new Date(file.modifiedTime).toLocaleString('ar-EG')}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPendingDriveRestore(file)}
                            aria-label={`استعادة ${file.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <RotateCcw className="h-3.5 w-3.5 text-emerald-500" />
                            <span>استعادة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDriveDelete(file)}
                            aria-label={`حذف ${file.name}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {driveError && <p className="text-xs text-rose-600 dark:text-rose-400">{driveError}</p>}
            {driveMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{driveMsg}</p>}
          </section>
        </div>
      </div>

      {/* Mobile App (PWA) & Android APK Packaging Guide */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                تطبيق الموبايل والعمل بدون إنترنت (PWA)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تثبيت خزنتي كتطبيق مستقل على أندرويد وآيفون بشاشة كاملة وأيقونة خاصة
              </p>
            </div>
          </div>

          <PWAInstallButton variant="card" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5">
            <p className="font-bold text-slate-900 dark:text-slate-100">
              التثبيت المباشر على الموبايل (بدون تحميل ملفات خارجية):
            </p>
            <p>
              على أندرويد (Chrome): اضغط زر «تثبيت التطبيق» بالأعلى أو قائمة المتصفح (⋮) ثم «تثبيت التطبيق». وعلى آيفون (Safari): مشاركة ← «إضافة إلى الشاشة الرئيسية».
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5">
            <p className="font-bold text-slate-900 dark:text-slate-100">
              التحويل إلى ملف APK للأندرويد:
            </p>
            <p>
              التطبيق مُجهّز بالكامل بملف Manifest وأيقونات أندرويد وService Worker، ويمكن تحويل رابط التطبيق المنشور مباشرة إلى ملف APK موقّع عبر أداة PWABuilder أو Capacitor.
            </p>
          </div>
        </div>
      </section>

      {/* Mandatory Explicit Confirmations for Local Restore, Drive Restore, and Drive Delete */}
      <ConfirmModal
        open={Boolean(pendingLocalRestore)}
        title="تأكيد استعادة النسخة المحلية"
        description={
          pendingLocalRestore
            ? `سيتم استبدال بياناتك الحالية بالنسخة المختارة (${pendingLocalRestore.wallets.length} محافظ، ${pendingLocalRestore.transactions.length} معاملة، ${pendingLocalRestore.goldHoldings.length} بند ذهب). هل تريد المتابعة؟`
            : ''
        }
        confirmLabel="استعادة البيانات"
        destructive
        onConfirm={() => {
          if (pendingLocalRestore) {
            onRestoreState(pendingLocalRestore);
            setLocalMsg('تمت استعادة البيانات من الملف المحلي بنجاح.');
          }
          setPendingLocalRestore(null);
        }}
        onCancel={() => setPendingLocalRestore(null)}
      />

      <ConfirmModal
        open={Boolean(pendingDriveRestore)}
        title="تأكيد الاستعادة من Google Drive"
        description={`سيتم تحميل "${pendingDriveRestore?.name}" واستبدال البيانات الحالية في التطبيق. هل تريد المتابعة؟`}
        confirmLabel="تأكيد الاستعادة"
        destructive
        busy={driveBusy}
        onConfirm={confirmDriveRestore}
        onCancel={() => setPendingDriveRestore(null)}
      />

      <ConfirmModal
        open={Boolean(pendingDriveDelete)}
        title="حذف ملف من Google Drive"
        description={`هل أنت متأكد من حذف النسخة الاحتياطية "${pendingDriveDelete?.name}" نهائياً من Google Drive؟`}
        confirmLabel="حذف من Drive"
        destructive
        busy={driveBusy}
        onConfirm={confirmDriveDelete}
        onCancel={() => setPendingDriveDelete(null)}
      />
    </div>
  );
};
