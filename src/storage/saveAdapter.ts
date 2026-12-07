export const SAVE_STORAGE_KEY = 'pcb-workshop-idle.save';

/** Storage seam so a desktop or cloud backend can replace localStorage later. */
export interface SaveAdapter {
  load(): string | null;
  save(payload: string): void;
  clear(): void;
}

export class LocalStorageAdapter implements SaveAdapter {
  constructor(private readonly key: string = SAVE_STORAGE_KEY) {}

  load(): string | null {
    try {
      return globalThis.localStorage.getItem(this.key);
    } catch {
      return null;
    }
  }

  save(payload: string): void {
    try {
      globalThis.localStorage.setItem(this.key, payload);
    } catch {
      // Storage can be unavailable (privacy mode) or full; a lost autosave must not crash play.
    }
  }

  clear(): void {
    try {
      globalThis.localStorage.removeItem(this.key);
    } catch {
      // Ignore unavailable or blocked storage.
    }
  }
}
