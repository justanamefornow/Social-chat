import React from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onOpenModal: () => void;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onOpenModal,
  compact = false,
}) => {
  const { canNativeInstall, isInstalled } = usePWAInstall();

  return (
    <button
      type="button"
      data-testid="install-app-btn"
      aria-label={isInstalled ? 'Mobile App & Android APK options' : 'Install Mobile App or get Android APK'}
      onClick={onOpenModal}
      className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
        compact ? 'px-2 py-1.5' : 'px-2.5 py-1.5'
      } ${
        canNativeInstall
          ? 'text-white shadow-xs hover:opacity-95'
          : 'bg-white dark:bg-[#1B1B21] text-neutral-700 dark:text-[#ECECEF] border border-neutral-200 dark:border-[#2C2C36] hover:border-[var(--accent)] hover:text-[var(--accent)]'
      }`}
      style={canNativeInstall ? { backgroundColor: 'var(--accent)' } : undefined}
    >
      {canNativeInstall ? (
        <Download className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Smartphone className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
      )}
      {!compact && (
        <span className="hidden sm:inline whitespace-nowrap">
          {isInstalled ? 'Android APK' : 'Get Mobile App'}
        </span>
      )}
    </button>
  );
};
