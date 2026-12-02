import { describe, expect, it, vi } from "vitest";
import { S3Storage } from "./s3";

const cfg = {
  endpoint: "http://localhost:9000/",
  region: "auto",
  bucket: "jyotrix",
  accessKeyId: "AKIDEXAMPLE",
  secretAccessKey: "secret",
};

function storage(response: Response) {
  const fetcher = vi.fn<(req: Request) => Promise<Response>>(async () => response);
  return { s3: new S3Storage(cfg, fetcher as unknown as typeof fetch), fetcher };
}

describe("S3Storage (path-style, SigV4)", () => {
  it("signs a PUT to bucket/key with the content type", async () => {
    const { s3, fetcher } = storage(new Response(null, { status: 200 }));
    await s3.put("logos/abc", new Uint8Array([1, 2, 3]), "image/png");
    const req = fetcher.mock.calls[0][0];
    expect(req.method).toBe("PUT");
    expect(req.url).toBe("http://localhost:9000/jyotrix/logos/abc");
    expect(req.headers.get("content-type")).toBe("image/png");
    expect(req.headers.get("authorization")).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/auto\/s3\//);
  });

  it("GET returns bytes and type; 404 is null", async () => {
    const ok = storage(new Response(new Uint8Array([9]), { headers: { "content-type": "image/svg+xml" } }));
    expect(await ok.s3.get("logos/abc")).toEqual({ data: new Uint8Array([9]), contentType: "image/svg+xml" });
    expect(await storage(new Response(null, { status: 404 })).s3.get("logos/x")).toBeNull();
  });

  it("errors are thrown, deleting a missing key is not", async () => {
    await expect(storage(new Response(null, { status: 403 })).s3.put("logos/a", new Uint8Array(), "x")).rejects.toThrow(
      "403",
    );
    await expect(storage(new Response(null, { status: 404 })).s3.delete("logos/a")).resolves.toBeUndefined();
  });

  it("fromEnv names the missing variable", () => {
    expect(() => S3Storage.fromEnv()).toThrow(/S3_ENDPOINT/);
  });
});
