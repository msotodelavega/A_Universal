declare const __CHANGELOG__: Array<{ n: number; date: string; title: string; items: string[] }> | undefined;

export interface Change { n: number; date: string; title: string; items: string[] }

/** Registro de versiones incrustado al compilar desde CHANGELOG.md (la más nueva va primero). */
export const CHANGES: Change[] = typeof __CHANGELOG__ === "undefined" ? [] : __CHANGELOG__;
export const APP_VERSION: number = CHANGES[0]?.n ?? 0;
