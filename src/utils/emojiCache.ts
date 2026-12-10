import { normalizeEmojiKey } from '../data/fluentEmojis';

const DB_NAME = 'folio_os_emoji_cache';
const STORE_NAME = 'emojis';
const DB_VERSION = 1;

const memoryCache = new Map<string, string>();
const inflightFetches = new Map<string, Promise<string | null>>();
let bootstrapLoaded = false;

function readEmbeddedEmojiBootstrap(): void {
  if (bootstrapLoaded || typeof document === 'undefined') return;
  bootstrapLoaded = true;
  try {
    const el = document.getElementById('folio-emoji-cache');
    if (el && el.textContent) {
      const parsed = JSON.parse(el.textContent) as Record<string, string>;
      for (const [key, dataUrl] of Object.entries(parsed)) {
        if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
          memoryCache.set(normalizeEmojiKey(key), dataUrl);
        }
      }
    }
  } catch {
    // ignore invalid embedded cache
  }
}

function openEmojiDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getSyncCachedEmojiDataUrl(char: string): string | null {
  readEmbeddedEmojiBootstrap();
  return memoryCache.get(normalizeEmojiKey(char)) || null;
}

export async function getCachedEmojiDataUrl(char: string): Promise<string | null> {
  readEmbeddedEmojiBootstrap();
  const key = normalizeEmojiKey(char);
  const mem = memoryCache.get(key);
  if (mem) return mem;

  const db = await openEmojiDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const val = typeof req.result === 'string' ? req.result : null;
        if (val) memoryCache.set(key, val);
        resolve(val);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putCachedEmojiDataUrl(key: string, dataUrl: string): Promise<void> {
  memoryCache.set(key, dataUrl);
  const db = await openEmojiDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Fetches an Animated Fluent Emoji PNG via primary or mirror URL and caches
 * its base64 Data URL in IndexedDB so offline reloads and exported HTML snapshots
 * render animations without network access.
 */
export async function cacheEmojiFromUrls(
  char: string,
  urls: { primary: string; mirror: string }
): Promise<string | null> {
  const key = normalizeEmojiKey(char);
  const existing = await getCachedEmojiDataUrl(key);
  if (existing) return existing;

  const pending = inflightFetches.get(key);
  if (pending) return pending;

  const task = (async () => {
    for (const url of [urls.primary, urls.mirror]) {
      try {
        const resp = await fetch(url, { mode: 'cors', referrerPolicy: 'no-referrer' });
        if (!resp.ok) continue;
        const blob = await resp.blob();
        if (!blob.type.startsWith('image/')) continue;
        const dataUrl = await blobToDataUrl(blob);
        if (dataUrl) {
          await putCachedEmojiDataUrl(key, dataUrl);
          return dataUrl;
        }
      } catch {
        // try next mirror or gracefully return null
      }
    }
    return null;
  })();

  inflightFetches.set(key, task);
  const result = await task;
  inflightFetches.delete(key);
  return result;
}

/**
 * Exports all cached emoji Data URLs (memory + IndexedDB) for embedding into
 * single-file offline HTML snapshots.
 */
export async function exportEmojiCacheMap(): Promise<Record<string, string>> {
  readEmbeddedEmojiBootstrap();
  const out: Record<string, string> = {};
  for (const [k, v] of memoryCache.entries()) {
    out[k] = v;
  }
  const db = await openEmojiDb();
  if (!db) return out;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            out[cursor.key] = cursor.value;
          }
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve(out);
    } catch {
      resolve(out);
    }
  });
}
