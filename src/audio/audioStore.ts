/**
 * Local store for optional speaking recordings (spec §9.2 "never upload
 * automatically"). Recordings live in IndexedDB on this device only. There is
 * no network code here, and nothing else in the app reads these blobs except
 * the learner's own playback.
 */
export interface AudioStore {
  put(ref: string, blob: Blob): Promise<void>;
  get(ref: string): Promise<Blob | null>;
  delete(ref: string): Promise<void>;
  clear(): Promise<void>;
}

export const AUDIO_DB = 'sanor-word2world-audio';
const STORE = 'recordings';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(AUDIO_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req.result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

export class IndexedDbAudioStore implements AudioStore {
  put(ref: string, blob: Blob) {
    return run('readwrite', (s) => s.put(blob, ref)).then(() => undefined);
  }
  get(ref: string) {
    return run<unknown>('readonly', (s) => s.get(ref)).then((v) => (v instanceof Blob ? v : null));
  }
  delete(ref: string) {
    return run('readwrite', (s) => s.delete(ref)).then(() => undefined);
  }
  clear() {
    return run('readwrite', (s) => s.clear()).then(() => undefined);
  }
}

export class MemoryAudioStore implements AudioStore {
  readonly blobs = new Map<string, Blob>();
  async put(ref: string, blob: Blob) {
    this.blobs.set(ref, blob);
  }
  async get(ref: string) {
    return this.blobs.get(ref) ?? null;
  }
  async delete(ref: string) {
    this.blobs.delete(ref);
  }
  async clear() {
    this.blobs.clear();
  }
}

/** IndexedDB when the browser has it; otherwise recordings stay in memory until the page closes. */
export const defaultAudioStore = (): AudioStore => (typeof indexedDB !== 'undefined' ? new IndexedDbAudioStore() : new MemoryAudioStore());
