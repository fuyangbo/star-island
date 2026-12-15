export const RECORDER_DB_NAME = 'alpaca-chinese-recordings';
export const RECORDER_STORE_NAME = 'recordings';
export const MAX_LESSON_RECORDINGS = 30;
const RECORDER_DB_VERSION = 1;

export interface LessonRecordingRecord {
  key: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  updatedAt: number;
}

export interface LessonRecordingMeta {
  key: string;
  childScope: string;
  storyId: string;
  mimeType: string;
  durationSec: number;
  updatedAt: number;
  size: number;
}

export interface LessonRecordingItem extends LessonRecordingMeta {
  blob: Blob;
}

const memoryStore = new Map<string, LessonRecordingRecord>();

function normalizeSegment(raw: string | undefined, fallback: string): string {
  const cleaned = typeof raw === 'string' ? raw.trim().slice(0, 64) : '';
  return cleaned || fallback;
}

export function makeLessonRecordingKey(
  childScope: string | undefined,
  storyId: string
): string {
  const scope = normalizeSegment(childScope, 'local');
  const story = normalizeSegment(storyId, 'unknown');
  return `${scope}:${story}`;
}

function parseKeyParts(key: string): { childScope: string; storyId: string } {
  const sepIdx = key.indexOf(':');
  if (sepIdx < 0) return { childScope: 'local', storyId: key };
  return {
    childScope: key.slice(0, sepIdx) || 'local',
    storyId: key.slice(sepIdx + 1) || ''
  };
}

function toMeta(rec: LessonRecordingRecord): LessonRecordingMeta {
  const { childScope, storyId } = parseKeyParts(rec.key);
  return {
    key: rec.key,
    childScope,
    storyId,
    mimeType: rec.mimeType,
    durationSec: rec.durationSec,
    updatedAt: rec.updatedAt,
    size: rec.blob?.size ?? 0
  };
}

function toItem(rec: LessonRecordingRecord): LessonRecordingItem {
  return {
    ...toMeta(rec),
    blob: rec.blob
  };
}

function hasIndexedDb(): boolean {
  return (
    typeof indexedDB !== 'undefined' &&
    indexedDB !== null &&
    typeof indexedDB.open === 'function'
  );
}

function openRecorderDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(RECORDER_DB_NAME, RECORDER_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(RECORDER_STORE_NAME)) {
          db.createObjectStore(RECORDER_STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function pruneMemoryStore(): void {
  if (memoryStore.size <= MAX_LESSON_RECORDINGS) return;
  const sorted = Array.from(memoryStore.values()).sort(
    (a, b) => a.updatedAt - b.updatedAt
  );
  const toDrop = sorted.length - MAX_LESSON_RECORDINGS;
  for (let i = 0; i < toDrop; i += 1) {
    const item = sorted[i];
    if (item) memoryStore.delete(item.key);
  }
}

function readAllFromStore(store: IDBObjectStore): Promise<LessonRecordingRecord[]> {
  return new Promise((resolve) => {
    try {
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result)
          ? (req.result as LessonRecordingRecord[])
          : [];
        resolve(rows);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

/**
 * 保存本课朗读/背诵录音到本机 IndexedDB（超过 30 条自动清理最旧记录）。
 * 无 IndexedDB 或受限环境自动降级为内存存储且绝不抛错。
 */
export async function saveLessonRecording(
  childScope: string | undefined,
  storyId: string,
  blob: Blob,
  durationSec: number,
  mimeType?: string,
  now: number = Date.now()
): Promise<LessonRecordingRecord> {
  const key = makeLessonRecordingKey(childScope, storyId);
  const record: LessonRecordingRecord = {
    key,
    blob,
    mimeType: (mimeType || blob.type || 'audio/webm').slice(0, 80),
    durationSec: Math.max(1, Math.round(Number.isFinite(durationSec) ? durationSec : 1)),
    updatedAt: Number.isFinite(now) && now >= 0 ? Math.trunc(now) : Date.now()
  };

  const db = await openRecorderDb();
  if (!db) {
    memoryStore.set(key, record);
    pruneMemoryStore();
    return record;
  }

  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(RECORDER_STORE_NAME, 'readwrite');
      const store = tx.objectStore(RECORDER_STORE_NAME);
      store.put(record);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const rows = Array.isArray(getAllReq.result)
          ? (getAllReq.result as LessonRecordingRecord[])
          : [];
        if (rows.length > MAX_LESSON_RECORDINGS) {
          rows.sort((a, b) => a.updatedAt - b.updatedAt);
          const excess = rows.length - MAX_LESSON_RECORDINGS;
          for (let i = 0; i < excess; i += 1) {
            const oldest = rows[i];
            if (oldest && oldest.key !== key) {
              store.delete(oldest.key);
            }
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        memoryStore.set(key, record);
        pruneMemoryStore();
        resolve();
      };
      tx.onabort = () => {
        memoryStore.set(key, record);
        pruneMemoryStore();
        resolve();
      };
    });
  } catch {
    memoryStore.set(key, record);
    pruneMemoryStore();
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }

  return record;
}

/**
 * 加载某孩子某篇课文已留存的本机录音；无记录或出错时返回 null。
 */
export async function loadLessonRecording(
  childScope: string | undefined,
  storyId: string
): Promise<LessonRecordingRecord | null> {
  const key = makeLessonRecordingKey(childScope, storyId);
  const db = await openRecorderDb();
  if (!db) {
    return memoryStore.get(key) ?? null;
  }

  try {
    const found = await new Promise<LessonRecordingRecord | null>((resolve) => {
      const tx = db.transaction(RECORDER_STORE_NAME, 'readonly');
      const store = tx.objectStore(RECORDER_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const val = req.result as LessonRecordingRecord | undefined;
        resolve(val && val.blob ? val : null);
      };
      req.onerror = () => resolve(null);
    });
    return found ?? memoryStore.get(key) ?? null;
  } catch {
    return memoryStore.get(key) ?? null;
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

/**
 * 删除某孩子某篇课文的本机录音。
 */
export async function deleteLessonRecording(
  childScope: string | undefined,
  storyId: string
): Promise<void> {
  const key = makeLessonRecordingKey(childScope, storyId);
  memoryStore.delete(key);

  const db = await openRecorderDb();
  if (!db) return;

  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(RECORDER_STORE_NAME, 'readwrite');
      tx.objectStore(RECORDER_STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // ignore
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

/**
 * 列出已留存录音的元信息（可选按 childScope 过滤），按保存时间倒序排列。
 */
export async function listLessonRecordingMeta(
  childScope?: string
): Promise<LessonRecordingMeta[]> {
  const normalizedScope =
    childScope !== undefined ? normalizeSegment(childScope, 'local') : undefined;
  const db = await openRecorderDb();
  let records: LessonRecordingRecord[] = [];

  if (!db) {
    records = Array.from(memoryStore.values());
  } else {
    try {
      const tx = db.transaction(RECORDER_STORE_NAME, 'readonly');
      const store = tx.objectStore(RECORDER_STORE_NAME);
      records = await readAllFromStore(store);
    } catch {
      records = Array.from(memoryStore.values());
    } finally {
      try {
        db.close();
      } catch {
        // ignore
      }
    }
  }

  return records
    .map(toMeta)
    .filter((meta) => !normalizedScope || meta.childScope === normalizedScope)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * 列出指定孩子保存的全部背诵录音完整记录（含 Blob，供作品集直接试听与删除），
 * 严格按 childScope 隔离并按保存时间倒序排列。
 */
export async function listStoryRecordings(
  childScope?: string
): Promise<LessonRecordingItem[]> {
  const normalizedScope =
    childScope !== undefined ? normalizeSegment(childScope, 'local') : undefined;
  const db = await openRecorderDb();
  let records: LessonRecordingRecord[] = [];

  if (!db) {
    records = Array.from(memoryStore.values());
  } else {
    try {
      const tx = db.transaction(RECORDER_STORE_NAME, 'readonly');
      const store = tx.objectStore(RECORDER_STORE_NAME);
      records = await readAllFromStore(store);
    } catch {
      records = Array.from(memoryStore.values());
    } finally {
      try {
        db.close();
      } catch {
        // ignore
      }
    }
  }

  return records
    .filter((rec) => Boolean(rec && rec.blob))
    .map(toItem)
    .filter((item) => !normalizedScope || item.childScope === normalizedScope)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** 仅用于单元测试重置降级内存存储 */
export function __resetMemoryRecordingStoreForTests(): void {
  memoryStore.clear();
}
