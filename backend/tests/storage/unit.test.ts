import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it, beforeEach } from "node:test";
import sharp from "sharp";
import { buildCdnUrl, normalizeCdnBaseUrl, resolvePublicImageUrl } from "../../src/storage/cdn.ts";
import { createSemaphore } from "../../src/storage/concurrency.ts";
import { normalizePrefix, readStorageConfig } from "../../src/storage/config.ts";
import { StorageError } from "../../src/storage/errors.ts";
import { MAX_IMAGE_FRAMES, processUploadedImage } from "../../src/storage/image-processor.ts";
import { buildObjectKey, buildThumbnailKey, isManagedKey } from "../../src/storage/keys.ts";
import { MediaService } from "../../src/storage/media-service.ts";
import { S3Storage } from "../../src/storage/s3-storage.ts";
import { detectImageType, sanitizeFilename, validateUploadDescriptor } from "../../src/storage/validation.ts";
import { fakeS3, HTML, JPEG, MemoryRepo, PNG, silentLogger, testConfig } from "./helpers.ts";

const code = (c: string) => (e: unknown) => e instanceof StorageError && e.code === c;

describe("config", () => {
  const base = { AWS_REGION: "ap-south-1", AWS_S3_BUCKET: "klientyora-production-assets-936270099642-ap-south-1-an", AWS_S3_PREFIX: "klientyora/", AWS_S3_USE_SSL: "true" };
  it("reads the documented variables", () => {
    const c = readStorageConfig(base);
    assert.equal(c.bucket, base.AWS_S3_BUCKET);
    assert.equal(c.prefix, "klientyora/");
    assert.equal(c.useSsl, true);
    assert.equal(c.maxUploadBytes, 10 * 1024 * 1024);
  });
  it("is NOT_CONFIGURED when bucket is missing", () => {
    assert.throws(() => readStorageConfig({ AWS_REGION: "ap-south-1" }), code("NOT_CONFIGURED"));
  });
  it("refuses plain HTTP against real AWS", () => {
    assert.throws(() => readStorageConfig({ ...base, AWS_S3_USE_SSL: "false" }), code("NOT_CONFIGURED"));
  });
  it("normalizes prefixes and rejects traversal", () => {
    assert.equal(normalizePrefix("/klientyora"), "klientyora/");
    assert.equal(normalizePrefix(""), "");
    assert.throws(() => normalizePrefix("a/../b"), code("NOT_CONFIGURED"));
  });
  it("supports environment configuration without static AWS access keys", () => {
    const c = readStorageConfig({
      ...base,
      AWS_ACCESS_KEY_ID: undefined,
      AWS_SECRET_ACCESS_KEY: undefined,
    });
    assert.equal(c.region, "ap-south-1");
    assert.equal(c.bucket, base.AWS_S3_BUCKET);
    assert.equal("accessKeyId" in c, false);
    assert.equal("secretAccessKey" in c, false);
  });
  it("keeps backend/.env.example free of static AWS credentials and misspelled key names", () => {
    const envExample = fs.readFileSync(path.resolve(import.meta.dirname, "..", "..", ".env.example"), "utf8");
    assert.doesNotMatch(envExample, /ACESS_KEY_ID/);
    assert.doesNotMatch(envExample, /^\s*(?:AWS_)?ACCESS_KEY_ID\s*=\s*\S+/m);
    assert.doesNotMatch(envExample, /^\s*(?:AWS_)?SECRET_ACCESS_KEY\s*=\s*\S+/m);
    assert.doesNotMatch(envExample, /\bAKIA[0-9A-Z]{16}\b/);
    assert.match(envExample, /^#\s*AWS_ACCESS_KEY_ID=\s*$/m);
    assert.match(envExample, /^#\s*AWS_SECRET_ACCESS_KEY=\s*$/m);
  });
});

describe("validation", () => {
  it("accepts allowed images", () => {
    const v = validateUploadDescriptor({ filename: "Photo.JPG", contentType: "Image/JPEG", size: 100 }, 1000);
    assert.equal(v.contentType, "image/jpeg");
  });
  it("rejects SVG, HTML and unknown types", () => {
    for (const t of ["image/svg+xml", "text/html", "application/octet-stream", ""]) {
      assert.throws(() => validateUploadDescriptor({ contentType: t, size: 10 }, 1000), code("UNSUPPORTED_TYPE"));
    }
  });
  it("enforces size", () => {
    assert.throws(() => validateUploadDescriptor({ contentType: "image/png", size: 1001 }, 1000), code("TOO_LARGE"));
    assert.throws(() => validateUploadDescriptor({ contentType: "image/png", size: 0 }, 1000), code("INVALID_FILE"));
    assert.throws(() => validateUploadDescriptor({ contentType: "image/png", size: 1.5 }, 1000), code("INVALID_FILE"));
  });
  it("rejects an extension that contradicts the MIME type", () => {
    assert.throws(() => validateUploadDescriptor({ filename: "x.php", contentType: "image/png", size: 10 }, 1000), code("TYPE_MISMATCH"));
  });
  it("detects real image bytes", () => {
    assert.equal(detectImageType(PNG), "image/png");
    assert.equal(detectImageType(JPEG), "image/jpeg");
    assert.equal(detectImageType(new TextEncoder().encode("GIF89a......")), "image/gif");
    assert.equal(detectImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
    assert.equal(detectImageType(new TextEncoder().encode("\0\0\0\x1cftypavif")), "image/avif");
    assert.equal(detectImageType(HTML), null);
  });
  it("sanitizes filenames for display only", () => {
    assert.equal(sanitizeFilename("../../etc/passwd"), "passwd");
    assert.equal(sanitizeFilename("C:\\x\\a<b>.png"), "a_b_.png");
    assert.equal(sanitizeFilename(".."), null);
  });
});

describe("object keys", () => {
  it("are generated, prefixed and never contain the client filename", () => {
    const key = buildObjectKey("klientyora/", "image/png", new Date(Date.UTC(2026, 11, 18)));
    assert.match(key, /^klientyora\/media\/2026\/12\/[0-9a-f-]{36}\.png$/);
    assert.ok(isManagedKey("klientyora/", key));
    assert.notEqual(buildObjectKey("klientyora/", "image/png"), buildObjectKey("klientyora/", "image/png"));
  });
  it("rejects keys outside the managed space", () => {
    assert.equal(isManagedKey("klientyora/", "klientyora/../secret.png"), false);
    assert.equal(isManagedKey("klientyora/", "other/media/2026/12/00000000-0000-4000-8000-000000000001.png"), false);
    assert.equal(isManagedKey("klientyora/", "klientyora/media/2026/12/evil.png"), false);
  });
});

describe("S3Storage", () => {
  let s3: ReturnType<typeof fakeS3>;
  let storage: S3Storage;
  beforeEach(() => {
    s3 = fakeS3();
    storage = new S3Storage(testConfig, s3.client, silentLogger);
  });

  it("putImage stores bytes encrypted, with no ACL", async () => {
    const info = await storage.putImage(PNG, { contentType: "image/png", size: PNG.byteLength, filename: "a.png" });
    const put = s3.calls.find((c) => c.command === "PutObjectCommand")!;
    assert.equal(put.input.ServerSideEncryption, "AES256");
    assert.equal(put.input.ACL, undefined);
    assert.equal(put.input.Bucket, testConfig.bucket);
    assert.ok(s3.objects.has(info.key));
  });
  it("putImage refuses bytes that are not the declared type, before calling S3", async () => {
    await assert.rejects(storage.putImage(HTML, { contentType: "image/png", size: HTML.byteLength, filename: null }), code("TYPE_MISMATCH"));
    assert.equal(s3.calls.length, 0);
  });
  it("putImage cleans up and reports UPSTREAM when S3 fails", async () => {
    s3.failures.set("PutObjectCommand", Object.assign(new Error("boom"), { name: "InternalError", $metadata: { httpStatusCode: 500 } }));
    await assert.rejects(storage.putImage(PNG, { contentType: "image/png", size: PNG.byteLength, filename: null }), code("UPSTREAM"));
    assert.ok(s3.calls.some((c) => c.command === "DeleteObjectCommand"));
  });
  it("putImage NEVER deletes pre-existing objects on 412 PreconditionFailed or 409 conflict", async () => {
    const key = buildObjectKey("klientyora/", "image/png");
    s3.objects.set(key, { body: PNG, contentType: "image/png" });
    s3.failures.set("PutObjectCommand", Object.assign(new Error("exists"), { name: "PreconditionFailed", $metadata: { httpStatusCode: 412 } }));
    await assert.rejects(storage.putImage(PNG, { contentType: "image/png", size: PNG.byteLength, filename: null }, key), code("UPSTREAM"));
    assert.equal(s3.calls.some((c) => c.command === "DeleteObjectCommand"), false);
    assert.equal(s3.objects.has(key), true);

    s3.calls.length = 0;
    s3.failures.set("PutObjectCommand", Object.assign(new Error("conflict"), { name: "ConditionalRequestConflict", $metadata: { httpStatusCode: 409 } }));
    await assert.rejects(storage.putImage(PNG, { contentType: "image/png", size: PNG.byteLength, filename: null }, key), code("UPSTREAM"));
    assert.equal(s3.calls.some((c) => c.command === "DeleteObjectCommand"), false);
    assert.equal(s3.objects.has(key), true);
  });
  it("putImage NEVER calls DeleteObjectCommand on 403 AccessDenied or 400 rejection", async () => {
    const key = buildObjectKey("klientyora/", "image/png");
    s3.objects.set(key, { body: PNG, contentType: "image/png" });
    s3.failures.set("PutObjectCommand", Object.assign(new Error("denied"), { name: "AccessDenied", $metadata: { httpStatusCode: 403 } }));
    await assert.rejects(storage.putImage(PNG, { contentType: "image/png", size: PNG.byteLength, filename: null }, key), code("UPSTREAM"));
    assert.equal(s3.calls.some((c) => c.command === "DeleteObjectCommand"), false);
    assert.equal(s3.objects.has(key), true);

    s3.calls.length = 0;
    s3.failures.set("PutObjectCommand", Object.assign(new Error("bad request"), { name: "InvalidArgument", $metadata: { httpStatusCode: 400 } }));
    await assert.rejects(storage.putImage(PNG, { contentType: "image/png", size: PNG.byteLength, filename: null }, key), code("UPSTREAM"));
    assert.equal(s3.calls.some((c) => c.command === "DeleteObjectCommand"), false);
    assert.equal(s3.objects.has(key), true);
  });
  it("presigned upload enforces size, type and encryption, and sets no ACL", async () => {
    const p = await storage.createPresignedUpload({ contentType: "image/png", size: 500, filename: null });
    assert.match(p.url, /klientyora-unit-test-bucket/);
    assert.equal(p.fields["Content-Type"], "image/png");
    assert.equal(p.fields.key, p.key);
    assert.equal(p.fields.acl, undefined);
    const policy = JSON.parse(Buffer.from(p.fields.Policy!, "base64").toString("utf8")) as { conditions: unknown[] };
    assert.deepEqual(policy.conditions.find((c) => Array.isArray(c) && c[0] === "content-length-range"), ["content-length-range", 1, 500]);
    assert.equal(p.fields["Cache-Control"], "private, no-store");
  });
  it("presigned download is a short-lived signed GET", async () => {
    const key = buildObjectKey("klientyora/", "image/png");
    const { url } = await storage.createPresignedDownload(key, { expiresInSeconds: 60 });
    const u = new URL(url);
    assert.equal(u.searchParams.get("X-Amz-Expires"), "60");
    assert.ok(u.searchParams.get("X-Amz-Signature"));
    assert.ok(u.pathname.endsWith(key.split("/").pop()!));
  });
  it("refuses unmanaged keys for every operation", async () => {
    await assert.rejects(storage.delete("klientyora/../../other-app/file.png"), code("INVALID_KEY"));
    await assert.rejects(storage.createPresignedDownload("secrets/db.sql"), code("INVALID_KEY"));
    await assert.rejects(storage.head("klientyora/x.png"), code("INVALID_KEY"));
  });
  it("verifyUpload deletes a file whose bytes are not an image", async () => {
    const key = buildObjectKey("klientyora/", "image/png");
    s3.objects.set(key, { body: HTML, contentType: "image/png" });
    await assert.rejects(storage.verifyUpload(key, { contentType: "image/png", size: HTML.byteLength, filename: null }), code("TYPE_MISMATCH"));
    assert.equal(s3.objects.has(key), false);
  });
  it("verifyUpload keeps the object when S3 is just unavailable", async () => {
    const key = buildObjectKey("klientyora/", "image/png");
    s3.objects.set(key, { body: PNG, contentType: "image/png" });
    s3.failures.set("GetObjectCommand", Object.assign(new Error("slow down"), { name: "SlowDown", $metadata: { httpStatusCode: 503 } }));
    await assert.rejects(storage.verifyUpload(key, { contentType: "image/png", size: PNG.byteLength, filename: null }), code("UPSTREAM"));
    assert.equal(s3.objects.has(key), true);
  });
});

describe("MediaService", () => {
  let s3: ReturnType<typeof fakeS3>;
  let repo: MemoryRepo;
  let media: MediaService;
  beforeEach(() => {
    s3 = fakeS3();
    repo = new MemoryRepo();
    media = new MediaService(new S3Storage(testConfig, s3.client, silentLogger), repo, silentLogger);
  });

  it("presigned flow: pending -> ready converts to AVIF + thumbnail, sets immutable Cache-Control, and removes staging object", async () => {
    const { asset } = await media.requestUpload({ filename: "hero.png", contentType: "image/png", size: PNG.byteLength });
    assert.equal(asset.status, "pending");
    assert.equal("objectKey" in asset, false, "object key must not be exposed to clients");
    const row = repo.rows.get(asset.id)!;
    const stagingKey = row.objectKey;
    s3.objects.set(stagingKey, { body: PNG, contentType: "image/png" }); // the browser's POST
    const done = await media.completeUpload(asset.id);
    assert.equal(done.status, "ready");
    assert.equal(done.contentType, "image/avif");
    assert.ok(done.width && done.height);
    assert.equal(s3.objects.has(stagingKey), false, "raw staging object must be removed");
    const updatedRow = repo.rows.get(asset.id)!;
    assert.notEqual(updatedRow.objectKey, stagingKey);
    assert.ok(updatedRow.thumbnailKey);
    assert.equal(s3.objects.has(updatedRow.objectKey), true);
    assert.equal(s3.objects.has(updatedRow.thumbnailKey!), true);
    const avifPuts = s3.calls.filter((c) => c.command === "PutObjectCommand");
    assert.equal(avifPuts.length, 2);
    for (const put of avifPuts) {
      assert.equal(put.input.CacheControl, "public, max-age=31536000, immutable");
      assert.equal(put.input.ServerSideEncryption, "AES256");
    }
  });
  it("legacy presigned flow rejects corrupted payload even when magic bytes match", async () => {
    const fakePng = new Uint8Array([...PNG.subarray(0, 12), 0xde, 0xad, 0xbe, 0xef, 0x00, 0x01]);
    const { asset } = await media.requestUpload({ filename: "corrupt.png", contentType: "image/png", size: fakePng.byteLength });
    const stagingKey = repo.rows.get(asset.id)!.objectKey;
    s3.objects.set(stagingKey, { body: fakePng, contentType: "image/png" });
    await assert.rejects(media.completeUpload(asset.id), code("INVALID_FILE"));
    assert.equal(repo.rows.get(asset.id)!.status, "failed");
    assert.equal(s3.objects.has(stagingKey), false);
  });
  it("complete before upload stays pending (retryable)", async () => {
    const { asset } = await media.requestUpload({ contentType: "image/png", size: 10 });
    await assert.rejects(media.completeUpload(asset.id), code("NOT_FOUND"));
    assert.equal(repo.rows.get(asset.id)!.status, "pending");
  });
  it("a size mismatch fails the upload and deletes the object", async () => {
    const { asset } = await media.requestUpload({ contentType: "image/png", size: 10 });
    const key = repo.rows.get(asset.id)!.objectKey;
    s3.objects.set(key, { body: PNG, contentType: "image/png" });
    await assert.rejects(media.completeUpload(asset.id), code("INVALID_FILE"));
    assert.equal(repo.rows.get(asset.id)!.status, "failed");
    assert.equal(s3.objects.has(key), false);
  });
  it("direct upload removes the S3 object if the DB insert fails", async () => {
    repo.failInsert = true;
    await assert.rejects(media.uploadImage(PNG, { filename: "a.png", contentType: "image/png", size: PNG.byteLength }));
    assert.equal(s3.objects.size, 0);
  });
  it("download URL only for ready media; delete removes object and marks row", async () => {
    const asset = await media.uploadImage(JPEG, { filename: "a.jpg", contentType: "image/jpeg", size: JPEG.byteLength });
    const { url } = await media.getDownloadUrl(asset.id);
    assert.match(url, /X-Amz-Signature=/);
    await media.delete(asset.id);
    assert.equal(s3.objects.size, 0);
    assert.equal(repo.rows.get(asset.id)!.status, "deleted");
    await assert.rejects(media.getDownloadUrl(asset.id), code("NOT_FOUND"));
    await assert.rejects(media.delete(asset.id), code("NOT_FOUND"));
  });
  it("a failed S3 delete leaves the row intact for retry", async () => {
    const asset = await media.uploadImage(PNG, { contentType: "image/png", size: PNG.byteLength });
    s3.failures.set("DeleteObjectCommand", Object.assign(new Error("denied"), { name: "AccessDenied", $metadata: { httpStatusCode: 403 } }));
    await assert.rejects(media.delete(asset.id), code("UPSTREAM"));
    assert.equal(repo.rows.get(asset.id)!.status, "ready");
  });
  it("cleanupStalePending removes abandoned uploads", async () => {
    const { asset } = await media.requestUpload({ contentType: "image/png", size: PNG.byteLength });
    repo.rows.get(asset.id)!.createdAt = new Date(Date.now() - 2 * 86400000);
    assert.equal(await media.cleanupStalePending(), 1);
    assert.equal(repo.rows.get(asset.id)!.status, "failed");
  });
});

describe("CDN URL resolution", () => {
  it("builds CDN URLs from managed S3 keys only when MEDIA_CDN_URL is configured", () => {
    const key = buildObjectKey("klientyora/", "image/avif");
    assert.equal(buildCdnUrl(key, { cdnBaseUrl: null, cdnStripPrefix: false, prefix: "klientyora/" }), null);
    assert.equal(
      buildCdnUrl(key, { cdnBaseUrl: "https://cdn.example.test", cdnStripPrefix: false, prefix: "klientyora/" }),
      `https://cdn.example.test/${key}`
    );
    assert.equal(
      buildCdnUrl(key, { cdnBaseUrl: "https://cdn.example.test", cdnStripPrefix: true, prefix: "klientyora/" }),
      `https://cdn.example.test/${key.slice("klientyora/".length)}`
    );
  });

  it("rejects Base64 data URIs and raw S3 URLs", () => {
    const cfg = { cdnBaseUrl: "https://cdn.example.test", cdnStripPrefix: false, prefix: "klientyora/" };
    assert.equal(resolvePublicImageUrl("data:image/png;base64,AAAA", cfg), null);
    assert.equal(
      resolvePublicImageUrl("https://klientyora-bucket.s3.ap-south-1.amazonaws.com/klientyora/media/a.avif", cfg),
      null
    );
    assert.equal(normalizeCdnBaseUrl("http://insecure.example.com"), null);
    assert.equal(normalizeCdnBaseUrl("https://cdn.example.test/"), "https://cdn.example.test");
  });
});

describe("Sharp AVIF processing pipeline", () => {
  it("converts JPEG photos to visually lossless AVIF + thumbnail and reduces size", async () => {
    // Generate a realistic textured 640x400 RGB image encoded as high-quality JPEG
    const raw = Buffer.alloc(640 * 400 * 3);
    for (let y = 0; y < 400; y++) {
      for (let x = 0; x < 640; x++) {
        const i = (y * 640 + x) * 3;
        raw[i] = (x * 3 + y) % 255;
        raw[i + 1] = (y * 5 + x) % 255;
        raw[i + 2] = ((x ^ y) * 2) % 255;
      }
    }
    const photoJpeg = await sharp(raw, { raw: { width: 640, height: 400, channels: 3 } })
      .jpeg({ quality: 95 })
      .toBuffer();

    const result = await processUploadedImage(
      new Uint8Array(photoJpeg),
      { declaredContentType: "image/jpeg", folder: "articles" },
      testConfig
    );

    assert.equal(result.contentType, "image/avif");
    assert.equal(result.encodingMode, "visually_lossless");
    assert.equal(result.width, 640);
    assert.equal(result.height, 400);
    assert.equal(result.thumbnailWidth, 480);
    assert.equal(result.thumbnailHeight, 300);
    assert.equal(detectImageType(result.bytes), "image/avif");
    assert.equal(detectImageType(result.thumbnailBytes), "image/avif");
    assert.ok(result.byteSize < photoJpeg.byteLength, `expected AVIF (${result.byteSize}) < JPEG (${photoJpeg.byteLength})`);
  });

  it("uses lossless AVIF for brand assets and preserves alpha transparency", async () => {
    const logoPng = await sharp({
      create: { width: 320, height: 120, channels: 4, background: { r: 212, g: 158, b: 53, alpha: 0.6 } },
    })
      .png()
      .toBuffer();

    const result = await processUploadedImage(
      new Uint8Array(logoPng),
      { declaredContentType: "image/png", folder: "brand" },
      testConfig
    );

    assert.equal(result.encodingMode, "lossless");
    const avifMeta = await sharp(result.bytes).metadata();
    assert.equal(avifMeta.hasAlpha, true);
    assert.equal(avifMeta.width, 320);
    assert.equal(avifMeta.height, 120);
  });

  it("corrects EXIF orientation and strips orientation metadata", async () => {
    const baseJpg = await sharp({
      create: { width: 120, height: 80, channels: 3, background: { r: 30, g: 90, b: 140 } },
    })
      .jpeg()
      .toBuffer();
    const rotatedJpg = await sharp(baseJpg).withMetadata({ orientation: 6 }).toBuffer();

    const result = await processUploadedImage(
      new Uint8Array(rotatedJpg),
      { declaredContentType: "image/jpeg", folder: "uploads" },
      testConfig
    );

    assert.equal(result.width, 80);
    assert.equal(result.height, 120);
    const meta = await sharp(result.bytes).metadata();
    assert.equal(meta.orientation, undefined);
  });

  it("rejects corrupted/truncated images and oversized dimensions safely", async () => {
    const validJpg = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .jpeg()
      .toBuffer();
    const truncated = new Uint8Array(validJpg.subarray(0, Math.floor(validJpg.length / 2)));

    await assert.rejects(
      processUploadedImage(truncated, { declaredContentType: "image/jpeg" }, testConfig),
      code("INVALID_FILE")
    );

    const bigPng = await sharp({
      create: { width: 120, height: 40, channels: 3, background: { r: 0, g: 0, b: 0 } },
    })
      .png()
      .toBuffer();
    await assert.rejects(
      processUploadedImage(
        new Uint8Array(bigPng),
        { declaredContentType: "image/png" },
        { ...testConfig, maxDimension: 100 }
      ),
      code("TOO_LARGE")
    );
  });

  it("end-to-end MediaService upload stores AVIF + thumbnail in S3, metadata in repo, and CDN URL when configured", async () => {
    const s3 = fakeS3();
    const repo = new MemoryRepo();
    const cdnConfig = { ...testConfig, cdnBaseUrl: "https://cdn.example.test" };
    const media = new MediaService(new S3Storage(cdnConfig, s3.client, silentLogger), repo, silentLogger);

    const uploaded = await media.uploadImage(PNG, {
      filename: "sample-graphic.png",
      contentType: "image/png",
      size: PNG.byteLength,
      altText: "Sample graphic",
      caption: "Graphic caption",
      folder: "brand",
    });

    assert.equal(uploaded.contentType, "image/avif");
    assert.equal(uploaded.cdnConfigured, true);
    assert.match(uploaded.cdnUrl!, /^https:\/\/cdn\.example\.test\/klientyora\/media\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.avif$/);
    assert.match(uploaded.thumbnailCdnUrl!, /-thumb\.avif$/);
    assert.equal(s3.objects.size, 2);

    const row = repo.rows.get(uploaded.id)!;
    assert.ok(row.thumbnailKey);
    assert.equal(row.thumbnailKey, buildThumbnailKey(row.objectKey));
    assert.equal(row.altText, "Sample graphic");
    assert.equal(row.encodingMode, "lossless");

    const updated = await media.updateMetadata(uploaded.id, { altText: "Updated alt", caption: "Updated cap" });
    assert.equal(updated.altText, "Updated alt");
    assert.equal(updated.caption, "Updated cap");

    const listed = await media.list({ search: "Updated alt" });
    assert.equal(listed.items.length, 1);

    await media.delete(uploaded.id);
    assert.equal(s3.objects.size, 0);
  });
});

describe("upload resource protection", () => {
  it("semaphore bounds concurrent jobs and rejects overflow beyond queue limit", async () => {
    const sem = createSemaphore(2, 1, "busy");
    let running = 0;
    let maxRunning = 0;
    const makeJob = (ms: number) =>
      sem.run(async () => {
        running += 1;
        maxRunning = Math.max(maxRunning, running);
        await new Promise((r) => setTimeout(r, ms));
        running -= 1;
      });

    const p1 = makeJob(30);
    const p2 = makeJob(30);
    const p3 = makeJob(30); // queued (queue size = 1)
    await assert.rejects(makeJob(30), code("UPSTREAM")); // overflow rejected immediately
    await Promise.all([p1, p2, p3]);
    assert.equal(maxRunning, 2);
  });

  it("rejects oversized objects during bounded S3 readObject", async () => {
    const s3 = fakeS3();
    const storage = new S3Storage({ ...testConfig, maxUploadBytes: 1024 }, s3.client, silentLogger);
    const key = buildObjectKey("klientyora/", "image/png");
    s3.objects.set(key, { body: new Uint8Array(2048).fill(1), contentType: "image/png" });
    await assert.rejects(storage.readObject(key), code("TOO_LARGE"));
  });

  it("safely converts animated multi-frame GIF to single-frame AVIF and rejects frame floods", async () => {
    const makeFrame = (r: number) =>
      sharp({ create: { width: 8, height: 8, channels: 3, background: { r, g: 100, b: 150 } } })
        .png()
        .toBuffer();

    const okFrames = await Promise.all([makeFrame(10), makeFrame(120), makeFrame(220)]);
    const okGif = await sharp(okFrames, { join: { animated: true } }).gif().toBuffer();
    const okMeta = await sharp(okGif).metadata();
    assert.equal(okMeta.pages, 3);
    const processed = await processUploadedImage(
      new Uint8Array(okGif),
      { declaredContentType: "image/gif", folder: "uploads" },
      testConfig
    );
    assert.equal(processed.contentType, "image/avif");
    assert.equal(processed.width, 8);
    assert.equal(processed.height, 8);

    const frameA = await sharp({
      create: { width: 2, height: 2, channels: 3, background: { r: 200, g: 50, b: 50 } },
    })
      .png()
      .toBuffer();
    const frameB = await sharp({
      create: { width: 2, height: 2, channels: 3, background: { r: 40, g: 180, b: 90 } },
    })
      .png()
      .toBuffer();
    const tooManyFrames = Array.from({ length: MAX_IMAGE_FRAMES + 2 }, (_, i) => (i % 2 === 0 ? frameA : frameB));
    const bombGif = await sharp(tooManyFrames, { join: { animated: true } }).gif().toBuffer();
    const bombMeta = await sharp(bombGif).metadata();
    assert.equal(bombMeta.pages, MAX_IMAGE_FRAMES + 2);
    await assert.rejects(
      processUploadedImage(new Uint8Array(bombGif), { declaredContentType: "image/gif" }, testConfig),
      code("TOO_LARGE")
    );
  });
});
