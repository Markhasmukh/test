import "server-only";

const BASE_URL = process.env.BACKEND_API_URL ?? "http://127.0.0.1:3001";

/**
 * How long a page waits for the backend before giving up, in ms. Without a
 * limit a slow or stuck backend makes every page hang until the browser
 * gives up; with it the page fails fast and shows the error page instead.
 */
const TIMEOUT_MS = Math.max(1000, Number.parseInt(process.env.BACKEND_TIMEOUT_MS ?? "8000", 10) || 8000);

async function request(path: string): Promise<Response> {
  try {
    return await fetch(new URL(path, BASE_URL), {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new Error(`Backend request timed out after ${TIMEOUT_MS} ms: ${path}`);
    }
    throw new Error(`Backend unreachable (${BASE_URL}): ${path}`, { cause: error });
  }
}

export async function backendGet<T>(path: string): Promise<T> {
  const response = await request(path);
  if (!response.ok) {
    throw new Error(`Backend request failed (${response.status}): ${path}`);
  }
  return response.json() as Promise<T>;
}

export async function backendGetOptional<T>(path: string): Promise<T | null> {
  const response = await request(path);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Backend request failed (${response.status}): ${path}`);
  }
  return response.json() as Promise<T>;
}
