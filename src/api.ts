import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export type ApiRequestOpts = {
  body?: unknown;
  withApiKey?: boolean;
};

export const pathProfile = (id: string): string => `/profile/${encodeURIComponent(id)}`;
export const pathProfileOsCreate = (os: string): string =>
  `/profile/${encodeURIComponent(os)}/create`;
export const pathProxy = (id: string): string => `/proxy/${encodeURIComponent(id)}`;
export const pathTag = (id: string): string => `/tag/${encodeURIComponent(id)}`;

export const runApiRequest = async (
  fetchFn: typeof fetch,
  baseUrlStr: string,
  apiKeyStr: string,
  method: string,
  path: string,
  opts: ApiRequestOpts = {},
): Promise<CallToolResult> => {
  const { body, withApiKey = true } = opts;
  const url = `${baseUrlStr}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (withApiKey && apiKeyStr) {
    headers['x-api-key'] = apiKeyStr;
  }
  const res = await fetchFn(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  const payload = {
    ok: res.ok,
    status: res.status,
    body: parsed,
  };
  const textOut = JSON.stringify(payload, null, 2);
  if (!res.ok) {
    return {
      isError: true,
      content: [{ type: 'text', text: textOut }],
    };
  }
  return {
    content: [{ type: 'text', text: textOut }],
  };
};
