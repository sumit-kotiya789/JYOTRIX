import { AwsClient } from "aws4fetch";
import type { Storage, StoredObject } from "./index";

export type S3Config = {
  endpoint: string; // e.g. https://<account>.r2.cloudflarestorage.com, https://s3.eu-west-1.amazonaws.com, http://localhost:9000
  region: string; // "auto" for R2
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

/** S3-compatible driver (AWS S3, Cloudflare R2, MinIO) using path-style URLs and SigV4. */
export class S3Storage implements Storage {
  private client: AwsClient;
  private base: string;
  private fetcher: typeof fetch;

  constructor(
    cfg: S3Config,
    fetcher: typeof fetch = fetch, // injectable for tests
  ) {
    this.client = new AwsClient({
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
      region: cfg.region,
      service: "s3",
    });
    this.base = `${cfg.endpoint.replace(/\/+$/, "")}/${encodeURIComponent(cfg.bucket)}`;
    this.fetcher = fetcher;
  }

  static fromEnv() {
    const need = (name: string) => {
      const v = process.env[name];
      if (!v) throw new Error(`STORAGE_DRIVER=s3 needs ${name}`);
      return v;
    };
    return new S3Storage({
      endpoint: need("S3_ENDPOINT"),
      region: process.env.S3_REGION || "auto",
      bucket: need("S3_BUCKET"),
      accessKeyId: need("S3_ACCESS_KEY_ID"),
      secretAccessKey: need("S3_SECRET_ACCESS_KEY"),
    });
  }

  private url(key: string) {
    return `${this.base}/${key.split("/").map(encodeURIComponent).join("/")}`;
  }

  private async send(key: string, init: RequestInit) {
    const req = await this.client.sign(this.url(key), init);
    return this.fetcher(req);
  }

  async put(key: string, data: Uint8Array, contentType: string) {
    const res = await this.send(key, {
      method: "PUT",
      body: new Uint8Array(data),
      headers: { "content-type": contentType },
    });
    if (!res.ok) throw new Error(`s3 put ${key}: ${res.status}`);
  }

  async get(key: string): Promise<StoredObject | null> {
    const res = await this.send(key, { method: "GET" });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`s3 get ${key}: ${res.status}`);
    return {
      data: new Uint8Array(await res.arrayBuffer()),
      contentType: res.headers.get("content-type") ?? "application/octet-stream",
    };
  }

  async delete(key: string) {
    const res = await this.send(key, { method: "DELETE" });
    if (!res.ok && res.status !== 404) throw new Error(`s3 delete ${key}: ${res.status}`);
  }
}
