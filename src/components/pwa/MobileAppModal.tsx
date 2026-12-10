import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Package,
  Share,
  Smartphone,
  Terminal,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { buildAndroidApkPlan } from '../../engine/mobileApp';

interface MobileAppModalProps {
  open: boolean;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

type ModalTab = 'install' | 'pwabuilder' | 'capacitor';

export const MobileAppModal: React.FC<MobileAppModalProps> = ({
  open,
  onClose,
  onNotify,
}) => {
  const { canNativeInstall, isInstalled, isAndroid, isIOS, install } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<ModalTab>('install');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://folioos.app';
  const apkPlan = useMemo(() => buildAndroidApkPlan(origin), [origin]);

  if (!open) return null;

  const copyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify?.(`Copied ${label}`);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000);
    } catch {
      onNotify?.(`Copy manually: ${value}`);
    }
  };

  const handleNativeInstall = async () => {
    setInstalling(true);
    const outcome = await install();
    setInstalling(false);
    if (outcome === 'accepted') {
      onNotify?.('Folio OS installed on your device');
      onClose();
    } else if (outcome === 'unavailable') {
      onNotify?.('Use your browser menu to Add to Home Screen');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mobile App and Android APK"
        data-testid="mobile-app-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#18181D] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Folio OS app icon"
              className="w-10 h-10 rounded-xl border border-neutral-200 dark:border-[#2F2F3A] shrink-0 object-cover"
            />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                Folio OS Mobile &amp; Android APK
              </h2>
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] truncate">
                Installable standalone PWA · Offline-ready · Capacitor Android project
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close mobile app modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-neutral-200/70 dark:border-[#27272E]/80 grid grid-cols-3 sm:flex items-center gap-1.5 shrink-0">
          {(
            [
              { id: 'install', label: 'Install on Phone', shortLabel: 'Install', icon: Smartphone },
              { id: 'pwabuilder', label: 'Android APK (Fast)', shortLabel: 'APK (Fast)', icon: Package },
              { id: 'capacitor', label: 'Offline APK Build', shortLabel: 'Offline APK', icon: Terminal },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`mobile-modal-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-neutral-900 text-white dark:bg-[#25252E] dark:text-[#ECECEF]'
                    : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1 min-h-0">
          {activeTab === 'install' && (
            <div className="space-y-4">
              {isInstalled ? (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="font-semibold">Installed in Standalone App Mode</div>
                    <div className="text-[11px] opacity-85 mt-0.5">
                      Folio OS is running full-screen without browser chrome and caches pages locally.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#131317] border border-neutral-200 dark:border-[#27272E] space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        Instant Install on Android &amp; iPhone
                      </div>
                      <p className="text-neutral-500 dark:text-[#9A9AA6] mt-1 leading-relaxed">
                        Installs directly onto your home screen and Android app drawer with full-screen standalone display, adaptive icon, and offline caching — no sideloading warnings.
                      </p>
                    </div>
                  </div>

                  {canNativeInstall ? (
                    <button
                      type="button"
                      disabled={installing}
                      onClick={handleNativeInstall}
                      className="w-full py-2.5 px-4 rounded-xl text-white font-semibold text-xs inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-60"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Download className="w-4 h-4" />
                      <span>{installing ? 'Opening Install Prompt…' : 'Install Folio OS Now'}</span>
                    </button>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      <div
                        className={`p-3 rounded-lg border ${
                          isAndroid || !isIOS
                            ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]'
                            : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]'
                        }`}
                      >
                        <div className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
                          Android (Chrome / Edge / Brave)
                        </div>
                        <ol className="mt-1.5 pl-4 list-decimal space-y-1 text-neutral-600 dark:text-[#A5A5B2]">
                          <li>Open this Folio OS link in Chrome on your Android phone.</li>
                          <li>
                            Tap the <strong className="text-neutral-900 dark:text-[#ECECEF]">⋮</strong> menu in the top-right corner.
                          </li>
                          <li>
                            Tap <strong className="text-neutral-900 dark:text-[#ECECEF]">Install app</strong> (or <strong className="text-neutral-900 dark:text-[#ECECEF]">Add to Home screen</strong>) to install like a native Android app.
                          </li>
                        </ol>
                      </div>

                      <div
                        className={`p-3 rounded-lg border ${
                          isIOS
                            ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]'
                            : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]'
                        }`}
                      >
                        <div className="font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-1.5">
                          <Share className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>iPhone / iPad (Safari)</span>
                        </div>
                        <p className="mt-1 text-neutral-600 dark:text-[#A5A5B2] leading-relaxed">
                          Tap the <strong className="text-neutral-900 dark:text-[#ECECEF]">Share</strong> icon in Safari, then choose <strong className="text-neutral-900 dark:text-[#ECECEF]">Add to Home Screen</strong>.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#131317] flex items-start gap-2.5">
                  <WifiOff className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-neutral-900 dark:text-[#ECECEF]">Offline Storage</div>
                    <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                      Service worker + IndexedDB keep your notes and spaces working offline.
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#131317] flex items-start gap-2.5">
                  <Package className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-neutral-900 dark:text-[#ECECEF]">APK Ready</div>
                    <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                      Full manifest + maskable icons + Capacitor config ready to package.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pwabuilder' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#131317] border border-neutral-200 dark:border-[#27272E] space-y-3">
                <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Generate a Downloadable Android .APK (No Android Studio Needed)
                </div>
                <p className="text-neutral-500 dark:text-[#9A9AA6] leading-relaxed">
                  Folio OS ships with a complete Web App Manifest, Workbox service worker, and 512px adaptive maskable icons. Paste your deployed Folio OS URL into Microsoft&apos;s free <strong className="text-neutral-800 dark:text-[#ECECEF]">PWABuilder</strong> to download an installable Android <code className="font-mono">.apk</code> package immediately.
                </p>

                <div className="flex items-center gap-2">
                  <code className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#2B2B35] font-mono text-[11px] text-neutral-800 dark:text-[#ECECEF] truncate">
                    {apkPlan.pwaUrl}
                  </code>
                  <button
                    type="button"
                    data-testid="copy-pwa-url-btn"
                    onClick={() => copyText('url', apkPlan.pwaUrl, 'app URL')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-neutral-900 dark:bg-[#262630] text-white shrink-0 hover:opacity-90"
                  >
                    {copiedKey === 'url' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                </div>

                <ol className="pl-4 list-decimal space-y-1.5 text-neutral-600 dark:text-[#A5A5B2]">
                  <li>Copy your live Folio OS URL above (or use the Shared App URL).</li>
                  <li>
                    Open PWABuilder, paste the URL, and click <strong className="text-neutral-900 dark:text-[#ECECEF]">Package for Stores → Android → Download</strong>.
                  </li>
                  <li>
                    Transfer the generated <code className="font-mono">app-release-signed.apk</code> to your Android phone and tap to install.
                  </li>
                </ol>

                <a
                  href={apkPlan.pwabuilderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl text-white font-semibold text-xs inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>Open PWABuilder APK Packager</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {activeTab === 'capacitor' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#131317] border border-neutral-200 dark:border-[#27272E] space-y-3">
                <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Standalone Offline Android APK (Capacitor + GitHub Actions)
                </div>
                <p className="text-neutral-500 dark:text-[#9A9AA6] leading-relaxed">
                  For a fully self-contained offline <code className="font-mono">.apk</code> (App ID: <code className="font-mono text-neutral-800 dark:text-[#ECECEF]">{apkPlan.appId}</code>), this project already includes <code className="font-mono">capacitor.config.ts</code> and an automated GitHub Actions workflow at <code className="font-mono">{apkPlan.workflowPath}</code>.
                </p>

                <div className="p-3 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#2B2B35] space-y-1.5">
                  <div className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    Option A — Cloud Build via GitHub Actions (No Local SDK)
                  </div>
                  <p className="text-neutral-600 dark:text-[#A5A5B2] leading-relaxed">
                    Export/push this project to GitHub → open the <strong className="text-neutral-900 dark:text-[#ECECEF]">Actions</strong> tab → run <strong className="text-neutral-900 dark:text-[#ECECEF]">Build Folio OS Android APK</strong> → download <code className="font-mono">FolioOS-android-debug-apk</code>.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      Option B — Local Build (Node + Android Studio / JDK 21)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'cap',
                          apkPlan.capacitorCommands.join('\n'),
                          'Capacitor build commands'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                    >
                      {copiedKey === 'cap' ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy commands</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3 rounded-lg bg-neutral-950 text-neutral-200 font-mono text-[11px] overflow-x-auto leading-relaxed border border-neutral-800">
                    {apkPlan.capacitorCommands.join('\n')}
                  </pre>
                  <p className="text-[11px] text-neutral-500 dark:text-[#8E8E9B]">
                    Outputs installable APK at <code className="font-mono">android/app/build/outputs/apk/debug/app-debug.apk</code>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
