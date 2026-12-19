import type { Pool } from "pg";
import type { EncodingMode, MediaFolder } from "./image-processor.ts";
import type { AllowedImageType } from "./validation.ts";

/*
 * PostgreSQL access for the media_assets table (migrations 008 + 009).
 * Only object keys and metadata are stored, never image bytes or Base64.
 */

export type MediaStatus = "pending" | "ready" | "failed" | "deleted";

export interface MediaAsset {
  id: string;
  objectKey: string;
  thumbnailKey: string | null;
  originalFilename: string | null;
  contentType: AllowedImageType;
  byteSize: number;
  thumbnailByteSize: number | null;
  width: number | null;
  height: number | null;
  originalContentType: AllowedImageType | null;
  originalByteSize: number | null;
  encodingMode: EncodingMode | "passthrough" | null;
  altText: string;
  caption: string;
  folder: MediaFolder;
  uploadedBy: string;
  status: MediaStatus;
  createdAt: Date;
  uploadedAt: Date | null;
  deletedAt: Date | null;
}

export interface NewMediaAsset {
  objectKey: string;
  thumbnailKey?: string | null;
  originalFilename: string | null;
  contentType: AllowedImageType;
  byteSize: number;
  thumbnailByteSize?: number | null;
  width?: number | null;
  height?: number | null;
  originalContentType?: AllowedImageType | null;
  originalByteSize?: number | null;
  encodingMode?: EncodingMode | "passthrough" | null;
  altText?: string;
  caption?: string;
  folder?: MediaFolder;
  uploadedBy?: string;
  status: "pending" | "ready";
}

export interface ListMediaOptions {
  search?: string;
  contentType?: AllowedImageType;
  folder?: MediaFolder;
  limit?: number;
  offset?: number;
}

export interface UpdateMediaMetadataInput {
  altText?: string;
  caption?: string;
  folder?: MediaFolder;
}

export interface MarkReadyMetadata {
  objectKey: string;
  thumbnailKey: string;
  contentType: AllowedImageType;
  byteSize: number;
  thumbnailByteSize: number;
  width: number;
  height: number;
  originalContentType: AllowedImageType;
  originalByteSize: number;
  encodingMode: EncodingMode;
}

/** What the media service needs from storage of records; lets tests use an in-memory fake. */
export interface MediaRepository {
  insert(asset: NewMediaAsset): Promise<MediaAsset>;
  findById(id: string): Promise<MediaAsset | null>;
  listReady(options?: ListMediaOptions): Promise<MediaAsset[]>;
  updateMetadata(id: string, patch: UpdateMediaMetadataInput): Promise<MediaAsset | null>;
  /** Moves pending -> ready (optionally persisting AVIF optimization metadata). Returns null if the row wasn't pending. */
  markReady(id: string, optimized?: MarkReadyMetadata): Promise<MediaAsset | null>;
  markFailed(id: string): Promise<void>;
  /** Moves ready/pending/failed -> deleted. Returns null if already deleted or missing. */
  markDeleted(id: string): Promise<MediaAsset | null>;
  findStalePending(olderThan: Date, limit: number): Promise<MediaAsset[]>;
}

const COLUMNS = `id, object_key, thumbnail_key, original_filename, content_type, byte_size,
  thumbnail_byte_size, width, height, original_content_type, original_byte_size, encoding_mode,
  alt_text, caption, folder, uploaded_by, status, created_at, uploaded_at, deleted_at`;

interface Row {
  id: string;
  object_key: string;
  thumbnail_key: string | null;
  original_filename: string | null;
  content_type: AllowedImageType;
  byte_size: string | number;
  thumbnail_byte_size: string | number | null;
  width: number | null;
  height: number | null;
  original_content_type: AllowedImageType | null;
  original_byte_size: string | number | null;
  encoding_mode: EncodingMode | "passthrough" | null;
  alt_text: string;
  caption: string;
  folder: MediaFolder;
  uploaded_by: string;
  status: MediaStatus;
  created_at: Date;
  uploaded_at: Date | null;
  deleted_at: Date | null;
}

function toAsset(row: Row): MediaAsset {
  return {
    id: row.id,
    objectKey: row.object_key,
    thumbnailKey: row.thumbnail_key,
    originalFilename: row.original_filename,
    contentType: row.content_type,
    byteSize: Number(row.byte_size),
    thumbnailByteSize: row.thumbnail_byte_size !== null ? Number(row.thumbnail_byte_size) : null,
    width: row.width,
    height: row.height,
    originalContentType: row.original_content_type,
    originalByteSize: row.original_byte_size !== null ? Number(row.original_byte_size) : null,
    encodingMode: row.encoding_mode,
    altText: row.alt_text ?? "",
    caption: row.caption ?? "",
    folder: row.folder ?? "uploads",
    uploadedBy: row.uploaded_by ?? "Editorial Studio",
    status: row.status,
    createdAt: row.created_at,
    uploadedAt: row.uploaded_at,
    deletedAt: row.deleted_at,
  };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export class PgMediaRepository implements MediaRepository {
  private readonly getPool: () => Pool;

  constructor(getPool: () => Pool) {
    this.getPool = getPool;
  }

  async insert(asset: NewMediaAsset): Promise<MediaAsset> {
    const { rows } = await this.getPool().query<Row>(
      `INSERT INTO media_assets (
        object_key, thumbnail_key, original_filename, content_type, byte_size,
        thumbnail_byte_size, width, height, original_content_type, original_byte_size,
        encoding_mode, alt_text, caption, folder, uploaded_by, status, uploaded_at
      )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, CASE WHEN $16 = 'ready' THEN now() END)
       RETURNING ${COLUMNS}`,
      [
        asset.objectKey,
        asset.thumbnailKey ?? null,
        asset.originalFilename,
        asset.contentType,
        asset.byteSize,
        asset.thumbnailByteSize ?? null,
        asset.width ?? null,
        asset.height ?? null,
        asset.originalContentType ?? null,
        asset.originalByteSize ?? null,
        asset.encodingMode ?? null,
        asset.altText ?? "",
        asset.caption ?? "",
        asset.folder ?? "uploads",
        asset.uploadedBy ?? "Editorial Studio",
        asset.status,
      ]
    );
    return toAsset(rows[0]!);
  }

  async findById(id: string): Promise<MediaAsset | null> {
    if (!isUuid(id)) return null;
    const { rows } = await this.getPool().query<Row>(`SELECT ${COLUMNS} FROM media_assets WHERE id = $1`, [id]);
    return rows[0] ? toAsset(rows[0]) : null;
  }

  async listReady(options: ListMediaOptions = {}): Promise<MediaAsset[]> {
    const limit = Math.min(Math.max(Math.trunc(options.limit ?? 100), 1), 200);
    const offset = Math.max(Math.trunc(options.offset ?? 0), 0);
    const filters = ["status = 'ready'"];
    const values: unknown[] = [];

    if (options.contentType) {
      values.push(options.contentType);
      filters.push(`content_type = $${values.length}`);
    }
    if (options.folder) {
      values.push(options.folder);
      filters.push(`folder = $${values.length}`);
    }
    const q = (options.search ?? "").trim();
    if (q) {
      values.push(`%${q.replace(/[%_\\]/g, "\\$&")}%`);
      filters.push(`(coalesce(original_filename, '') ILIKE $${values.length} ESCAPE '\\' OR alt_text ILIKE $${values.length} ESCAPE '\\' OR caption ILIKE $${values.length} ESCAPE '\\')`);
    }
    values.push(limit, offset);
    const { rows } = await this.getPool().query<Row>(
      `SELECT ${COLUMNS} FROM media_assets WHERE ${filters.join(" AND ")} ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );
    return rows.map(toAsset);
  }

  async updateMetadata(id: string, patch: UpdateMediaMetadataInput): Promise<MediaAsset | null> {
    if (!isUuid(id)) return null;
    const sets: string[] = [];
    const values: unknown[] = [];
    if (patch.altText !== undefined) {
      values.push(patch.altText);
      sets.push(`alt_text = $${values.length}`);
    }
    if (patch.caption !== undefined) {
      values.push(patch.caption);
      sets.push(`caption = $${values.length}`);
    }
    if (patch.folder !== undefined) {
      values.push(patch.folder);
      sets.push(`folder = $${values.length}`);
    }
    if (!sets.length) {
      const existing = await this.findById(id);
      return existing && existing.status === "ready" ? existing : null;
    }
    values.push(id);
    const { rows } = await this.getPool().query<Row>(
      `UPDATE media_assets SET ${sets.join(", ")} WHERE id = $${values.length} AND status = 'ready' RETURNING ${COLUMNS}`,
      values
    );
    return rows[0] ? toAsset(rows[0]) : null;
  }

  async markReady(id: string, optimized?: MarkReadyMetadata): Promise<MediaAsset | null> {
    if (!optimized) {
      const { rows } = await this.getPool().query<Row>(
        `UPDATE media_assets SET status = 'ready', uploaded_at = now() WHERE id = $1 AND status = 'pending' RETURNING ${COLUMNS}`,
        [id]
      );
      return rows[0] ? toAsset(rows[0]) : null;
    }
    const { rows } = await this.getPool().query<Row>(
      `UPDATE media_assets
       SET status = 'ready',
           uploaded_at = now(),
           object_key = $2,
           thumbnail_key = $3,
           content_type = $4,
           byte_size = $5,
           thumbnail_byte_size = $6,
           width = $7,
           height = $8,
           original_content_type = $9,
           original_byte_size = $10,
           encoding_mode = $11
       WHERE id = $1 AND status = 'pending'
       RETURNING ${COLUMNS}`,
      [
        id,
        optimized.objectKey,
        optimized.thumbnailKey,
        optimized.contentType,
        optimized.byteSize,
        optimized.thumbnailByteSize,
        optimized.width,
        optimized.height,
        optimized.originalContentType,
        optimized.originalByteSize,
        optimized.encodingMode,
      ]
    );
    return rows[0] ? toAsset(rows[0]) : null;
  }

  async markFailed(id: string): Promise<void> {
    await this.getPool().query(`UPDATE media_assets SET status = 'failed' WHERE id = $1 AND status = 'pending'`, [id]);
  }

  async markDeleted(id: string): Promise<MediaAsset | null> {
    const { rows } = await this.getPool().query<Row>(
      `UPDATE media_assets SET status = 'deleted', deleted_at = now() WHERE id = $1 AND status <> 'deleted' RETURNING ${COLUMNS}`,
      [id]
    );
    return rows[0] ? toAsset(rows[0]) : null;
  }

  async findStalePending(olderThan: Date, limit: number): Promise<MediaAsset[]> {
    const { rows } = await this.getPool().query<Row>(
      `SELECT ${COLUMNS} FROM media_assets WHERE status = 'pending' AND created_at < $1 ORDER BY created_at LIMIT $2`,
      [olderThan, limit]
    );
    return rows.map(toAsset);
  }
}
