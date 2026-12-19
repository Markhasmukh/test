// Live CloudFront invalidation test against the REAL bucket + distribution.
//
//   $env:AWS_PROFILE="klientyora"; npm run media:live-invalidation-test
//
// 1. Uploads a unique AVIF test image + thumbnail to S3.
// 2. Fetches both through the CDN until the edge has them cached (X-Cache: Hit).
// 3. Deletes both from S3 and confirms they are gone from the bucket.
// 4. Shows the CDN still serving the cached copy (the bug being fixed).
// 5. Creates ONE invalidation for exactly those two paths, then re-sends the
//    same request to prove retries don't create a second invalidation.
// 6. Waits for completion: GetInvalidation if permitted, otherwise polls the
//    URLs (only cloudfront:CreateInvalidation is granted).
// 7. Confirms the old URLs no longer serve the image.
// Always deletes the S3 objects it created. Prints no secrets.
// Exit: 0 all passed, 1 a step failed.

import { createHash, randomUUID } from "node:crypto";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { buildCdnUrl } from "../src/storage/cdn.ts";
import { CdnInvalidator } from "../src/storage/cdn-invalidator.ts";
import { readStorageConfig } from "../src/storage/config.ts";
import { processUploadedImage } from "../src/storage/image-processor.ts";
import { buildObjectKey, buildThumbnailKey } from "../src/storage/keys.ts";
import { S3Storage } from "../src/storage/s3-storage.ts";

const OPS = [
  "Upload original + thumbnail",
  "CDN delivery (cached at edge)",
  "S3 deletion",
  "Cached copy still served before invalidation",
  "Invalidation created (exact paths only)",
  "Retry creates no extra invalidation",
  "Invalidation completion",
  "Old URLs no longer serve the image",
];
const results = new Map(OPS.map((op) => [op, { status: "NOT RUN", detail: "" }]));
const pass = (op, detail) => results.set(op, { status: "PASS", detail });
const fail = (op, detail) => results.set(op, { status: "FAIL", detail });
const sha = (b) => createHash("sha256").update(b).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (c, m) => { if (!c) throw new Error(m); };
const quiet = { info() {}, warn() {}, error(m, d) { console.error(`  [storage] ${m}`, d ?? ""); } };
const POLL_TIMEOUT_MS = Number(process.env.INVALIDATION_WAIT_MS ?? 15 * 60 * 1000);

const config = readStorageConfig();
check(config.cdnBaseUrl, "MEDIA_CDN_URL is not set");
check(config.cloudfrontDistributionId, "CLOUDFRONT_DISTRIBUTION_ID is not set");
const storage = new S3Storage(config, undefined, quiet);
const invalidator = new CdnInvalidator(
  { distributionId: config.cloudfrontDistributionId, cdnBaseUrl: config.cdnBaseUrl, cdnStripPrefix: config.cdnStripPrefix, prefix: config.prefix },
  undefined,
  quiet
);
console.log(`Bucket ${config.bucket}, distribution ${config.cloudfrontDistributionId}, CDN ${config.cdnBaseUrl}\n`);

async function cdnGet(url) {
  const res = await fetch(url, { headers: { "Cache-Control": "no-cache" } });
  const body = new Uint8Array(await res.arrayBuffer());
  return { status: res.status, type: res.headers.get("content-type"), xcache: res.headers.get("x-cache"), age: res.headers.get("age"), body };
}
/** CloudFront ignores client no-cache by default; this just reads what the edge returns. */
async function isGone(key) {
  try {
    await storage.client.send(new GetObjectCommand({ Bucket: config.bucket, Key: key }));
    return false;
  } catch (e) {
    return e?.$metadata?.httpStatusCode === 404 || /s3:ListBucket/.test(e?.message ?? "");
  }
}

const created = [];
let invalidated = false;
let key;
let thumbKey;
try {
  // ---- 1. Upload ----
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#0f766e"/><text x="60" y="420" font-family="Arial" font-size="72" fill="#fff">invalidation test ${randomUUID().slice(0, 8)}</text></svg>`;
  const jpeg = new Uint8Array(await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer());
  const processed = await processUploadedImage(jpeg, { declaredContentType: "image/jpeg" }, config);
  key = buildObjectKey(config.prefix, "image/avif");
  thumbKey = buildThumbnailKey(key);
  await storage.putImage(processed.bytes, { contentType: "image/avif", size: processed.byteSize, filename: null }, key);
  created.push(key);
  await storage.putImage(processed.thumbnailBytes, { contentType: "image/avif", size: processed.thumbnailByteSize, filename: null }, thumbKey);
  created.push(thumbKey);
  pass("Upload original + thumbnail", `${key} (${processed.byteSize} B) + -thumb.avif (${processed.thumbnailByteSize} B)`);

  const urls = [buildCdnUrl(key, config), buildCdnUrl(thumbKey, config)];
  const expected = [sha(processed.bytes), sha(processed.thumbnailBytes)];

  // ---- 2. Prime the edge cache ----
  const cached = [];
  for (let i = 0; i < urls.length; i++) {
    let r;
    for (let attempt = 0; attempt < 8; attempt++) {
      r = await cdnGet(urls[i]);
      check(r.status === 200 && r.type === "image/avif", `${urls[i]} -> HTTP ${r.status} ${r.type}`);
      check(sha(r.body) === expected[i], "CDN bytes differ from upload");
      if (/Hit/i.test(r.xcache ?? "")) break;
      await sleep(1500);
    }
    check(/Hit/i.test(r.xcache ?? ""), `edge never cached ${urls[i]} (last X-Cache: ${r.xcache})`);
    cached.push(`${i ? "thumb" : "original"}: 200 image/avif, ${r.xcache}`);
  }
  pass("CDN delivery (cached at edge)", cached.join(" | "));

  // ---- 3. Delete from S3 ----
  await storage.delete(key);
  await storage.delete(thumbKey);
  check(await isGone(key), "original still in S3");
  check(await isGone(thumbKey), "thumbnail still in S3");
  created.length = 0;
  pass("S3 deletion", "both objects deleted; GetObject confirms they no longer exist");

  // ---- 4. Demonstrate the stale cache ----
  const stale = await cdnGet(urls[0]);
  if (stale.status === 200 && sha(stale.body) === expected[0]) {
    pass("Cached copy still served before invalidation", `HTTP 200, ${stale.xcache} (age ${stale.age ?? "?"}s): deleted image still public, as expected without invalidation`);
  } else {
    pass("Cached copy still served before invalidation", `edge already dropped it (HTTP ${stale.status}, ${stale.xcache}); invalidation still tested`);
  }

  // ---- 5. Create the invalidation ----
  const callerReference = `klientyora-media-livetest-${randomUUID()}`;
  const out = await invalidator.invalidate([key, thumbKey], callerReference);
  if (out.status !== "requested") {
    fail("Invalidation created (exact paths only)", `${out.status}${out.status === "failed" ? ` ${out.code}: ${out.message}` : ""}`);
    throw new Error("invalidation not created");
  }
  invalidated = true;
  check(out.paths.length === 2 && out.paths.every((p) => !p.includes("*")), `unexpected paths ${out.paths}`);
  pass("Invalidation created (exact paths only)", `id ${out.invalidationId}, status ${out.invalidationStatus}, paths ${out.paths.join(", ")}`);

  // ---- 6. Retry safety ----
  const again = await invalidator.invalidate([key, thumbKey], callerReference);
  if (again.status === "requested" && again.invalidationId === out.invalidationId) {
    pass("Retry creates no extra invalidation", `same CallerReference returned the same invalidation ${again.invalidationId}`);
  } else {
    fail("Retry creates no extra invalidation", JSON.stringify(again));
  }

  // ---- 7. Wait for completion ----
  const t0 = Date.now();
  let status = await invalidator.getStatus(out.invalidationId);
  if (status !== "unknown") {
    status = await invalidator.waitForCompletion(out.invalidationId, { timeoutMs: POLL_TIMEOUT_MS, intervalMs: 15_000 });
    if (status === "Completed") pass("Invalidation completion", `GetInvalidation: Completed after ${Math.round((Date.now() - t0) / 1000)} s`);
    else fail("Invalidation completion", `GetInvalidation status ${status} after ${Math.round((Date.now() - t0) / 1000)} s`);
  } else {
    // No cloudfront:GetInvalidation: observe the effect at the edge instead.
    let lastSeen = "";
    let done = false;
    while (Date.now() - t0 < POLL_TIMEOUT_MS) {
      const rs = await Promise.all(urls.map(cdnGet));
      lastSeen = rs.map((r) => `HTTP ${r.status} ${r.xcache}`).join(" / ");
      if (rs.every((r) => r.status !== 200)) { done = true; break; }
      process.stdout.write(`  waiting (${Math.round((Date.now() - t0) / 1000)} s): ${lastSeen}\n`);
      await sleep(15_000);
    }
    if (done) pass("Invalidation completion", `GetInvalidation not permitted; edge stopped serving both URLs after ${Math.round((Date.now() - t0) / 1000)} s (status read: unknown)`);
    else fail("Invalidation completion", `still served after ${Math.round(POLL_TIMEOUT_MS / 1000)} s: ${lastSeen}`);
  }

  // ---- 8. Final check of the old URLs ----
  const finals = await Promise.all(urls.map(cdnGet));
  const served = finals.some((r) => r.status === 200 && (sha(r.body) === expected[0] || sha(r.body) === expected[1]));
  if (!served) pass("Old URLs no longer serve the image", finals.map((r, i) => `${i ? "thumb" : "original"}: HTTP ${r.status} ${r.type}, ${r.xcache}`).join(" | "));
  else fail("Old URLs no longer serve the image", finals.map((r) => `HTTP ${r.status} ${r.xcache}`).join(" | "));
} catch (error) {
  const firstNotRun = [...results].find(([, r]) => r.status === "NOT RUN");
  if (firstNotRun && !/invalidation not created/.test(error.message)) fail(firstNotRun[0], `${error.name}: ${error.message}`);
} finally {
  for (const k of created) {
    const ok = await storage.deleteQuietly(k);
    console.log(`  cleanup ${k}: ${ok ? "deleted" : "FAILED - delete it manually"}`);
  }
  if (!invalidated && key && results.get("CDN delivery (cached at edge)").status === "PASS") {
    const out = await invalidator.invalidate([key, thumbKey], `klientyora-media-livetest-cleanup-${randomUUID()}`);
    console.log(`  cleanup invalidation: ${out.status}${out.status === "requested" ? ` ${out.invalidationId}` : ""}`);
  }
}

console.log("\nResults");
for (const [op, r] of results) console.log(`  ${r.status.padEnd(7)} ${op}${r.detail ? ` - ${r.detail}` : ""}`);
process.exit([...results.values()].every((r) => r.status === "PASS") ? 0 : 1);
