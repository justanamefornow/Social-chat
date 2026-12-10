import { WorkspaceState } from '../types/workspace';

const DB_NAME = 'folio_os_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace_store';
const STATE_KEY = 'active_workspace';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function readEmbeddedBootstrapState(): WorkspaceState | null {
  if (typeof document === 'undefined') return null;
  const el = document.getElementById('workspace-bootstrap');
  if (!el || !el.textContent?.trim()) return null;
  try {
    const parsed = JSON.parse(el.textContent);
    if (parsed && typeof parsed === 'object' && parsed.pages && parsed.settings) {
      return parsed as WorkspaceState;
    }
  } catch {
    return null;
  }
  return null;
}

export async function loadWorkspaceFromIndexedDB(): Promise<WorkspaceState | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => {
        const res = req.result;
        if (res && typeof res === 'object' && res.pages && res.settings) {
          resolve(res as WorkspaceState);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveWorkspaceToIndexedDB(state: WorkspaceState): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback to localStorage if IndexedDB is blocked in restricted mode
    try {
      localStorage.setItem('folio_os_fallback', JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export async function clearWorkspaceStorage(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem('folio_os_fallback');
  } catch {
    // ignore
  }
}
