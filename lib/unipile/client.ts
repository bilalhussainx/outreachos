// Thin Unipile API wrapper. The base URL is the account-specific DSN
// (e.g. https://api40.unipile.com:17038) — set UNIPILE_API_URL accordingly.
const BASE = process.env.UNIPILE_API_URL!;
const KEY = process.env.UNIPILE_API_KEY!;

function headers(extra?: Record<string, string>) {
  return {
    'X-API-KEY': KEY,
    accept: 'application/json',
    ...extra,
  };
}

export class UnipileError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.name = 'UnipileError';
    this.status = status;
    this.body = body;
  }
}

async function request<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {}
): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    headers: headers({
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      ...(rest.headers as Record<string, string>),
    }),
    body: json ? JSON.stringify(json) : rest.body,
  });

  const text = await res.text();
  let parsed: unknown = text;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    /* leave as text */
  }

  if (!res.ok) {
    const msg =
      (parsed as { title?: string; detail?: string })?.title ||
      (parsed as { detail?: string })?.detail ||
      `Unipile ${res.status}`;
    throw new UnipileError(res.status, parsed, msg);
  }
  return parsed as T;
}

export const unipile = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, json?: unknown) =>
    request<T>(path, { method: 'POST', json }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  baseUrl: BASE,
};
