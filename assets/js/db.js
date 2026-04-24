const DB_NAME = "macos_photos_indexeddb";
const DB_VERSION = 1;
const STORE_NAME = "media";

let dbPromise;

function openDatabase() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("date", "date", { unique: false });
        store.createIndex("type", "type", { unique: false });
        store.createIndex("name", "name", { unique: false });
        store.createIndex("deleted", "deleted", { unique: false });
        store.createIndex("favorite", "favorite", { unique: false });
        store.createIndex("album", "album", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      reject(new Error("Database upgrade is blocked by another open tab. Close other tabs and reload."));
    };
  });

  return dbPromise;
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction was aborted."));
  });
}

function createId() {
  if (crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `media-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function isQuotaError(error) {
  return Boolean(
    error &&
      (error.name === "QuotaExceededError" ||
        error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
        error.code === 22 ||
        error.code === 1014)
  );
}

export async function addMedia(file, options = {}) {
  if (!(file instanceof Blob)) {
    throw new TypeError("addMedia expects a File or Blob instance.");
  }

  const now = Date.now();
  const record = {
    id: createId(),
    file,
    name: file.name || `media-${now}`,
    type: file.type || "application/octet-stream",
    size: file.size || 0,
    lastModified: file.lastModified || now,
    date: now,
    deleted: false,
    favorite: false,
    album: options.album || "Library",
  };

  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readwrite");
  tx.objectStore(STORE_NAME).add(record);
  await transactionDone(tx);
  return record;
}

export async function getAllMedia() {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readonly");
  const records = await requestToPromise(tx.objectStore(STORE_NAME).getAll());
  await transactionDone(tx).catch(() => undefined);
  return records.sort((a, b) => b.date - a.date);
}

export async function getMedia(id) {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readonly");
  const record = await requestToPromise(tx.objectStore(STORE_NAME).get(id));
  await transactionDone(tx).catch(() => undefined);
  return record;
}

export async function updateMedia(id, patch) {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  const existing = await requestToPromise(store.get(id));

  if (!existing) {
    throw new Error(`Media item not found: ${id}`);
  }

  const updated = { ...existing, ...patch };
  store.put(updated);
  await transactionDone(tx);
  return updated;
}

export async function bulkUpdateMedia(ids, patch) {
  const updated = [];
  for (const id of ids) {
    updated.push(await updateMedia(id, patch));
  }
  return updated;
}

export async function deleteMediaPermanently(id) {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readwrite");
  tx.objectStore(STORE_NAME).delete(id);
  await transactionDone(tx);
}

export async function bulkDeletePermanently(ids) {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);

  ids.forEach((id) => store.delete(id));
  await transactionDone(tx);
}

export async function getDatabaseEstimate() {
  if (!navigator.storage || !navigator.storage.estimate) return null;
  return navigator.storage.estimate();
}

/* Created by Abdughafur by ❤*/