# 0detect MCP

A [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) server that speaks **stdio** and proxies the **0detect Local HTTP API**. Connect it from Claude Desktop, Cursor, or any MCP-capable client to automate antidetect browser **profiles**, **proxies**, and **tags** on the same machine where 0detect runs.

Default upstream is `http://localhost:56789` (the usual local API / Swagger base).

## How it works

1. Your MCP host launches this process and talks JSON-RPC over **stdin/stdout**.
2. Each MCP **tool** call becomes an HTTP request to the 0detect API (`fetch`).
3. Successful responses and API errors are returned as MCP **text** content: a single JSON document describing `ok`, `status`, and `body` (parsed JSON when possible, otherwise raw text).

`console.log` is redirected to **stderr** so nothing corrupts the stdio MCP stream.

## Prerequisites

- **Node.js** 22+ (uses global `fetch`).
- **0detect** with the local API reachable. Quick check: open `http://localhost:56789/swagger.json` (or `/health-check` in a browser or with `curl`).
- A valid `~/.0detect/config.json` produced by 0detect, containing `localApiPort` and `localApiKey`. The MCP server reads it at startup and uses the key as the `x-api-key` header on every tool request **except** `odetect_health_check`.

## Install

```bash
git clone <repository-url> 0detect-mcp
cd 0detect-mcp
npm install
```

## Run

```bash
npm start
```

Aliases: `npm run mcp`, or directly `npx tsx src/index.ts` from the repo root.

The process is long-lived: the host keeps it open for the whole session.

## MCP tools reference

All tools return text content: pretty-printed JSON of the form:

```json
{
  "ok": true,
  "status": 200,
  "body": {}
}
```

On HTTP failure, `ok` is `false`, `isError` is set on the MCP result, and the same JSON shape is still used for visibility.

| MCP tool                         | HTTP                        | Notes                                                                                                                     |
| -------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `odetect_health_check`           | `GET /health-check`         | No `x-api-key`.                                                                                                           |
| `odetect_get_info`               | `GET /info`                 | Subscription / limits / environment style payload.                                                                        |
| `odetect_get_profiles`           | `GET /profile`              | List profiles.                                                                                                            |
| `odetect_get_profile`            | `GET /profile/:id`          | `id` (UUID).                                                                                                              |
| `odetect_delete_profile`         | `DELETE /profile/:id`       | `id`.                                                                                                                     |
| `odetect_post_profile_create`    | `POST /profile/:os/create`  | `os` (path segment, e.g. `windows`, `linux` — match your OpenAPI); optional `name`, `authPassword`.                       |
| `odetect_post_profile_start`     | `POST /profile/:id/start`   | `id`; optional `geolocationMode`: `allow` \| `block` \| `user`; optional `authPassword`.                                  |
| `odetect_post_profile_stop`      | `POST /profile/:id/stop`    | `id`.                                                                                                                     |
| `odetect_post_profile_cookies`   | `POST /profile/:id/cookies` | `id`; optional `authPassword`. Body is minimal here — for full cookie import shapes, confirm against your `swagger.json`. |
| `odetect_post_profile_set_tags`  | `POST /profile/set/tags`    | `profileId`, `tagIds` (string array).                                                                                     |
| `odetect_post_profile_set_proxy` | `POST /profile/set/proxy`   | `profileId`, `proxyId`.                                                                                                   |
| `odetect_get_proxies`            | `GET /proxy`                | List proxies.                                                                                                             |
| `odetect_get_proxy`              | `GET /proxy/:id`            | `id`.                                                                                                                     |
| `odetect_post_proxy`             | `POST /proxy`               | `email`, `password` (fields expected by the local API).                                                                   |
| `odetect_delete_proxy`           | `DELETE /proxy/:id`         | `id`.                                                                                                                     |
| `odetect_post_proxy_verify`      | `POST /proxy/:id/verify`    | `id`.                                                                                                                     |
| `odetect_get_tags`               | `GET /tag`                  | List tags.                                                                                                                |
| `odetect_get_tag`                | `GET /tag/:id`              | `id`.                                                                                                                     |
| `odetect_post_tag`               | `POST /tag`                 | Optional `title`, `color`, `user`, `team`.                                                                                |
| `odetect_patch_tag`              | `PATCH /tag/:id`            | `id`; optional `title`, `color`.                                                                                          |
| `odetect_delete_tag`             | `DELETE /tag/:id`           | `id`.                                                                                                                     |

The MCP server also sets server **instructions** (metadata for clients) summarizing capabilities; see `start0detectMcpServer` in `src/index.ts` for the exact string.

## MCP client configuration

The host must run **Node** with **tsx** so TypeScript entry `src/index.ts` executes. Typical pattern: `npx tsx /absolute/path/to/0detect-mcp/src/index.ts`.

### Cursor

Add a server block (path depends on where you cloned the repo), for example in Cursor MCP settings:

```json
{
  "mcpServers": {
    "0detect": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/0detect-mcp/src/index.ts"]
    }
  }
}
```

If `npx` is slow or flaky in your setup, use the full path to the `tsx` binary inside this repo’s `node_modules` (after `npm install`) and pass `src/index.ts` as the only script argument.

### Claude Desktop

Same `command` / `args` idea. On macOS, the app config file is often:

`~/Library/Application Support/Claude/claude_desktop_config.json`

Merge a `mcpServers` entry like the Cursor example, then restart Claude Desktop.

## Security notes

- This server is a **thin proxy**: anyone who can invoke MCP tools can perform whatever the 0detect API allows for your key.
- Prefer a **dedicated** API key and least-privilege where 0detect supports it.
- The API key is read from `~/.0detect/config.json` (managed by 0detect itself). Keep that file readable only by your user account, and **do not** commit it.

## Troubleshooting

| Symptom                        | Things to check                                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Connection / fetch errors      | Is 0detect running? Does `~/.0detect/config.json` exist with a valid `localApiPort`? Firewall / bind address.    |
| `401` / auth errors            | Is `localApiKey` present and current in `~/.0detect/config.json`? Restart the MCP host after 0detect rotates it. |
| MCP host shows no tools        | Confirm the process starts without crashing (`npm start` in a terminal). Check host logs for spawn errors.       |
| Garbled protocol / disconnects | Do not pipe extra tools into the same stdout; this server already avoids `console.log` on stdout.                |

## Development

```bash
npm run typecheck
```

Stack: [`@modelcontextprotocol/sdk`](https://www.npmjs.com/package/@modelcontextprotocol/sdk), **Zod v4** for tool schemas, **TypeScript**, **tsx** for execution.

## License

MIT
