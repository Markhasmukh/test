import { StorageError } from "./errors.ts";

/*
 * Bounded concurrency limiter for uploads and Sharp pixel processing.
 * Prevents concurrent large images from exhausting server RAM (each decoded
 * 50 MP RGBA image occupies ~200 MB in memory).
 */

export const MAX_CONCURRENT_UPLOADS = 4;
export const MAX_QUEUED_UPLOADS = 4;
export const MAX_CONCURRENT_SHARP = 2;
export const MAX_QUEUED_SHARP = 4;

export interface Semaphore {
  run<T>(fn: () => Promise<T>): Promise<T>;
  stats(): { active: number; queued: number; maxConcurrent: number; maxQueued: number };
}

export function createSemaphore(
  maxConcurrent: number,
  maxQueued: number,
  busyMessage = "Media processing is busy. Please try again shortly."
): Semaphore {
  let active = 0;
  const waiters: Array<() => void> = [];

  async function acquire(): Promise<void> {
    if (active < maxConcurrent) {
      active += 1;
      return;
    }
    if (waiters.length >= maxQueued) {
      throw new StorageError("UPSTREAM", busyMessage);
    }
    await new Promise<void>((resolve) => {
      waiters.push(() => {
        active += 1;
        resolve();
      });
    });
  }

  function release(): void {
    active -= 1;
    const next = waiters.shift();
    if (next) next();
  }

  return {
    async run<T>(fn: () => Promise<T>): Promise<T> {
      await acquire();
      try {
        return await fn();
      } finally {
        release();
      }
    },
    stats: () => ({ active, queued: waiters.length, maxConcurrent, maxQueued }),
  };
}

export const uploadSemaphore = createSemaphore(
  MAX_CONCURRENT_UPLOADS,
  MAX_QUEUED_UPLOADS,
  "Too many uploads are in progress. Please retry in a moment."
);

export const sharpSemaphore = createSemaphore(
  MAX_CONCURRENT_SHARP,
  MAX_QUEUED_SHARP,
  "Image processor is busy. Please retry in a moment."
);
