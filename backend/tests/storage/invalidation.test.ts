import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { CdnInvalidator, createCloudFrontClient, invalidationCallerReference } from "../../src/storage/cdn-invalidator.ts";
import { StorageError } from "../../src/storage/errors.ts";
import { buildObjectKey, buildThumbnailKey } from "../../src/storage/keys.ts";
import { MediaService } from "../../src/storage/media-service.ts";
import { AWS_TIMEOUT_CONFIG, createS3Client, S3Storage } from "../../src/storage/s3-storage.ts";
import { accessDenied, fakeCloudFront, fakeS3, MemoryRepo, PNG, silentLogger, testConfig } from "./helpers.ts";

const DIST = "E29N4LSMS5XIY0";
const cdnConfig = { ...testConfig, cdnBaseUrl: "https://cdn.example.test", cloudfrontDistributionId: DIST };
const invConfig = { distributionId: DIST, cdnBaseUrl: cdnConfig.cdnBaseUrl, cdnStripPrefix: false, prefix: "klientyora/" };
const code = (c: string) => (e: unknown) => e instanceof StorageError && e.code === c;

function setup() {
  const s3 = fakeS3();
  const cf = fakeCloudFront();
  const repo = new MemoryRepo();
  const invalidator = new CdnInvalidator(invConfig, cf.client, silentLogger);
  const media = new MediaService(new S3Storage(cdnConfig, s3.client, silentLogger), repo, silentLogger, invalidator);
  return { s3, cf, repo, invalidator, media };
}

async function uploadOne(media: MediaService) {
  return media.uploadImage(PNG, { filename: "a.png", contentType: "image/png", size: PNG.byteLength });
}

describe("CdnInvalidator", () => {
  it("builds exact CDN paths for original + thumbnail, never a wildcard", () => {
    const inv = new CdnInvalidator(invConfig, fakeCloudFront().client, silentLogger);
    const key = buildObjectKey("klientyora/", "image/avif");
    const paths = inv.pathsFor([key, buildThumbnailKey(key), null]);
    assert.deepEqual(paths, [`/${key}`, `/${buildThumbnailKey(key)}`]);
    for (const p of paths) assert.ok(!p.includes("*"));
  });
  it("honours MEDIA_CDN_STRIP_PREFIX in paths", () => {
    const inv = new CdnInvalidator({ ...invConfig, cdnStripPrefix: true }, fakeCloudFront().client, silentLogger);
    const key = buildObjectKey("klientyora/", "image/avif");
    assert.deepEqual(inv.pathsFor([key]), [`/${key.slice("klientyora/".length)}`]);
  });
  it("refuses keys it does not manage (no arbitrary or wildcard invalidation)", () => {
    const inv = new CdnInvalidator(invConfig, fakeCloudFront().client, silentLogger);
    assert.throws(() => inv.pathsFor(["klientyora/*"]), code("INVALID_KEY"));
    assert.throws(() => inv.pathsFor(["other/media/2026/12/x.avif"]), code("INVALID_KEY"));
  });
  it("rejects an invalid distribution ID", () => {
    assert.throws(() => new CdnInvalidator({ ...invConfig, distributionId: "*" }, fakeCloudFront().client, silentLogger));
  });
  it("caller reference is stable for one deletion and unique across deletions", () => {
    const t = new Date("2026-12-19T10:00:00.000Z");
    assert.equal(invalidationCallerReference("a", t), invalidationCallerReference("a", t));
    assert.notEqual(invalidationCallerReference("a", t), invalidationCallerReference("a", new Date(t.getTime() + 1)));
    assert.notEqual(invalidationCallerReference("a", t), invalidationCallerReference("b", t));
  });
  it("status read failure is 'unknown', never 'Completed'", async () => {
    const cf = fakeCloudFront();
    cf.failures.set("GetInvalidationCommand", accessDenied("cloudfront:GetInvalidation"));
    const inv = new CdnInvalidator(invConfig, cf.client, silentLogger);
    assert.equal(await inv.getStatus("I1"), "unknown");
    assert.equal(await inv.waitForCompletion("I1", { intervalMs: 1, timeoutMs: 5 }), "unknown");
  });
  it("waitForCompletion polls until Completed", async () => {
    const cf = fakeCloudFront();
    const inv = new CdnInvalidator(invConfig, cf.client, silentLogger);
    const key = buildObjectKey("klientyora/", "image/avif");
    const out = await inv.invalidate([key], "ref-1");
    assert.equal(out.status, "requested");
    const id = out.status === "requested" ? out.invalidationId : "";
    setTimeout(() => cf.complete(id), 20);
    assert.equal(await inv.waitForCompletion(id, { intervalMs: 5, timeoutMs: 2000 }), "Completed");
  });
});

describe("MediaService.delete with CloudFront invalidation", () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => { ctx = setup(); });

  it("deletes original + thumbnail, then invalidates exactly those two paths", async () => {
    const asset = await uploadOne(ctx.media);
    const row = ctx.repo.rows.get(asset.id)!;
    const result = await ctx.media.delete(asset.id);

    assert.equal(ctx.s3.objects.size, 0);
    assert.equal(result.s3, "deleted");
    assert.equal(result.cdn.status, "requested");
    assert.equal(result.cdnCacheCleared, false, "InProgress must not be reported as cleared");
    const create = ctx.cf.calls.filter((c) => c.command === "CreateInvalidationCommand");
    assert.equal(create.length, 1);
    const batch = create[0]!.input.InvalidationBatch as { CallerReference: string; Paths: { Quantity: number; Items: string[] } };
    assert.equal(create[0]!.input.DistributionId, DIST);
    assert.deepEqual(batch.Paths.Items, [`/${row.objectKey}`, `/${row.thumbnailKey}`]);
    assert.equal(batch.Paths.Quantity, 2);
    assert.match(batch.CallerReference, /^klientyora-media-[0-9a-f]{32}$/);
  });

  it("S3 deletion happens before invalidation; an S3 failure invalidates nothing", async () => {
    const asset = await uploadOne(ctx.media);
    ctx.s3.failures.set("DeleteObjectCommand", accessDenied("s3:DeleteObject"));
    await assert.rejects(ctx.media.delete(asset.id), code("UPSTREAM"));
    assert.equal(ctx.cf.calls.length, 0);
    assert.equal(ctx.repo.rows.get(asset.id)!.status, "ready");
  });

  it("missing CloudFront permission is reported as failed, never as cleared", async () => {
    const asset = await uploadOne(ctx.media);
    ctx.cf.failures.set("CreateInvalidationCommand", accessDenied("cloudfront:CreateInvalidation"));
    const result = await ctx.media.delete(asset.id);
    assert.equal(result.s3, "deleted");
    assert.equal(ctx.s3.objects.size, 0);
    assert.equal(result.cdn.status, "failed");
    assert.equal(result.cdn.status === "failed" && result.cdn.code, "ACCESS_DENIED");
    assert.equal(result.cdnCacheCleared, false);
  });

  it("throttling is reported as failed with THROTTLED", async () => {
    const asset = await uploadOne(ctx.media);
    ctx.cf.failures.set("CreateInvalidationCommand", Object.assign(new Error("slow"), { name: "TooManyInvalidationsInProgress", $metadata: { httpStatusCode: 400 } }));
    const result = await ctx.media.delete(asset.id);
    assert.equal(result.cdn.status === "failed" && result.cdn.code, "THROTTLED");
  });

  it("retrying a delete after a CDN failure retries only the invalidation, once", async () => {
    const asset = await uploadOne(ctx.media);
    ctx.cf.failures.set("CreateInvalidationCommand", accessDenied("cloudfront:CreateInvalidation"));
    const first = await ctx.media.delete(asset.id);
    assert.equal(first.cdn.status, "failed");
    const s3DeletesBefore = ctx.s3.calls.filter((c) => c.command === "DeleteObjectCommand").length;

    ctx.cf.failures.delete("CreateInvalidationCommand");
    const retry = await ctx.media.delete(asset.id);
    assert.equal(retry.retried, true);
    assert.equal(retry.cdn.status, "requested");
    assert.equal(ctx.s3.calls.filter((c) => c.command === "DeleteObjectCommand").length, s3DeletesBefore, "no extra S3 deletes on retry");
    assert.equal(ctx.cf.invalidations.size, 1);
  });

  it("repeated retries reuse the same CallerReference and create no extra invalidation", async () => {
    const asset = await uploadOne(ctx.media);
    const a = await ctx.media.delete(asset.id);
    const b = await ctx.media.delete(asset.id);
    const c = await ctx.media.delete(asset.id);
    assert.equal(ctx.cf.invalidations.size, 1, "exactly one invalidation exists");
    const ids = [a, b, c].map((r) => (r.cdn.status === "requested" ? r.cdn.invalidationId : null));
    assert.ok(ids[0] && ids.every((id) => id === ids[0]));
    const refs = ctx.cf.calls.map((x) => (x.input.InvalidationBatch as { CallerReference: string }).CallerReference);
    assert.ok(refs.every((r) => r === refs[0]));
  });

  it("two different assets get different caller references", async () => {
    const one = await uploadOne(ctx.media);
    const two = await uploadOne(ctx.media);
    await ctx.media.delete(one.id);
    await ctx.media.delete(two.id);
    assert.equal(ctx.cf.invalidations.size, 2);
  });

  it("without a distribution configured: S3 delete still works and CDN is not_configured", async () => {
    const s3 = fakeS3();
    const repo = new MemoryRepo();
    const media = new MediaService(new S3Storage(cdnConfig, s3.client, silentLogger), repo, silentLogger);
    const asset = await uploadOne(media);
    const result = await media.delete(asset.id);
    assert.equal(result.cdn.status, "not_configured");
    assert.equal(result.cdnCacheCleared, false);
    await assert.rejects(media.delete(asset.id), code("NOT_FOUND"));
  });

  it("unknown media id is NOT_FOUND and invalidates nothing", async () => {
    await assert.rejects(ctx.media.delete("00000000-0000-4000-8000-999999999999"), code("NOT_FOUND"));
    assert.equal(ctx.cf.calls.length, 0);
  });

  it("partial S3 deletion (main removed, thumbnail fails) leaves row ready and retry finishes cleanly", async () => {
    const asset = await uploadOne(ctx.media);
    const row = ctx.repo.rows.get(asset.id)!;
    const origSend = ctx.s3.client.send.bind(ctx.s3.client);
    let failThumbOnce = true;
    (ctx.s3.client as unknown as { send: (cmd: unknown) => Promise<unknown> }).send = async (cmd: unknown) => {
      const c = cmd as { constructor: { name: string }; input: Record<string, unknown> };
      if (failThumbOnce && c.constructor.name === "DeleteObjectCommand" && c.input.Key === row.thumbnailKey) {
        failThumbOnce = false;
        throw Object.assign(new Error("transient"), { name: "InternalError", $metadata: { httpStatusCode: 500 } });
      }
      return origSend(cmd as never);
    };

    await assert.rejects(ctx.media.delete(asset.id), code("UPSTREAM"));
    assert.equal(ctx.s3.objects.has(row.objectKey), false);
    assert.equal(ctx.s3.objects.has(row.thumbnailKey!), true);
    assert.equal(ctx.repo.rows.get(asset.id)!.status, "ready");
    assert.equal(ctx.cf.calls.length, 0);

    const missing = await ctx.media.findMissingObjects();
    assert.deepEqual(missing, [{ id: asset.id, missingMain: true, missingThumb: false }]);

    const retry = await ctx.media.delete(asset.id);
    assert.equal(retry.s3, "deleted");
    assert.equal(retry.cdn.status, "requested");
    assert.equal(ctx.s3.objects.size, 0);
    assert.equal(ctx.repo.rows.get(asset.id)!.status, "deleted");
    assert.equal(ctx.cf.invalidations.size, 1);
  });

  it("DB update failure after S3 delete leaves row recoverable and retry reconciles DB + invalidation", async () => {
    const asset = await uploadOne(ctx.media);
    const origMarkDeleted = ctx.repo.markDeleted.bind(ctx.repo);
    let failOnce = true;
    ctx.repo.markDeleted = async (id: string) => {
      if (failOnce) {
        failOnce = false;
        throw new Error("DB connection lost");
      }
      return origMarkDeleted(id);
    };

    await assert.rejects(ctx.media.delete(asset.id), /DB connection lost/);
    assert.equal(ctx.s3.objects.size, 0);
    assert.equal(ctx.repo.rows.get(asset.id)!.status, "ready");
    assert.equal(ctx.cf.calls.length, 0);

    const retry = await ctx.media.delete(asset.id);
    assert.equal(retry.s3, "deleted");
    assert.equal(retry.cdn.status, "requested");
    assert.equal(ctx.repo.rows.get(asset.id)!.status, "deleted");
    assert.equal(ctx.cf.invalidations.size, 1);
  });

  it("concurrent delete calls remain idempotent and produce exactly one CloudFront invalidation", async () => {
    const asset = await uploadOne(ctx.media);
    const [a, b] = await Promise.all([ctx.media.delete(asset.id), ctx.media.delete(asset.id)]);
    assert.equal(a.s3, "deleted");
    assert.equal(b.s3, "deleted");
    assert.equal(ctx.s3.objects.size, 0);
    assert.equal(ctx.repo.rows.get(asset.id)!.status, "deleted");
    assert.equal(ctx.cf.invalidations.size, 1);
  });

  it("configures bounded timeouts and standard retry attempts on S3 and CloudFront clients", async () => {
    const s3Client = createS3Client(testConfig);
    const cfClient = createCloudFrontClient();
    assert.equal(await s3Client.config.maxAttempts(), AWS_TIMEOUT_CONFIG.maxAttempts);
    assert.equal(await cfClient.config.maxAttempts(), AWS_TIMEOUT_CONFIG.maxAttempts);
    const s3Handler = s3Client.config.requestHandler as unknown as {
      configProvider?: Promise<{ connectionTimeout?: number; requestTimeout?: number }>;
      metadata?: { handlerProtocol?: string };
    };
    const cfHandler = cfClient.config.requestHandler as unknown as {
      configProvider?: Promise<{ connectionTimeout?: number; requestTimeout?: number }>;
    };
    const s3HttpCfg = await s3Handler.configProvider;
    const cfHttpCfg = await cfHandler.configProvider;
    assert.equal(s3HttpCfg?.connectionTimeout, AWS_TIMEOUT_CONFIG.connectionTimeoutMs);
    assert.equal(s3HttpCfg?.requestTimeout, AWS_TIMEOUT_CONFIG.requestTimeoutMs);
    assert.equal(cfHttpCfg?.connectionTimeout, AWS_TIMEOUT_CONFIG.connectionTimeoutMs);
    assert.equal(cfHttpCfg?.requestTimeout, AWS_TIMEOUT_CONFIG.requestTimeoutMs);
    s3Client.destroy();
    cfClient.destroy();
  });

  it("treats CloudFront timeouts as failed and allows safe idempotent retry", async () => {
    const asset = await uploadOne(ctx.media);
    ctx.cf.failures.set("CreateInvalidationCommand", Object.assign(new Error("timed out"), { name: "TimeoutError" }));
    const first = await ctx.media.delete(asset.id);
    assert.equal(first.s3, "deleted");
    assert.equal(first.cdn.status, "failed");
    assert.match(first.cdn.status === "failed" ? first.cdn.message : "", /timed out/i);

    ctx.cf.failures.delete("CreateInvalidationCommand");
    const retry = await ctx.media.delete(asset.id);
    assert.equal(retry.retried, true);
    assert.equal(retry.cdn.status, "requested");
    assert.equal(ctx.cf.invalidations.size, 1);
  });
});
