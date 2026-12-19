import { StorageError } from "./errors.ts";

/*
 * Which images we accept. SVG is deliberately excluded: it can carry
 * scripts, so serving a user-supplied SVG is an XSS risk.
 */
export const ALLOWED_IMAGE_TYPES = {
  "image/jpeg": { extension: "jpg", fileExtensions: ["jpg", "jpeg"] },
  "image/png": { extension: "png", fileExtensions: ["png"] },
  "image/webp": { extension: "webp", fileExtensions: ["webp"] },
  "image/avif": { extension: "avif", fileExtensions: ["avif"] },
  "image/gif": { extension: "gif", fileExtensions: ["gif"] },
} as const;

export type AllowedImageType = keyof typeof ALLOWED_IMAGE_TYPES;

/** Bytes needed by detectImageType. */
export const SNIFF_BYTES = 32;

export function isAllowedImageType(value: string): value is AllowedImageType {
  return Object.prototype.hasOwnProperty.call(ALLOWED_IMAGE_TYPES, value);
}

/** Lower-cases and drops parameters: "Image/JPEG; charset=x" -> "image/jpeg". */
export function normalizeContentType(value: string): string {
  return value.split(";")[0]!.trim().toLowerCase();
}

/**
 * Cleans a client filename for display/audit only. The result is NEVER used
 * in an object key.
 */
export function sanitizeFilename(name: string | undefined | null): string | null {
  if (!name) return null;
  const base = name.split(/[\\/]/).pop() ?? "";
  // Drop control characters and anything outside a conservative set.
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[^\p{L}\p{N} ._()-]/gu, "_").trim();
  if (!cleaned || cleaned === "." || cleaned === "..") return null;
  return cleaned.slice(0, 255);
}

function fileExtension(name: string): string | null {
  const match = /\.([A-Za-z0-9]{1,10})$/.exec(name);
  return match ? match[1]!.toLowerCase() : null;
}

export interface UploadDescriptor {
  filename?: string | null;
  contentType: string;
  size: number;
}

export interface ValidatedUpload {
  contentType: AllowedImageType;
  size: number;
  filename: string | null;
}

/**
 * Checks what the client SAYS it will upload: type, size, filename extension.
 * The actual bytes are checked later with detectImageType.
 */
export function validateUploadDescriptor(input: UploadDescriptor, maxBytes: number): ValidatedUpload {
  const contentType = normalizeContentType(input.contentType ?? "");
  if (!isAllowedImageType(contentType)) {
    throw new StorageError("UNSUPPORTED_TYPE", `Only ${Object.keys(ALLOWED_IMAGE_TYPES).join(", ")} images are allowed.`);
  }
  if (!Number.isSafeInteger(input.size) || input.size <= 0) {
    throw new StorageError("INVALID_FILE", "File size must be a positive whole number of bytes.");
  }
  if (input.size > maxBytes) {
    throw new StorageError("TOO_LARGE", `File is too large. The limit is ${Math.floor(maxBytes / (1024 * 1024))} MB.`);
  }
  const filename = sanitizeFilename(input.filename);
  if (filename) {
    const ext = fileExtension(filename);
    const allowed: readonly string[] = ALLOWED_IMAGE_TYPES[contentType].fileExtensions;
    if (ext && !allowed.includes(ext)) {
      throw new StorageError("TYPE_MISMATCH", `The file extension .${ext} does not match ${contentType}.`);
    }
  }
  return { contentType, size: input.size, filename };
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, i) => bytes[offset + i] === byte);
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.subarray(start, end));
}

/**
 * Detects the real image type from the first bytes ("magic numbers"), so a
 * renamed .exe or HTML file can't pass as an image.
 */
export function detectImageType(bytes: Uint8Array): AllowedImageType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (bytes.length >= 6 && (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a")) return "image/gif";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "image/webp";
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === "ftyp") {
    const brand = ascii(bytes, 8, 12);
    if (brand === "avif" || brand === "avis") return "image/avif";
    if (brand === "mif1" || brand === "msf1") {
      // Check compatible brands inside the ISO-BMFF ftyp box.
      const boxSize = Math.min(bytes.length, ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0);
      for (let pos = 16; pos + 4 <= boxSize; pos += 4) {
        const compat = ascii(bytes, pos, pos + 4);
        if (compat === "avif" || compat === "avis") return "image/avif";
      }
    }
  }
  return null;
}

/** Throws unless the bytes really are the declared image type. */
export function assertContentMatches(bytes: Uint8Array, declared: AllowedImageType): void {
  const detected = detectImageType(bytes);
  if (!detected) throw new StorageError("TYPE_MISMATCH", "The file is not a supported image.");
  if (detected !== declared) {
    throw new StorageError("TYPE_MISMATCH", `The file is ${detected}, not ${declared} as declared.`);
  }
}
