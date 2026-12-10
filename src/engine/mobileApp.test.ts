import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAndroidApkPlan,
  detectMobilePlatform,
  isStandaloneDisplay,
  resolveMobileBottomTab,
} from './mobileApp';

test('detectMobilePlatform classifies Android, iOS, iPadOS, and desktop', () => {
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile'),
    'android'
  );
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15'),
    'ios'
  );
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5),
    'ios'
  );
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0', 0),
    'desktop'
  );
});

test('isStandaloneDisplay handles browser and iOS navigator standalone flags', () => {
  assert.equal(isStandaloneDisplay(true, false), true);
  assert.equal(isStandaloneDisplay(false, true), true);
  assert.equal(isStandaloneDisplay(false, false), false);
});

test('resolveMobileBottomTab maps spaces and subviews accurately', () => {
  assert.equal(resolveMobileBottomTab('dm', 'chat'), 'chats');
  assert.equal(resolveMobileBottomTab('dm', 'friends'), 'chats');
  assert.equal(resolveMobileBottomTab('dm', 'feed'), 'feed');
  assert.equal(resolveMobileBottomTab('dm', 'broadcast'), 'broadcast');
  assert.equal(resolveMobileBottomTab('dm', 'democracy'), 'democracy');
  assert.equal(resolveMobileBottomTab('dm', 'jobs'), 'more');
  assert.equal(resolveMobileBottomTab('dm', 'network'), 'more');
  assert.equal(resolveMobileBottomTab('private', 'chat'), 'more');
  assert.equal(resolveMobileBottomTab('learning', 'chat'), 'more');
  assert.equal(resolveMobileBottomTab('server', 'chat'), 'more');
});

test('buildAndroidApkPlan constructs valid PWABuilder URL and Capacitor commands', () => {
  const plan = buildAndroidApkPlan('https://example.run.app/');
  assert.equal(plan.appId, 'app.folioos.mobile');
  assert.equal(plan.pwaUrl, 'https://example.run.app');
  assert.ok(plan.pwabuilderUrl.includes('https%3A%2F%2Fexample.run.app'));
  assert.ok(plan.capacitorCommands.some((c) => c.includes('assembleDebug')));
  assert.equal(plan.workflowPath, '.github/workflows/build-android-apk.yml');
});
