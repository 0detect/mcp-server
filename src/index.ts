import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import * as z from 'zod/v4';
import {
  pathProfile,
  pathProfileOsCreate,
  pathProxy,
  pathTag,
  runApiRequest,
  type ApiRequestOpts,
} from './api.js';
import { resolveFromDevConfig } from './odetect-dev-config.js';

const start0detectMcpServer = async (): Promise<void> => {
  const host = 'http://localhost';
  const { apiKey, port } = await resolveFromDevConfig();

  const apiRequest = (
    method: string,
    path: string,
    opts: ApiRequestOpts = {},
  ): Promise<CallToolResult> => runApiRequest(fetch, `${host}:${port}`, apiKey, method, path, opts);

  const mcpServer = new McpServer(
    {
      name: '0detect-local-api',
      version: '1.0.0',
    },
    {
      instructions:
        '0detect Local API MCP: drive the locally-running 0detect antidetect browser. Use these tools to manage browser profiles (list, create, start, stop, delete, import cookies, set tags, set proxy), proxies (list, create, verify, delete), and tags (list, create, update, delete), plus health-check and account/subscription info. Connection settings (port and x-api-key) are read automatically from ~/.0detect/config.json; only /health-check is callable without an API key. Keywords: antidetect browser, profile, identity, launch, session, geolocation, cookies, proxy, SOCKS, HTTP proxy, verify proxy, tags, labels, subscription limits, driver. OpenAPI-style routes: /profile, /proxy, /tag, /info, /health-check.',
    },
  );

  mcpServer.registerTool(
    'odetect_health_check',
    {
      description:
        'Health check, ping, liveness: GET /health-check. Confirms the local 0detect API is up. No x-api-key required. Use when troubleshooting connection or before other calls.',
    },
    async (): Promise<CallToolResult> => apiRequest('GET', '/health-check', { withApiKey: false }),
  );

  mcpServer.registerTool(
    'odetect_get_info',
    {
      description:
        'System info, status, quotas: GET /info. Returns limits (profiles, proxies), usage counters, subscription expiry, driver path. Keywords: license, subscription, capacity, environment.',
    },
    async (): Promise<CallToolResult> => apiRequest('GET', '/info'),
  );

  mcpServer.registerTool(
    'odetect_get_profiles',
    {
      description:
        'List all browser profiles: GET /profile. Returns profiles list and pagination (totalCount, skip, limit). Keywords: antidetect profiles, identities, enumerate, browse catalog.',
    },
    async (): Promise<CallToolResult> => apiRequest('GET', '/profile'),
  );

  mcpServer.registerTool(
    'odetect_get_profile',
    {
      description:
        'Get one profile by id: GET /profile/:id. Fetch details (name, tags, status, devTools port, proxy, password flag). Keywords: profile detail, lookup, uuid, fetch profile.',
      inputSchema: {
        id: z.string().describe('Profile id (UUID string from list or create response)'),
      },
    },
    async ({ id }: { id: string }): Promise<CallToolResult> => apiRequest('GET', pathProfile(id)),
  );

  mcpServer.registerTool(
    'odetect_delete_profile',
    {
      description:
        'Delete profile permanently: DELETE /profile/:id. Removes a browser profile. Keywords: remove profile, destroy, drop, uninstall profile.',
      inputSchema: {
        id: z.string().describe('Profile id (UUID) to delete'),
      },
    },
    async ({ id }: { id: string }): Promise<CallToolResult> =>
      apiRequest('DELETE', pathProfile(id)),
  );

  mcpServer.registerTool(
    'odetect_post_profile_create',
    {
      description:
        'Create new browser profile: POST /profile/:os/create. Path segment os is the OS type the API expects (e.g. windows, linux). Optional display name and auth password. Keywords: new profile, add profile, spawn identity.',
      inputSchema: {
        os: z
          .string()
          .describe('OS path segment for create route (e.g. windows, linux — match 0detect API)'),
        name: z.string().optional().describe('Human-readable profile name'),
        authPassword: z
          .string()
          .optional()
          .describe('Profile auth / encryption password if your setup uses it'),
      },
    },
    async ({
      os,
      name,
      authPassword,
    }: {
      os: string;
      name?: string;
      authPassword?: string;
    }): Promise<CallToolResult> =>
      apiRequest('POST', pathProfileOsCreate(os), {
        body: {
          ...(name !== undefined ? { name } : {}),
          ...(authPassword !== undefined ? { authPassword } : {}),
        },
      }),
  );

  mcpServer.registerTool(
    'odetect_post_profile_start',
    {
      description:
        'Start / launch browser profile: POST /profile/:id/start. Boots the profile session. Optional geolocationMode allow|block|user and authPassword. Keywords: run profile, open browser, begin session, activate.',
      inputSchema: {
        id: z.string().describe('Profile id (UUID) to start'),
        geolocationMode: z
          .enum(['allow', 'block', 'user'])
          .optional()
          .describe('Geolocation permission: allow, block, or prompt user'),
        authPassword: z.string().optional().describe('Profile password if required to unlock'),
      },
    },
    async ({
      id,
      geolocationMode,
      authPassword,
    }: {
      id: string;
      geolocationMode?: 'allow' | 'block' | 'user';
      authPassword?: string;
    }): Promise<CallToolResult> =>
      apiRequest('POST', `${pathProfile(id)}/start`, {
        body: {
          ...(geolocationMode !== undefined ? { geolocationMode } : {}),
          ...(authPassword !== undefined ? { authPassword } : {}),
        },
      }),
  );

  mcpServer.registerTool(
    'odetect_post_profile_stop',
    {
      description:
        'Stop running profile: POST /profile/:id/stop. Shuts down the profile browser/session. Keywords: close profile, end session, kill browser profile.',
      inputSchema: {
        id: z.string().describe('Profile id (UUID) to stop'),
      },
    },
    async ({ id }: { id: string }): Promise<CallToolResult> =>
      apiRequest('POST', `${pathProfile(id)}/stop`),
  );

  mcpServer.registerTool(
    'odetect_post_profile_cookies',
    {
      description:
        'Import cookies into profile: POST /profile/:id/cookies. Use for session restore or login state. Keywords: cookies, jar, session import, auth.',
      inputSchema: {
        id: z.string().describe('Target profile id (UUID)'),
        authPassword: z
          .string()
          .optional()
          .describe('Profile password if needed for protected import'),
      },
    },
    async ({ id, authPassword }: { id: string; authPassword?: string }): Promise<CallToolResult> =>
      apiRequest('POST', `${pathProfile(id)}/cookies`, {
        body: authPassword !== undefined ? { authPassword } : {},
      }),
  );

  mcpServer.registerTool(
    'odetect_post_profile_set_tags',
    {
      description:
        'Assign tags to profile: POST /profile/set/tags. Sets tag list on a profile (replace/assign semantics per API). Keywords: labels, categories, organize profiles, tag ids array.',
      inputSchema: {
        profileId: z.string().describe('Profile id (UUID) to tag'),
        tagIds: z.array(z.string()).describe('List of tag id strings to attach to the profile'),
      },
    },
    async ({
      profileId,
      tagIds,
    }: {
      profileId: string;
      tagIds: string[];
    }): Promise<CallToolResult> =>
      apiRequest('POST', '/profile/set/tags', { body: { profileId, tagIds } }),
  );

  mcpServer.registerTool(
    'odetect_post_profile_set_proxy',
    {
      description:
        'Bind proxy to profile: POST /profile/set/proxy. Links a saved proxy entry to a profile. Keywords: attach proxy, route traffic, network, proxy id.',
      inputSchema: {
        profileId: z.string().describe('Profile id (UUID)'),
        proxyId: z.string().describe('Proxy id (UUID from proxy list or create)'),
      },
    },
    async ({
      profileId,
      proxyId,
    }: {
      profileId: string;
      proxyId: string;
    }): Promise<CallToolResult> =>
      apiRequest('POST', '/profile/set/proxy', { body: { profileId, proxyId } }),
  );

  mcpServer.registerTool(
    'odetect_get_proxies',
    {
      description:
        'List all saved proxies: GET /proxy. Returns proxy list and pagination. Keywords: proxies catalog, SOCKS list, HTTP proxies, network endpoints.',
    },
    async (): Promise<CallToolResult> => apiRequest('GET', '/proxy'),
  );

  mcpServer.registerTool(
    'odetect_get_proxy',
    {
      description:
        'Get one proxy by id: GET /proxy/:id. Fetch proxy credentials/metadata (name, protocol, login). Keywords: proxy detail, lookup proxy, uuid.',
      inputSchema: {
        id: z.string().describe('Proxy id (UUID)'),
      },
    },
    async ({ id }: { id: string }): Promise<CallToolResult> => apiRequest('GET', pathProxy(id)),
  );

  mcpServer.registerTool(
    'odetect_post_proxy',
    {
      description:
        'Create / register proxy: POST /proxy. Adds a new proxy entry (API expects email and password per OpenAPI). Keywords: add proxy, new SOCKS, save proxy credentials.',
      inputSchema: {
        email: z
          .string()
          .describe('Login email or username field required by 0detect proxy create API'),
        password: z
          .string()
          .describe('Password or secret field paired with email for proxy create'),
      },
    },
    async ({ email, password }: { email: string; password: string }): Promise<CallToolResult> =>
      apiRequest('POST', '/proxy', { body: { email, password } }),
  );

  mcpServer.registerTool(
    'odetect_delete_proxy',
    {
      description:
        'Delete saved proxy: DELETE /proxy/:id. Removes proxy from library. Keywords: remove proxy, drop endpoint.',
      inputSchema: {
        id: z.string().describe('Proxy id (UUID) to delete'),
      },
    },
    async ({ id }: { id: string }): Promise<CallToolResult> => apiRequest('DELETE', pathProxy(id)),
  );

  mcpServer.registerTool(
    'odetect_post_proxy_verify',
    {
      description:
        'Test / verify proxy works: POST /proxy/:id/verify. Checks connectivity or validity for a saved proxy. Keywords: check proxy, ping proxy, validate, alive test.',
      inputSchema: {
        id: z.string().describe('Proxy id (UUID) to verify'),
      },
    },
    async ({ id }: { id: string }): Promise<CallToolResult> =>
      apiRequest('POST', `${pathProxy(id)}/verify`),
  );

  mcpServer.registerTool(
    'odetect_get_tags',
    {
      description:
        'List all tags: GET /tag. Tags organize profiles (labels with colors). Keywords: labels, categories, tag library, enumerate tags.',
    },
    async (): Promise<CallToolResult> => apiRequest('GET', '/tag'),
  );

  mcpServer.registerTool(
    'odetect_get_tag',
    {
      description:
        'Get one tag by id: GET /tag/:id. Returns tag metadata (title, color, team, user). Keywords: tag detail, lookup label.',
      inputSchema: {
        id: z.string().describe('Tag id (UUID)'),
      },
    },
    async ({ id }: { id: string }): Promise<CallToolResult> => apiRequest('GET', pathTag(id)),
  );

  mcpServer.registerTool(
    'odetect_post_tag',
    {
      description:
        'Create tag / label: POST /tag. New tag for grouping profiles (optional title, color, user, team). Keywords: new label, add category, color hex.',
      inputSchema: {
        title: z.string().optional().describe('Tag display name'),
        color: z.string().optional().describe('Tag color (e.g. hex or preset name)'),
        user: z.string().optional().describe('User scope field if API requires it'),
        team: z.string().optional().describe('Team scope field if API requires it'),
      },
    },
    async (body: {
      title?: string;
      color?: string;
      user?: string;
      team?: string;
    }): Promise<CallToolResult> =>
      apiRequest('POST', '/tag', {
        body: Object.fromEntries(
          Object.entries(body).filter((entry): entry is [string, string] => entry[1] !== undefined),
        ),
      }),
  );

  mcpServer.registerTool(
    'odetect_patch_tag',
    {
      description:
        'Update tag: PATCH /tag/:id. Partial update of title and/or color. Keywords: rename tag, edit label, change color.',
      inputSchema: {
        id: z.string().describe('Tag id (UUID) to update'),
        title: z.string().optional().describe('New tag title'),
        color: z.string().optional().describe('New tag color'),
      },
    },
    async ({
      id,
      title,
      color,
    }: {
      id: string;
      title?: string;
      color?: string;
    }): Promise<CallToolResult> =>
      apiRequest('PATCH', pathTag(id), {
        body: Object.fromEntries(
          Object.entries({ title, color }).filter(
            (entry): entry is [string, string] => entry[1] !== undefined,
          ),
        ),
      }),
  );

  mcpServer.registerTool(
    'odetect_delete_tag',
    {
      description:
        'Delete tag: DELETE /tag/:id. Removes label from system (profiles may lose association per API). Keywords: remove label, destroy tag.',
      inputSchema: {
        id: z.string().describe('Tag id (UUID) to delete'),
      },
    },
    async ({ id }: { id: string }): Promise<CallToolResult> => apiRequest('DELETE', pathTag(id)),
  );

  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);
};

start0detectMcpServer().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
