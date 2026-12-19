import { S3Client } from "@aws-sdk/client-s3";
import type { StorageConfig } from "../../src/storage/config.ts";
import type {
  ListMediaOptions,
  MarkReadyMetadata,
  MediaAsset,
  MediaRepository,
  NewMediaAsset,
  UpdateMediaMetadataInput,
} from "../../src/storage/media-repository.ts";
import type { StorageLogger } from "../../src/storage/s3-storage.ts";

export const PNG: Uint8Array<ArrayBuffer> = Uint8Array.from([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0,
  0, 31, 21, 196, 137, 0, 0, 0, 9, 112, 72, 89, 115, 0, 0, 3, 232, 0, 0, 3, 232, 1, 181, 123, 82,
  107, 0, 0, 0, 13, 73, 68, 65, 84, 8, 153, 99, 224, 18, 145, 251, 15, 0, 1, 164, 1, 60, 177, 220,
  5, 35, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
]);

export const JPEG: Uint8Array<ArrayBuffer> = Uint8Array.from([
  255, 216, 255, 219, 0, 67, 0, 6, 4, 5, 6, 5, 4, 6, 6, 5, 6, 7, 7, 6, 8, 10, 16, 10, 10, 9, 9, 10,
  20, 14, 15, 12, 16, 23, 20, 24, 24, 23, 20, 22, 22, 26, 29, 37, 31, 26, 27, 35, 28, 22, 22, 32,
  44, 32, 35, 38, 39, 41, 42, 41, 25, 31, 45, 48, 45, 40, 48, 37, 40, 41, 40, 255, 219, 0, 67, 1, 7,
  7, 7, 10, 8, 10, 19, 10, 10, 19, 40, 26, 22, 26, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40,
  40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40,
  40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 255, 192, 0, 17, 8, 0, 1, 0, 1, 3, 1, 34,
  0, 2, 17, 1, 3, 17, 1, 255, 196, 0, 21, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8,
  255, 196, 0, 20, 16, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 196, 0, 21, 1, 1, 1,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 4, 255, 196, 0, 20, 17, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 255, 218, 0, 12, 3, 1, 0, 2, 17, 3, 17, 0, 63, 0, 155, 0, 80, 7, 255, 217,
]);

export const HTML = new TextEncoder().encode("<html><script>alert(1)</script></html>");

export const testConfig: StorageConfig = {
  region: "ap-south-1",
  bucket: "klientyora-unit-test-bucket",
  prefix: "klientyora/",
  useSsl: true,
  forcePathStyle: false,
  maxUploadBytes: 1024 * 1024,
  presignTtlSeconds: 300,
  maxDimension: 8192,
  maxPixels: 50_000_000,
  thumbnailWidth: 480,
  cdnBaseUrl: null,
  cdnStripPrefix: false,
  cloudfrontDistributionId: null,
};

export const silentLogger: StorageLogger & { lines: string[] } = {
  lines: [],
  info(m) { this.lines.push(`info ${m}`); },
  warn(m) { this.lines.push(`warn ${m}`); },
  error(m) { this.lines.push(`error ${m}`); },
};

/** In-memory S3: a real S3Client (so presigning works offline) whose send() is faked. */
export function fakeS3() {
  const objects = new Map<string, { body: Uint8Array; contentType?: string }>();
  const calls: { command: string; input: Record<string, unknown> }[] = [];
  const failures = new Map<string, unknown>();
  const client = new S3Client({
    region: testConfig.region,
    credentials: { accessKeyId: "AKIAUNITTEST", secretAccessKey: "unit-test-secret" },
  });
  const notFound = () => Object.assign(new Error("NotFound"), { name: "NotFound", $metadata: { httpStatusCode: 404 } });
  (client as unknown as { send: (c: unknown) => Promise<unknown> }).send = async (command: unknown) => {
    const name = (command as object).constructor.name;
    const input = (command as { input: Record<string, unknown> }).input;
    calls.push({ command: name, input });
    if (failures.has(name)) throw failures.get(name);
    const key = input.Key as string;
    switch (name) {
      case "PutObjectCommand":
        objects.set(key, { body: input.Body as Uint8Array, contentType: input.ContentType as string });
        return {};
      case "HeadObjectCommand": {
        const o = objects.get(key);
        if (!o) throw notFound();
        return { ContentLength: o.body.byteLength, ContentType: o.contentType };
      }
      case "GetObjectCommand": {
        const o = objects.get(key);
        if (!o) throw notFound();
        const m = /^bytes=(\d+)-(\d+)$/.exec((input.Range as string) ?? "");
        const body = m ? o.body.subarray(Number(m[1]), Number(m[2]) + 1) : o.body;
        return { ContentType: o.contentType, Body: { transformToByteArray: async () => body } };
      }
      case "DeleteObjectCommand":
        objects.delete(key);
        return {};
      default:
        throw new Error(`fake S3 does not support ${name}`);
    }
  };
  return { client, objects, calls, failures };
}

export class MemoryRepo implements MediaRepository {
  rows = new Map<string, MediaAsset>();
  failInsert = false;
  private n = 0;

  async insert(a: NewMediaAsset): Promise<MediaAsset> {
    if (this.failInsert) throw new Error("db down");
    this.n += 1;
    const id = `00000000-0000-4000-8000-${String(this.n).padStart(12, "0")}`;
    const row: MediaAsset = {
      id,
      objectKey: a.objectKey,
      thumbnailKey: a.thumbnailKey ?? null,
      originalFilename: a.originalFilename,
      contentType: a.contentType,
      byteSize: a.byteSize,
      thumbnailByteSize: a.thumbnailByteSize ?? null,
      width: a.width ?? null,
      height: a.height ?? null,
      originalContentType: a.originalContentType ?? null,
      originalByteSize: a.originalByteSize ?? null,
      encodingMode: a.encodingMode ?? null,
      altText: a.altText ?? "",
      caption: a.caption ?? "",
      folder: a.folder ?? "uploads",
      uploadedBy: a.uploadedBy ?? "Editorial Studio",
      status: a.status,
      createdAt: new Date(Date.now() + this.n),
      uploadedAt: a.status === "ready" ? new Date() : null,
      deletedAt: null,
    };
    this.rows.set(id, row);
    return { ...row };
  }
  async findById(id: string) { const r = this.rows.get(id); return r ? { ...r } : null; }
  async listReady(options: ListMediaOptions = {}): Promise<MediaAsset[]> {
    const q = (options.search ?? "").trim().toLowerCase();
    const limit = Math.min(Math.max(Math.trunc(options.limit ?? 100), 1), 200);
    const offset = Math.max(Math.trunc(options.offset ?? 0), 0);
    return [...this.rows.values()]
      .filter((r) => {
        if (r.status !== "ready") return false;
        if (options.contentType && r.contentType !== options.contentType) return false;
        if (options.folder && r.folder !== options.folder) return false;
        if (q) {
          const hit =
            (r.originalFilename ?? "").toLowerCase().includes(q) ||
            r.altText.toLowerCase().includes(q) ||
            r.caption.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(offset, offset + limit)
      .map((r) => ({ ...r }));
  }
  async updateMetadata(id: string, patch: UpdateMediaMetadataInput): Promise<MediaAsset | null> {
    const r = this.rows.get(id);
    if (!r || r.status !== "ready") return null;
    if (patch.altText !== undefined) r.altText = patch.altText;
    if (patch.caption !== undefined) r.caption = patch.caption;
    if (patch.folder !== undefined) r.folder = patch.folder;
    return { ...r };
  }
  async markReady(id: string, optimized?: MarkReadyMetadata) {
    const r = this.rows.get(id);
    if (!r || r.status !== "pending") return null;
    Object.assign(r, {
      status: "ready",
      uploadedAt: new Date(),
      ...(optimized ?? {}),
    });
    return { ...r };
  }
  async markFailed(id: string) { const r = this.rows.get(id); if (r && r.status === "pending") r.status = "failed"; }
  async markDeleted(id: string) {
    const r = this.rows.get(id);
    if (!r || r.status === "deleted") return null;
    Object.assign(r, { status: "deleted", deletedAt: new Date() });
    return { ...r };
  }
  async findStalePending(olderThan: Date, limit: number) {
    return [...this.rows.values()].filter((r) => r.status === "pending" && r.createdAt < olderThan).slice(0, limit);
  }
}

/**
 * In-memory CloudFront. Mirrors the real API's idempotency: the same
 * CallerReference with the same paths returns the existing invalidation;
 * the same reference with different paths fails with
 * InvalidationBatchAlreadyExists.
 */
export function fakeCloudFront() {
  const invalidations = new Map<string, { id: string; paths: string[]; status: string }>();
  const byId = new Map<string, { id: string; paths: string[]; status: string }>();
  const calls: { command: string; input: Record<string, unknown> }[] = [];
  const failures = new Map<string, unknown>();
  let n = 0;
  const client = {
    async send(command: unknown) {
      const name = (command as object).constructor.name;
      const input = (command as { input: Record<string, unknown> }).input;
      calls.push({ command: name, input });
      if (failures.has(name)) throw failures.get(name);
      if (name === "CreateInvalidationCommand") {
        const batch = input.InvalidationBatch as { CallerReference: string; Paths: { Quantity: number; Items: string[] } };
        const existing = invalidations.get(batch.CallerReference);
        if (existing) {
          if (existing.paths.join("|") !== batch.Paths.Items.join("|")) {
            throw Object.assign(new Error("batch exists"), { name: "InvalidationBatchAlreadyExists", $metadata: { httpStatusCode: 409 } });
          }
          return { Invalidation: { Id: existing.id, Status: existing.status } };
        }
        n += 1;
        const inv = { id: `I${String(n).padStart(12, "0")}`, paths: [...batch.Paths.Items], status: "InProgress" };
        invalidations.set(batch.CallerReference, inv);
        byId.set(inv.id, inv);
        return { Location: `https://cloudfront.amazonaws.com/inv/${inv.id}`, Invalidation: { Id: inv.id, Status: inv.status } };
      }
      if (name === "GetInvalidationCommand") {
        const inv = byId.get(input.Id as string);
        if (!inv) throw Object.assign(new Error("no such invalidation"), { name: "NoSuchInvalidation", $metadata: { httpStatusCode: 404 } });
        return { Invalidation: { Id: inv.id, Status: inv.status } };
      }
      throw new Error(`fake CloudFront does not support ${name}`);
    },
  };
  const complete = (id: string) => { const inv = byId.get(id); if (inv) inv.status = "Completed"; };
  return { client, invalidations, calls, failures, complete };
}

export const accessDenied = (action: string) =>
  Object.assign(new Error(`User: arn:aws:iam::123456789012:user/test is not authorized to perform: ${action}`), {
    name: "AccessDenied",
    $metadata: { httpStatusCode: 403 },
  });
