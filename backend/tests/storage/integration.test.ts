import assert from "node:assert/strict";
import { describe, it, after } from "node:test";
import { readStorageConfig } from "../../src/storage/config.ts";
import { MediaService } from "../../src/storage/media-service.ts";
import { S3Storage } from "../../src/storage/s3-storage.ts";
import { MemoryRepo, PNG, silentLogger } from "./helpers.ts";

/*
 * Real-S3 integration test. Skipped unless S3_INTEGRATION_TEST=1.
 * Uses AWS_S3_TEST_BUCKET (a separate test bucket) and writes only under
 * "<prefix>integration-tests/", deleting everything it creates.
 * Running it against the production bucket needs S3_INTEGRATION_ALLOW_PROD_BUCKET=yes.
 * Credentials: your AWS CLI profile locally (AWS_PROFILE / aws sso login).
 */
const enabled = process.env.S3_INTEGRATION_TEST === "1";
const testBucket = process.env.AWS_S3_TEST_BUCKET;

describe("S3 integration", { skip: !enabled && "set S3_INTEGRATION_TEST=1 and AWS_S3_TEST_BUCKET to run" }, () => {
  if (!testBucket) throw new Error("AWS_S3_TEST_BUCKET is required for the integration test.");
  if (testBucket === process.env.AWS_S3_BUCKET && process.env.S3_INTEGRATION_ALLOW_PROD_BUCKET !== "yes") {
    throw new Error("Refusing to use the production bucket. Set S3_INTEGRATION_ALLOW_PROD_BUCKET=yes to override.");
  }
  const base = readStorageConfig({ ...process.env, AWS_S3_BUCKET: testBucket });
  const config = { ...base, prefix: `${base.prefix}integration-tests/` };
  const storage = new S3Storage(config, undefined, silentLogger);
  const media = new MediaService(storage, new MemoryRepo(), silentLogger);
  const created: string[] = [];

  after(async () => {
    for (const key of created) await storage.deleteQuietly(key);
  });

  it("bucket is private (Block Public Access on, ACLs disabled)", async () => {
    const report = await storage.checkBucketSecurity();
    assert.deepEqual(report.problems, []);
  });

  it("uploads, reads via presigned URL, and deletes", async () => {
    const stored = await storage.putImage(PNG, { contentType: "image/png", size: PNG.byteLength, filename: null });
    created.push(stored.key);
    assert.equal((await storage.head(stored.key))?.size, PNG.byteLength);

    const anonymous = await fetch(`https://${config.bucket}.s3.${config.region}.amazonaws.com/${stored.key}`);
    assert.equal(anonymous.status, 403, "objects must not be publicly readable");

    const { url } = await storage.createPresignedDownload(stored.key, { expiresInSeconds: 60 });
    const res = await fetch(url);
    assert.equal(res.status, 200);
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), PNG);

    await storage.delete(stored.key);
    assert.equal(await storage.head(stored.key), null);
  });

  it("presigned POST upload round trip, and S3 rejects an oversized file", async () => {
    const { asset, upload } = await media.requestUpload({ filename: "t.png", contentType: "image/png", size: PNG.byteLength });
    created.push(upload.key);
    const post = async (bytes: Uint8Array<ArrayBuffer>) => {
      const form = new FormData();
      for (const [k, v] of Object.entries(upload.fields)) form.append(k, v);
      form.append("file", new Blob([bytes], { type: "image/png" }));
      return fetch(upload.url, { method: "POST", body: form });
    };
    const tooBig = await post(new Uint8Array(PNG.byteLength + 1).fill(1));
    assert.equal(tooBig.status, 400);
    const ok = await post(PNG);
    assert.ok(ok.status === 204 || ok.status === 201, `upload status ${ok.status}`);
    assert.equal((await media.completeUpload(asset.id)).status, "ready");
  });
});
