import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export type DevConfig = {
  localApiStatus: boolean;
  localApiKey: string;
  localApiPort: number;
};

type Response = {
  apiKey: string;
  port: number;
};

export function parseDevConfig(jsonText: string): DevConfig {
  const parsed: unknown = JSON.parse(jsonText);
  if (parsed === null || typeof parsed !== 'object') {
    throw new Error('Invalid dev config');
  }

  const obj = parsed as Record<string, unknown>;

  return {
    localApiStatus: typeof obj.localApiStatus === 'boolean' ? obj.localApiStatus : false,
    localApiKey: typeof obj.localApiKey === 'string' ? obj.localApiKey : '',
    localApiPort: typeof obj.localApiPort === 'number' ? obj.localApiPort : 56789,
  };
}

export async function readDevConfigFile(
  configPath = path.join(os.homedir(), '.0detect', 'config.json'),
): Promise<DevConfig> {
  try {
    const text = await readFile(configPath, 'utf8');
    return parseDevConfig(text);
  } catch {
    throw new Error(`Unable to parse dev config file: ${configPath}`);
  }
}

export async function resolveFromDevConfig(): Promise<Response> {
  const cfg = await readDevConfigFile();
  if (!cfg) {
    throw new Error('No dev config provided');
  }

  return { apiKey: cfg.localApiKey, port: cfg.localApiPort };
}
