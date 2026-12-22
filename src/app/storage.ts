/** Guardado de la partida: IndexedDB, y localStorage como respaldo si el navegador no lo permite. */
/**
 * `rules` son pares [temporada desde la que rige, versión de reglas]. Las partidas antiguas traen una sola
 * `engine`, o ninguna (versión 1): se leen como una sola versión desde la temporada 1.
 */
export interface Save { seed: string; seasons: number; done: number; rules?: Array<[number, number]>; engine?: number }

const DB = "universal";
const STORE = "kv";
const KEY = "save";
const LS_KEY = "universal-save-v1";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("sin IndexedDB")); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("bloqueado"));
  });
}

function valid(s: unknown): s is Save {
  const v = s as Save | null;
  return !!v && typeof v.seed === "string" && v.seasons >= 1 && typeof v.done === "number";
}

export async function loadSave(): Promise<Save | null> {
  try {
    const db = await open();
    const found = await new Promise<unknown>((resolve, reject) => {
      const r = db.transaction(STORE, "readonly").objectStore(STORE).get(KEY);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    db.close();
    if (valid(found)) return found;
  } catch { /* se prueba el respaldo */ }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) { const s: unknown = JSON.parse(raw); if (valid(s)) return s; }
  } catch { /* partida corrupta o sin almacenamiento */ }
  return null;
}

export async function writeSave(save: Save): Promise<void> {
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(save, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  } catch {
    try { localStorage.setItem(LS_KEY, JSON.stringify(save)); } catch { /* sin almacenamiento */ }
  }
}
