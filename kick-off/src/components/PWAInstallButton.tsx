import React, { useState } from 'react';
import { Download, RefreshCw, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onFallbackRefresh?: () => void;
  isRefreshing?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onFallbackRefresh,
  isRefreshing = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstallable && !isInstalled) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex items-center gap-2 min-h-[40px] rounded-lg bg-pitch-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-pitch-500 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-500"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>App installieren</span>
      </button>
    );
  }

  if (isIOS && !isInstalled) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 min-h-[40px] rounded-lg bg-pitch-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-pitch-500 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-500"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Zum Homescreen</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl pb-safe"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
            >
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-neutral-900 dark:text-neutral-100"
                >
                  Auf iPhone &amp; iPad installieren
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Schließen"
                  className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-pitch-600 dark:text-pitch-400 mt-0.5">
                    01
                  </span>
                  <span>
                    Tippe unten in Safari auf das{' '}
                    <strong className="text-neutral-900 dark:text-neutral-100 inline-flex items-center gap-1">
                      Teilen-Symbol <Share className="w-3.5 h-3.5 inline" />
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-pitch-600 dark:text-pitch-400 mt-0.5">
                    02
                  </span>
                  <span>
                    Wähle im Menü{' '}
                    <strong className="text-neutral-900 dark:text-neutral-100">
                      Zum Home-Bildschirm
                    </strong>
                    .
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full min-h-[44px] rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Verstanden
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (onFallbackRefresh) {
    return (
      <button
        type="button"
        onClick={onFallbackRefresh}
        disabled={isRefreshing}
        className="inline-flex items-center gap-2 min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-500"
      >
        <RefreshCw className={`w-4 h-4 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`} />
        <span>Aktualisieren</span>
      </button>
    );
  }

  return null;
};
