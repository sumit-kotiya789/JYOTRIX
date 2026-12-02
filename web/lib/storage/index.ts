// File storage behind one interface (spec A32). STORAGE_DRIVER picks the driver:
// "postgres" (default, bytes in stored_files) or "s3" (AWS S3, Cloudflare R2, MinIO).
export type StoredObject = { data: Uint8Array; contentType: string };

export interface Storage {
  put(key: string, data: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
}

let instance: Storage | null = null;

export async function getStorage(): Promise<Storage> {
  if (instance) return instance;
  const driver = process.env.STORAGE_DRIVER ?? "postgres";
  if (driver === "postgres") instance = new (await import("./postgres")).PostgresStorage();
  else if (driver === "s3") instance = (await import("./s3")).S3Storage.fromEnv();
  else throw new Error(`unknown STORAGE_DRIVER: ${driver}`);
  return instance;
}

/** Keys are path-like ("logos/abc123"); reject anything that could escape a prefix. */
export const isSafeKey = (key: string) => /^[a-z0-9-]+(\/[A-Za-z0-9_-]+)+$/.test(key);
