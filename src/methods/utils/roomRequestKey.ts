/**
 * One key per "create a room" request, so MediaSFU Cloud can tell a new room from a repeat of the same request.
 *
 * - A new create gets a new key: two hosts with the same name never land in each other's room.
 * - When the answer never arrived (lost connection, timeout, a 5xx), the room may exist already. The same request sent
 *   again within ten minutes then carries the SAME key, and the server answers with that one room.
 * - Identical creates that are running at the same moment (a double click) share one key.
 */

export interface RoomRequestKeyStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

interface KeyRecord {
  key: string;
  at: number;
  scheduledDate?: number;
}

export interface RoomRequestKey {
  key: string;
  /** Call it once the server gave a definite answer: the next create is a new room. */
  settle: () => Promise<void>;
}

/** How long an unanswered create keeps its key. The server forgets a key by itself when its room has ended. */
export const UNANSWERED_CREATE_MS = 10 * 60 * 1000;

const STORAGE_PREFIX = 'mediasfu_create_key_';
const inMemory = new Map<string, Promise<KeyRecord>>();

/** False when the room may have been made although no usable answer came back. */
export const isDefiniteRoomAnswer = (status: number): boolean =>
  status < 500 && ![408, 409, 425, 429].includes(status);

const newKey = (): string => {
  const source = typeof crypto === 'undefined' ? undefined : crypto;
  if (typeof source?.randomUUID === 'function') {
    return source.randomUUID();
  }
  // React Native and pages without https have no randomUUID. The key only has to be different, not secret.
  const part = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0');
  return `sdk-${Date.now().toString(36)}-${part()}-${part()}`;
};

/** A short name for "the same request", so neither the account name nor a passcode is written to the storage. */
const fingerprint = (text: string): string => {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${(b >>> 0).toString(36)}${(a >>> 0).toString(36)}`;
};

/** `scheduledDate: Date.now() + 3600000` moves with the clock between two presses and is still the same request. */
const isSameSchedule = (record: KeyRecord, scheduledDate: number | undefined, now: number): boolean => {
  if (record.scheduledDate === scheduledDate) return true;
  if (record.scheduledDate === undefined || scheduledDate === undefined) return false;
  return Math.abs(scheduledDate - record.scheduledDate - (now - record.at)) <= 2000;
};

export const takeRoomRequestKey = async ({
  url,
  apiUserName,
  body,
  storage,
}: {
  url: string;
  apiUserName: string;
  body: Record<string, unknown>;
  storage?: RoomRequestKeyStorage;
}): Promise<RoomRequestKey> => {
  const { scheduledDate: rawDate, ...rest } = body;
  const scheduledDate = rawDate === undefined || rawDate === null ? undefined : Number(rawDate);
  const name = fingerprint(JSON.stringify([url, apiUserName.toLowerCase(), rest]));
  const storageKey = STORAGE_PREFIX + name;

  const usable = (record: KeyRecord | null | undefined): record is KeyRecord => {
    const now = Date.now();
    return Boolean(record && typeof record.key === 'string' && record.key)
      && now - (record as KeyRecord).at < UNANSWERED_CREATE_MS
      && isSameSchedule(record as KeyRecord, scheduledDate, now);
  };

  const start = async (): Promise<KeyRecord> => {
    try {
      const saved = storage ? await storage.getItem(storageKey) : null;
      const record = saved ? (JSON.parse(saved) as KeyRecord) : null;
      if (usable(record)) return record;
    } catch {
      // An unreadable storage only costs the protection after a restart.
    }
    const record: KeyRecord = { key: newKey(), at: Date.now(), ...(scheduledDate === undefined ? {} : { scheduledDate }) };
    try {
      await storage?.setItem(storageKey, JSON.stringify(record));
    } catch {
      // Same here: the key stays in memory.
    }
    return record;
  };

  // Set before anything is awaited, so two creates started together share one key.
  const running = inMemory.get(name);
  const pending = running
    ? running.then((record) => (usable(record) ? record : start()))
    : start();
  inMemory.set(name, pending);
  const record = await pending;

  return {
    key: record.key,
    settle: async () => {
      if (inMemory.get(name) === pending) {
        inMemory.delete(name);
      } else if ((await inMemory.get(name))?.key === record.key) {
        inMemory.delete(name);
      }
      try {
        const saved = storage ? await storage.getItem(storageKey) : null;
        if (saved && (JSON.parse(saved) as KeyRecord).key === record.key) await storage?.removeItem(storageKey);
      } catch {
        // It runs out by itself.
      }
    },
  };
};
