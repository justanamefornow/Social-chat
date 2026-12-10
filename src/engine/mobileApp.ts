import { SocialState } from '../types/workspace';

export type MobilePlatform = 'android' | 'ios' | 'desktop';
export type MobileBottomTab = 'chats' | 'feed' | 'broadcast' | 'democracy' | 'more';

export function detectMobilePlatform(
  userAgent: string,
  maxTouchPoints = 0
): MobilePlatform {
  const ua = (userAgent || '').toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  // iPadOS 13+ reports Macintosh UA with touch support
  if (/macintosh/.test(ua) && maxTouchPoints > 1) return 'ios';
  return 'desktop';
}

export function isStandaloneDisplay(
  matchMediaStandalone: boolean,
  navigatorStandalone = false
): boolean {
  return Boolean(matchMediaStandalone || navigatorStandalone);
}

export function resolveMobileBottomTab(
  activeSpace: SocialState['activeSpace'],
  dmSubView?: SocialState['dmSubView']
): MobileBottomTab {
  if (activeSpace === 'dm') {
    if (dmSubView === 'feed' || dmSubView === 'statuses') return 'feed';
    if (dmSubView === 'broadcast') return 'broadcast';
    if (dmSubView === 'democracy') return 'democracy';
    if (dmSubView === 'chat' || dmSubView === 'friends' || !dmSubView) return 'chats';
    return 'more';
  }
  return 'more';
}

export interface AndroidApkBuildPlan {
  appId: string;
  appName: string;
  pwaUrl: string;
  pwabuilderUrl: string;
  capacitorCommands: string[];
  workflowPath: string;
}

export function buildAndroidApkPlan(origin: string): AndroidApkBuildPlan {
  const cleanOrigin = (origin || 'https://localhost:3000').replace(/\/+$/, '');
  return {
    appId: 'app.folioos.mobile',
    appName: 'Folio OS',
    pwaUrl: cleanOrigin,
    pwabuilderUrl: `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(cleanOrigin)}`,
    capacitorCommands: [
      'npm install @capacitor/core @capacitor/cli @capacitor/android',
      'npm run build',
      'npx cap add android',
      'npx cap sync android',
      'cd android && ./gradlew assembleDebug',
    ],
    workflowPath: '.github/workflows/build-android-apk.yml',
  };
}
