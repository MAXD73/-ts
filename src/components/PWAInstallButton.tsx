import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label="تثبيت تطبيق الموبايل"
          data-testid="pwa-install-btn"
          className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 sm:px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span className="hidden md:inline">تثبيت التطبيق</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          data-testid="pwa-install-card-btn"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          <span>{isInstallable ? 'تثبيت التطبيق الآن على الجهاز' : 'طريقة التثبيت على الموبايل'}</span>
        </button>
      )}

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <h3 id="pwa-guide-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                    تثبيت خزنتي على الموبايل
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="إغلاق دليل التثبيت"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isIOS ? (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <p className="font-bold text-slate-900 dark:text-slate-100">على الآيفون والآيباد (Safari):</p>
                  <p>1. افتح رابط التطبيق في متصفح Safari.</p>
                  <p>2. اضغط على زر المشاركة (Share) أسفل الشاشة.</p>
                  <p>3. اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen) ثم «إضافة».</p>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5">
                    <p className="font-bold text-slate-900 dark:text-slate-100">
                      التثبيت المباشر على أندرويد (يعمل كتطبيق مستقل بشاشة كاملة):
                    </p>
                    <p>1. افتح رابط التطبيق مباشرة في متصفح Chrome على هاتفك.</p>
                    <p>2. اضغط قائمة المتصفح (⋮) بالأعلى واختر «تثبيت التطبيق» (Install app).</p>
                    <p>3. سيظهر التطبيق بأيقونته في قائمة التطبيقات ويعمل بدون إنترنت لبياناتك المحفوظة.</p>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-1.5">
                    <p className="font-bold text-slate-900 dark:text-slate-100">
                      في حال الحاجة لملف APK مستقل:
                    </p>
                    <p>
                      بعد نشر التطبيق على رابط عام، يمكنك إدخال الرابط في أداة PWABuilder لتوليد ملف APK موقّع جاهز للتثبيت، لأن بيئة التشغيل السحابية الحالية لا تتضمن Android SDK.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                فهمت
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
