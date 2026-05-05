import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pathProfile, pathProfileOsCreate, pathProxy, pathTag, runApiRequest } from './api.js';
import { parseOdetectDevConfig } from './odetect-dev-config.js';

describe('path helpers', () => {
  it('encodes path segments', () => {
    assert.equal(pathProfile('p/q'), '/profile/p%2Fq');
    assert.equal(pathProfileOsCreate('windows'), '/profile/windows/create');
    assert.equal(pathProxy('id-1'), '/proxy/id-1');
    assert.equal(pathTag('tag id'), '/tag/tag%20id');
  });
});

describe('runApiRequest', () => {
  it('prefixes path when missing leading slash', async () => {
    const calls: Array<{ url: string }> = [];
    const fetchFn: typeof fetch = async (url) => {
      calls.push({ url: url.toString() });
      return new Response('{}', { status: 200 });
    };
    await runApiRequest(fetchFn, 'http://h', '', 'GET', 'info');
    assert.equal(calls[0].url, 'http://h/info');
  });

  it('sends x-api-key when key present and withApiKey true', async () => {
    const calls: Array<{ init?: RequestInit }> = [];
    const fetchFn: typeof fetch = async (_url, init) => {
      calls.push({ init });
      return new Response('{}', { status: 200 });
    };
    await runApiRequest(fetchFn, 'http://h', 'my-key', 'GET', '/x');
    assert.deepEqual(calls[0].init?.headers, {
      Accept: 'application/json',
      'x-api-key': 'my-key',
    });
  });

  it('omits x-api-key when withApiKey is false', async () => {
    const calls: Array<{ init?: RequestInit }> = [];
    const fetchFn: typeof fetch = async (_url, init) => {
      calls.push({ init });
      return new Response('{}', { status: 200 });
    };
    await runApiRequest(fetchFn, 'http://h', 'my-key', 'GET', '/x', { withApiKey: false });
    const headers = calls[0].init?.headers as Record<string, string>;
    assert.equal(headers['x-api-key'], undefined);
  });

  it('marks error responses and keeps non-JSON body as string', async () => {
    const fetchFn: typeof fetch = async () => new Response('not json', { status: 502 });
    const out = await runApiRequest(fetchFn, 'http://h', '', 'GET', '/');
    assert.equal(out.isError, true);
    const text = out.content?.[0]?.type === 'text' ? out.content[0].text : '';
    assert.deepEqual(JSON.parse(text), {
      ok: false,
      status: 502,
      body: 'not json',
    });
  });

  it('JSON-serializes request body and sets content-type', async () => {
    const calls: Array<{ init?: RequestInit }> = [];
    const fetchFn: typeof fetch = async (_url, init) => {
      calls.push({ init });
      return new Response('{}', { status: 200 });
    };
    await runApiRequest(fetchFn, 'http://h', '', 'POST', '/proxy', {
      body: { email: 'a', password: 'b' },
    });
    assert.equal(calls[0].init?.method, 'POST');
    assert.equal(calls[0].init?.body, JSON.stringify({ email: 'a', password: 'b' }));
    assert.deepEqual(calls[0].init?.headers, {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    });
  });
});

describe('parseOdetectDevConfig', () => {
  it('extracts localApiStatus/localApiKey when present', () => {
    const result = parseOdetectDevConfig('{"localApiStatus":true,"localApiKey":"CaC6Le"}');
    console.log({ result });
    assert.deepEqual(result, { localApiStatus: true, localApiKey: 'CaC6Le' });
  });

  it('returns empty object for non-object JSON', () => {
    assert.deepEqual(parseOdetectDevConfig('null'), {});
    assert.deepEqual(parseOdetectDevConfig('"x"'), {});
  });

  it('ignores wrong types', () => {
    assert.deepEqual(parseOdetectDevConfig('{"localApiStatus":"yes","localApiKey":123}'), {});
  });
});
