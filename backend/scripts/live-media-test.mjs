// Live end-to-end media test against the REAL S3 bucket and CloudFront.
//
//   npm run media:live-test
//
// Uses one dedicated test image (a fresh UUID key under the configured
// prefix), and ALWAYS deletes what it uploads, even when a step fails.
// Credentials come from the AWS SDK default chain (AWS CLI profile /
// SSO locally, IAM role in AWS). Nothing here prints secrets.
// Exit code: 0 all passed, 1 a step failed, 2 no AWS credentials.

import { createHash } from "node:crypto";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { buildCdnUrl } from "../src/storage/cdn.ts";
import { readStorageConfig } from "../src/storage/config.ts";
import { processUploadedImage } from "../src/storage/image-processor.ts";
import { buildObjectKey, buildThumbnailKey } from "../src/storage/keys.ts";
import { S3Storage } from "../src/storage/s3-storage.ts";
import { detectImageType } from "../src/storage/validation.ts";

const OPS = [
  "S3 authentication",
  "Upload",
  "AVIF conversion",
  "Thumbnail generation",
  "S3 object verification",
  "Image retrieval",
  "Image deletion",
  "CloudFront delivery",
];
const results = new Map(OPS.map((op) => [op, { status: "NOT RUN", detail: "" }]));
const pass = (op, detail) => results.set(op, { status: "PASS", detail });
const fail = (op, detail) => results.set(op, { status: "FAIL", detail });
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

const quietLogger = { info() {}, warn(m, d) { console.warn(`  [storage] ${m}`, d ?? ""); }, error(m, d) { console.error(`  [storage] ${m}`, d ?? ""); } };

function check(condition, message) {
  if (!condition) throw new Error(message);
}

/** PSNR in dB between two images of the same size (higher = closer; >40 is visually identical). */
async function psnr(aBytes, bBytes) {
  const a = await sharp(aBytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(bBytes).removeAlpha().resize(a.info.width, a.info.height).raw().toBuffer();
  let sum = 0;
  for (let i = 0; i < a.data.length; i++) sum += (a.data[i] - b[i]) ** 2;
  const mse = sum / a.data.length;
  return mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);
}

/** A 1600x1000 test photo-like JPEG with gradients and text. */
async function makeTestJpeg() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1d4ed8"/><stop offset="0.5" stop-color="#9333ea"/><stop offset="1" stop-color="#f97316"/>
    </linearGradient></defs>
    <rect width="1600" height="1000" fill="url(#g)"/>
    <circle cx="1200" cy="300" r="180" fill="#fde047" opacity="0.85"/>
    <text x="80" y="520" font-family="Arial" font-size="96" font-weight="bold" fill="#ffffff">Klientyora live media test</text>
    <text x="80" y="620" font-family="Arial" font-size="48" fill="#ffffff">${new Date().toISOString()}</text>
  </svg>`;
  return new Uint8Array(await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer());
}

const config = readStorageConfig();
const storage = new S3Storage(config, undefined, quietLogger);
const created = [];

console.log(`Bucket ${config.bucket} (${config.region}), prefix "${config.prefix}", CDN ${config.cdnBaseUrl ?? "(not set)"}\n`);

let processed;
let source;
try {
  // ---- Local processing (Sharp): runs even without AWS credentials ----
  source = await makeTestJpeg();
  try {
    const t0 = Date.now();
    processed = await processUploadedImage(source, { declaredContentType: "image/jpeg", folder: "uploads" }, config);
    check(processed.contentType === "image/avif", "output content type is not image/avif");
    check(detectImageType(processed.bytes) === "image/avif", "output bytes are not AVIF");
    check(processed.width === 1600 && processed.height === 1000, `dimensions changed to ${processed.width}x${processed.height}`);
    const quality = await psnr(source, processed.bytes);
    check(quality > 38, `quality too low (PSNR ${quality.toFixed(1)} dB)`);
    pass("AVIF conversion", `JPEG ${kb(source.byteLength)} -> AVIF ${kb(processed.byteSize)} (${processed.encodingMode}, ${processed.width}x${processed.height}, PSNR ${quality.toFixed(1)} dB, ${Date.now() - t0} ms)`);
  } catch (error) {
    fail("AVIF conversion", error.message);
  }
  if (processed) {
    try {
      check(detectImageType(processed.thumbnailBytes) === "image/avif", "thumbnail is not AVIF");
      check(processed.thumbnailWidth === config.thumbnailWidth, `thumbnail width ${processed.thumbnailWidth} != ${config.thumbnailWidth}`);
      check(processed.thumbnailHeight === Math.round(config.thumbnailWidth * 1000 / 1600), "thumbnail aspect ratio changed");
      pass("Thumbnail generation", `AVIF ${processed.thumbnailWidth}x${processed.thumbnailHeight}, ${kb(processed.thumbnailByteSize)}`);
    } catch (error) {
      fail("Thumbnail generation", error.message);
    }
  }

  // ---- S3 authentication ----
  let identityOk = false;
  try {
    const creds = await storage.client.config.credentials();
    check(creds?.accessKeyId, "no access key resolved");
    identityOk = true;
  } catch (error) {
    fail("S3 authentication", `${error.name}: ${String(error.message).split("\n")[0]}`);
  }

  if (identityOk && processed) {
    const key = buildObjectKey(config.prefix, "image/avif");
    const thumbKey = buildThumbnailKey(key);

    // ---- Upload (proves s3:PutObject) ----
    try {
      // Only track keys that were actually written: a rejected PUT creates nothing.
      await storage.putImage(processed.bytes, { contentType: "image/avif", size: processed.byteSize, filename: null }, key);
      created.push(key);
      await storage.putImage(processed.thumbnailBytes, { contentType: "image/avif", size: processed.thumbnailByteSize, filename: null }, thumbKey);
      created.push(thumbKey);
      pass("S3 authentication", "credentials resolved and accepted by S3 (PutObject succeeded)");
      pass("Upload", `${key} (${kb(processed.byteSize)}) + ${thumbKey.split("/").pop()} (${kb(processed.thumbnailByteSize)})`);
    } catch (error) {
      const cause = error.cause ?? error;
      const msg = `${cause.name ?? error.name}: ${cause.message ?? error.message}`;
      // Bad/expired keys = authentication failure. AccessDenied naming a user = authenticated, but not authorized.
      if (/InvalidAccessKeyId|SignatureDoesNotMatch|ExpiredToken|InvalidToken/i.test(msg)) fail("S3 authentication", msg);
      else if (/AccessDenied/i.test(msg) && /arn:aws:(iam|sts)::/.test(msg)) {
        const who = /(arn:aws:(?:iam|sts)::\d+:[^\s"]+)/.exec(msg)?.[1];
        pass("S3 authentication", `identity recognised by AWS: ${who} (authorization is a separate failure, see Upload)`);
      } else fail("S3 authentication", msg);
      fail("Upload", msg);
    }

    if (results.get("Upload").status === "PASS") {
      // ---- S3 object verification (HeadObject via SDK) ----
      try {
        const details = [];
        for (const [k, bytes] of [[key, processed.bytes], [thumbKey, processed.thumbnailBytes]]) {
          const h = await storage.client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: k }));
          check(h.ContentType === "image/avif", `${k}: ContentType ${h.ContentType}`);
          check(Number(h.ContentLength) === bytes.byteLength, `${k}: size ${h.ContentLength} != ${bytes.byteLength}`);
          check(h.ServerSideEncryption === "AES256", `${k}: encryption ${h.ServerSideEncryption}`);
          check(/max-age=\d+/.test(h.CacheControl ?? ""), `${k}: Cache-Control ${h.CacheControl}`);
          details.push(`${k.split("/").pop()}: image/avif, ${h.ContentLength} B, SSE ${h.ServerSideEncryption}, "${h.CacheControl}"`);
        }
        pass("S3 object verification", details.join(" | "));
      } catch (error) {
        fail("S3 object verification", error.message);
      }

      // ---- Image retrieval through the backend storage module (proves s3:GetObject) ----
      try {
        const got = await storage.readObject(key);
        check(sha(got.bytes) === sha(processed.bytes), "downloaded bytes differ from uploaded bytes");
        check(got.contentType === "image/avif", `content type ${got.contentType}`);
        const meta = await sharp(got.bytes).metadata();
        check(meta.width === 1600 && meta.height === 1000, "downloaded image does not decode at 1600x1000");
        pass("Image retrieval", `S3Storage.readObject: ${got.bytes.byteLength} B, SHA-256 matches, decodes 1600x1000`);
      } catch (error) {
        fail("Image retrieval", error.message);
      }

      // ---- CloudFront delivery ----
      try {
        const url = buildCdnUrl(key, config);
        check(url, "MEDIA_CDN_URL is not set");
        check(url.startsWith("https://"), "CDN URL is not HTTPS");
        let res = await fetch(url);
        check(res.status === 200, `GET ${url} -> HTTP ${res.status} (${res.headers.get("x-cache")})`);
        const ct = res.headers.get("content-type");
        const cc = res.headers.get("cache-control");
        const body = new Uint8Array(await res.arrayBuffer());
        check(ct === "image/avif", `content-type ${ct}`);
        check(/max-age=\d+/.test(cc ?? ""), `cache-control ${cc}`);
        check(sha(body) === sha(processed.bytes), "CloudFront bytes differ from uploaded bytes");
        const meta = await sharp(body).metadata();
        check(meta.width === 1600, "CloudFront image does not decode");
        const first = res.headers.get("x-cache");
        res = await fetch(url);
        await res.arrayBuffer();
        const second = res.headers.get("x-cache");
        const thumbRes = await fetch(buildCdnUrl(thumbKey, config));
        check(thumbRes.status === 200 && thumbRes.headers.get("content-type") === "image/avif", `thumbnail via CDN -> HTTP ${thumbRes.status}`);
        await thumbRes.arrayBuffer();
        pass("CloudFront delivery", `${url} | HTTPS 200, ${ct}, "${cc}", x-cache: ${first} then ${second}, SHA-256 matches, decodes 1600x1000; thumbnail 200`);
        console.log(`  (open to see it rendered while the test runs: ${url})`);
      } catch (error) {
        fail("CloudFront delivery", error.message);
      }

      // ---- Image deletion (proves s3:DeleteObject) ----
      try {
        await storage.delete(key);
        await storage.delete(thumbKey);
        // Without s3:ListBucket, S3 answers a missing object with 403 (not 404),
        // naming ListBucket in the GetObject error. Both mean "gone".
        const isGone = async (k) => {
          try {
            await storage.client.send(new GetObjectCommand({ Bucket: config.bucket, Key: k }));
            return false;
          } catch (e) {
            return e?.$metadata?.httpStatusCode === 404 || /s3:ListBucket/.test(e?.message ?? "");
          }
        };
        check(await isGone(key), "main object still exists after delete");
        check(await isGone(thumbKey), "thumbnail still exists after delete");
        created.length = 0;
        let note = "";
        const after = await fetch(buildCdnUrl(key, config) ?? "about:blank").catch(() => null);
        if (after) {
          note = after.status === 200
            ? ` | NOTE: CloudFront still serves its cached copy (x-cache: ${after.headers.get("x-cache")}) until the cache expires or is invalidated`
            : ` | CloudFront now returns HTTP ${after.status}`;
          await after.arrayBuffer().catch(() => {});
        }
        pass("Image deletion", `both objects deleted; GetObject confirms they no longer exist${note}`);
      } catch (error) {
        fail("Image deletion", error.message);
      }
    }
  }
} finally {
  for (const k of created) {
    const ok = await storage.deleteQuietly(k);
    console.log(`  cleanup ${k}: ${ok ? "deleted" : "FAILED - delete it manually"}`);
  }
}

console.log("Results");
for (const [op, r] of results) console.log(`  ${r.status.padEnd(7)} ${op}${r.detail ? ` - ${r.detail}` : ""}`);

const auth = results.get("S3 authentication");
if (auth.status === "FAIL" && /Credentials|credentials/.test(auth.detail)) {
  console.log(`
No AWS credentials on this machine. Next step:
  1. Install the AWS CLI:   winget install Amazon.AWSCLI
  2. Sign in with the upload identity (keys are typed into the CLI, never into .env):
       aws configure --profile klientyora
     or, with IAM Identity Center:  aws configure sso --profile klientyora
  3. Run again with that profile:
       $env:AWS_PROFILE="klientyora"; npm run media:live-test`);
  process.exit(2);
}
process.exit([...results.values()].some((r) => r.status !== "PASS") ? 1 : 0);
