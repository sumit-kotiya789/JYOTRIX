import { db } from "../db";
import type { Storage, StoredObject } from "./index";

/** Default driver: bytes in the stored_files table (included in database backups). */
export class PostgresStorage implements Storage {
  async put(key: string, data: Uint8Array, contentType: string) {
    const bytes = new Uint8Array(data);
    await db.storedFile.upsert({
      where: { key },
      create: { key, contentType, size: bytes.byteLength, bytes },
      update: { contentType, size: bytes.byteLength, bytes },
    });
  }

  async get(key: string): Promise<StoredObject | null> {
    const row = await db.storedFile.findUnique({ where: { key } });
    return row ? { data: new Uint8Array(row.bytes), contentType: row.contentType } : null;
  }

  async delete(key: string) {
    await db.storedFile.deleteMany({ where: { key } });
  }
}
