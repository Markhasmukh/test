import assert from "node:assert/strict";
import fs from "node:fs";
import * as moduleNs from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fakeS3, MemoryRepo, PNG, silentLogger, testConfig } from "./helpers.ts";
import { MediaService } from "../../src/storage/media-service.ts";
import { S3Storage } from "../../src/storage/s3-storage.ts";

const srcRoot = path.resolve(import.meta.dirname, "..", "..", "src");
const registerHooks = (
  moduleNs as unknown as {
    registerHooks?: (hooks: {
      resolve: (
        specifier: string,
        context: unknown,
        nextResolve: (spec: string, ctx: unknown) => { url: string }
      ) => { url: string; shortCircuit?: boolean };
    }) => void;
  }
).registerHooks;

if (registerHooks) {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith("@/")) {
        const base = path.join(srcRoot, specifier.slice(2));
        for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return { url: pathToFileURL(candidate).href, shortCircuit: true };
          }
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const TEST_TOKEN = "phase2-route-test-token-0123456789abcdef01234567";
const mediaRoute = await import("../../app/api/v1/media/route.ts");

describe("POST /api/v1/media request limits and malformed uploads", () => {
  const prevToken = process.env.ADMIN_API_TOKEN;
  const prevDbUrl = process.env.DATABASE_URL;
  const g = globalThis as typeof globalThis & {
    klientyoraStorage?: S3Storage;
    klientyoraMedia?: MediaService;
  };
  let prevStorage: S3Storage | undefined;
  let prevMedia: MediaService | undefined;

  beforeEach(() => {
    process.env.ADMIN_API_TOKEN = TEST_TOKEN;
    delete process.env.DATABASE_URL;
    prevStorage = g.klientyoraStorage;
    prevMedia = g.klientyoraMedia;
    const s3 = fakeS3();
    const storage = new S3Storage({ ...testConfig, maxUploadBytes: 64 * 1024 }, s3.client, silentLogger);
    g.klientyoraStorage = storage;
    g.klientyoraMedia = new MediaService(storage, new MemoryRepo(), silentLogger);
  });

  afterEach(() => {
    if (prevToken === undefined) delete process.env.ADMIN_API_TOKEN;
    else process.env.ADMIN_API_TOKEN = prevToken;
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
    g.klientyoraStorage = prevStorage;
    g.klientyoraMedia = prevMedia;
  });

  it("handles missing Content-Length safely for valid multipart uploads", async () => {
    const form = new FormData();
    form.append("file", new File([PNG], "ok.png", { type: "image/png" }));
    const res = await mediaRoute.POST(
      new Request("http://127.0.0.1:3001/api/v1/media", {
        method: "POST",
        headers: { Authorization: `Bearer ${TEST_TOKEN}` },
        body: form,
      })
    );
    assert.equal(res.status, 201);
  });

  it("rejects oversized upload streams without Content-Length with 413", async () => {
    const bigBytes = new Uint8Array(150 * 1024).fill(7);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bigBytes);
        controller.close();
      },
    });
    const req = new Request("http://127.0.0.1:3001/api/v1/media", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TEST_TOKEN}`,
        "Content-Type": "multipart/form-data; boundary=----TestBoundary",
      },
      body: stream,
      duplex: "half",
    } as RequestInit);
    const res = await mediaRoute.POST(req);
    assert.equal(res.status, 413);
  });

  it("rejects malformed non-multipart upload requests with 400", async () => {
    const res = await mediaRoute.POST(
      new Request("http://127.0.0.1:3001/api/v1/media", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ file: "not-multipart" }),
      })
    );
    assert.equal(res.status, 400);
  });
});
