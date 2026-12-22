import { useState } from "react";

/** Como `useState`, pero recuerda el valor durante la sesión: así una recarga (por ejemplo al actualizar la app) no te manda al inicio. */
export function useStored(key: string, initial: string): [string, (v: string) => void] {
  const k = `universal-ui-${key}`;
  const [value, set] = useState<string>(() => { try { return sessionStorage.getItem(k) ?? initial; } catch { return initial; } });
  return [value, (v) => { set(v); try { sessionStorage.setItem(k, v); } catch { /* sin almacenamiento */ } }];
}
