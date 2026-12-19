import sharp, { type Metadata, type OutputInfo } from "sharp";
import type { StorageConfig } from "./config.ts";
import { sharpSemaphore } from "./concurrency.ts";
import { StorageError } from "./errors.ts";
import { assertContentMatches, detectImageType, SNIFF_BYTES, type AllowedImageType } from "./validation.ts";

/** Hard limit on animated GIF/WebP/AVIF frame counts to prevent decompression bombs. */
export const MAX_IMAGE_FRAMES = 100;

export type MediaFolder = "articles" | "authors" | "categories" | "brand" | "uploads";
export type EncodingPreference = "auto" | "visually_lossless" | "lossless";
export type EncodingMode = "visually_lossless" | "lossless";

export interface ProcessImageOptions {
  declaredContentType: AllowedImageType;
  folder?: MediaFolder;
  encodingPreference?: EncodingPreference;
}

export interface ProcessedImageResult {
  bytes: Uint8Array;
  byteSize: number;
  width: number;
  height: number;
  contentType: "image/avif";
  thumbnailBytes: Uint8Array;
  thumbnailByteSize: number;
  thumbnailWidth: number;
  thumbnailHeight: number;
  originalContentType: AllowedImageType;
  originalByteSize: number;
  encodingMode: EncodingMode;
}

function matchesSharpFormat(meta: Metadata, expected: AllowedImageType): boolean {
  switch (expected) {
    case "image/jpeg":
      return meta.format === "jpeg";
    case "image/png":
      return meta.format === "png";
    case "image/webp":
      return meta.format === "webp";
    case "image/gif":
      return meta.format === "gif";
    case "image/avif":
      return meta.format === "heif" && (meta.compression === "av1" || meta.mediaType === "image/avif");
  }
}

async function verifyGeneratedAvif(
  avifBytes: Uint8Array,
  maxBytes: number,
  maxPixels: number,
  label: string
): Promise<{ width: number; height: number }> {
  if (avifBytes.byteLength === 0) {
    throw new StorageError("INVALID_FILE", `Generated ${label} AVIF image is empty.`);
  }
  if (avifBytes.byteLength > maxBytes) {
    throw new StorageError("TOO_LARGE", `Processed ${label} AVIF exceeds the upload size limit.`);
  }
  if (detectImageType(avifBytes.subarray(0, SNIFF_BYTES)) !== "image/avif") {
    throw new StorageError("INVALID_FILE", `Generated ${label} output failed AVIF signature verification.`);
  }

  try {
    const verifier = sharp(avifBytes, { failOn: "error", limitInputPixels: maxPixels });
    const meta = await verifier.metadata();
    if (!matchesSharpFormat(meta, "image/avif")) {
      throw new StorageError("INVALID_FILE", `Generated ${label} output is not a valid AVIF container.`);
    }
    const decoded = await verifier.raw().toBuffer({ resolveWithObject: true });
    if (decoded.info.width < 1 || decoded.info.height < 1 || decoded.data.byteLength === 0) {
      throw new StorageError("INVALID_FILE", `Generated ${label} AVIF has invalid decoded dimensions.`);
    }
    return { width: decoded.info.width, height: decoded.info.height };
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError("INVALID_FILE", `Generated ${label} AVIF failed decode verification.`, { cause: error });
  }
}

/**
 * Decodes, validates, auto-orients, optimizes to AVIF, generates a thumbnail,
 * and verifies the generated AVIF buffers before S3 upload.
 *
 * Quality policy:
 * - Never uses aggressive low-quality compression.
 * - Uses lossless AVIF for brand assets, transparent graphics/logos, explicit
 *   lossless requests, and opaque non-JPEG graphics when lossless does not bloat
 *   beyond the source file size.
 * - Uses visually lossless AVIF (quality 82 for JPEG photos, quality 86 with
 *   4:4:4 chroma subsampling for crisp screenshots/diagrams) otherwise. Lossy
 *   AVIF is visually lossless, not mathematically zero-loss.
 */
export async function processUploadedImage(
  inputBytes: Uint8Array,
  options: ProcessImageOptions,
  config: Pick<StorageConfig, "maxUploadBytes" | "maxDimension" | "maxPixels" | "thumbnailWidth">
): Promise<ProcessedImageResult> {
  if (inputBytes.byteLength === 0) {
    throw new StorageError("INVALID_FILE", "Image file is empty.");
  }
  if (inputBytes.byteLength > config.maxUploadBytes) {
    throw new StorageError("TOO_LARGE", `File is too large. The limit is ${Math.floor(config.maxUploadBytes / (1024 * 1024))} MB.`);
  }

  assertContentMatches(inputBytes.subarray(0, SNIFF_BYTES), options.declaredContentType);

  return sharpSemaphore.run(async () => {
  let sourceMeta: Metadata;
  try {
    const inspector = sharp(inputBytes, { failOn: "error", limitInputPixels: config.maxPixels, pages: 1 });
    sourceMeta = await inspector.metadata();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes("pixel limit")) {
      throw new StorageError("TOO_LARGE", "Image pixel count exceeds the maximum allowed limit.", { cause: error });
    }
    throw new StorageError("INVALID_FILE", "The image file is corrupted or unreadable.", { cause: error });
  }

  if (!matchesSharpFormat(sourceMeta, options.declaredContentType)) {
    throw new StorageError("TYPE_MISMATCH", "Decoded image container does not match the declared image type.");
  }

  const pageCount = sourceMeta.pages ?? 1;
  if (pageCount > MAX_IMAGE_FRAMES) {
    throw new StorageError(
      "TOO_LARGE",
      `Animated image frame count (${pageCount}) exceeds the ${MAX_IMAGE_FRAMES}-frame limit.`
    );
  }

  const rawWidth = sourceMeta.width ?? 0;
  const rawHeight = sourceMeta.pageHeight ?? sourceMeta.height ?? 0;
  if (rawWidth < 1 || rawHeight < 1) {
    throw new StorageError("INVALID_FILE", "Image has invalid zero dimensions.");
  }
  if (rawWidth > config.maxDimension || rawHeight > config.maxDimension) {
    throw new StorageError(
      "TOO_LARGE",
      `Image dimensions (${rawWidth}×${rawHeight}) exceed the ${config.maxDimension}px limit.`
    );
  }
  if (rawWidth * rawHeight > config.maxPixels) {
    throw new StorageError("TOO_LARGE", "Image pixel count exceeds the maximum allowed limit.");
  }

  // Fully decode pixels (first frame only for animated GIF/WebP/AVIF), apply
  // EXIF orientation, and normalize to web sRGB in one pass (strips private
  // EXIF/XMP/GPS metadata and catches truncated/corrupted payloads).
  let orientedRaw: Buffer;
  let orientedInfo: OutputInfo;
  try {
    const decoded = await sharp(inputBytes, {
      failOn: "error",
      limitInputPixels: config.maxPixels,
      pages: 1,
    })
      .rotate()
      .toColourspace("srgb")
      .raw()
      .toBuffer({ resolveWithObject: true });
    orientedRaw = decoded.data;
    orientedInfo = decoded.info;
    if (orientedInfo.width < 1 || orientedInfo.height < 1 || orientedRaw.byteLength === 0) {
      throw new StorageError("INVALID_FILE", "Decoded image buffer is empty.");
    }
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError("INVALID_FILE", "The image file is corrupted or truncated and cannot be decoded.", { cause: error });
  }

  const rawOptions = {
    raw: {
      width: orientedInfo.width,
      height: orientedInfo.height,
      channels: orientedInfo.channels as 1 | 2 | 3 | 4,
    },
  };

  const preference: EncodingPreference = options.encodingPreference ?? "auto";
  const folder: MediaFolder = options.folder ?? "uploads";
  const hasAlpha = Boolean(sourceMeta.hasAlpha);
  const maxEdge = Math.max(orientedInfo.width, orientedInfo.height);

  let mainAvifBuffer: Buffer;
  let encodingMode: EncodingMode;

  if (preference === "lossless" || folder === "brand" || (preference === "auto" && hasAlpha)) {
    mainAvifBuffer = await sharp(orientedRaw, rawOptions)
      .avif({ lossless: true, effort: 5 })
      .toBuffer();
    encodingMode = "lossless";
  } else if (preference === "auto" && options.declaredContentType !== "image/jpeg" && maxEdge <= 1600) {
    const losslessCandidate = await sharp(orientedRaw, rawOptions)
      .avif({ lossless: true, effort: 4 })
      .toBuffer();
    if (losslessCandidate.byteLength <= inputBytes.byteLength) {
      mainAvifBuffer = losslessCandidate;
      encodingMode = "lossless";
    } else {
      mainAvifBuffer = await sharp(orientedRaw, rawOptions)
        .avif({ quality: 86, effort: 5, chromaSubsampling: "4:4:4" })
        .toBuffer();
      encodingMode = "visually_lossless";
    }
  } else if (options.declaredContentType === "image/jpeg") {
    mainAvifBuffer = await sharp(orientedRaw, rawOptions)
      .avif({ quality: 82, effort: 5, chromaSubsampling: "4:2:0" })
      .toBuffer();
    encodingMode = "visually_lossless";
  } else {
    mainAvifBuffer = await sharp(orientedRaw, rawOptions)
      .avif({ quality: 86, effort: 5, chromaSubsampling: "4:4:4" })
      .toBuffer();
    encodingMode = "visually_lossless";
  }

  const mainBytes = new Uint8Array(mainAvifBuffer);
  const mainDimensions = await verifyGeneratedAvif(
    mainBytes,
    config.maxUploadBytes,
    config.maxPixels,
    "main"
  );

  // Generate thumbnail AVIF (never upscaling smaller images).
  const thumbPipeline = sharp(orientedRaw, rawOptions).resize({
    width: config.thumbnailWidth,
    height: config.thumbnailWidth,
    fit: "inside",
    withoutEnlargement: true,
  });
  const thumbBuffer =
    encodingMode === "lossless"
      ? await thumbPipeline.avif({ lossless: true, effort: 4 }).toBuffer()
      : await thumbPipeline.avif({ quality: 80, effort: 4, chromaSubsampling: "4:2:0" }).toBuffer();

  const thumbBytes = new Uint8Array(thumbBuffer);
  const thumbDimensions = await verifyGeneratedAvif(
    thumbBytes,
    config.maxUploadBytes,
    config.maxPixels,
    "thumbnail"
  );

  return {
    bytes: mainBytes,
    byteSize: mainBytes.byteLength,
    width: mainDimensions.width,
    height: mainDimensions.height,
    contentType: "image/avif",
    thumbnailBytes: thumbBytes,
    thumbnailByteSize: thumbBytes.byteLength,
    thumbnailWidth: thumbDimensions.width,
    thumbnailHeight: thumbDimensions.height,
    originalContentType: options.declaredContentType,
    originalByteSize: inputBytes.byteLength,
    encodingMode,
  };
  });
}
