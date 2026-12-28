# Tsundoko

![Tsundoko](docs/readme_logo.svg)

Lightweight, AI-first bookmarking app

## Development

Install dependencies with `bun install`, then copy `.env.example` to `.env`. Set the following variables:

- `DATABASE_URL`: PostgreSQL (13 or later) connection string. The database must provide the `pgvector` extension, such as the `pgvector/pgvector:pg19` image or a provider that ships it, and the connecting role needs permission to create extensions.
- `BETTER_AUTH_SECRET`: a random string of at least 32 characters.
- `BETTER_AUTH_URL`: the API origin, `http://localhost:3300` for local development. Passkeys use this URL's host as the RP ID and this origin plus `trustedOrigins` as allowed origins.
- `ENABLE_SIGNUP`: set to `true` to let people create accounts after the first one exists. Defaults to `false`.

Create the database, then apply migrations with `bun run migrate:apply`. Run `bun run migrate:create` after changing `src/db/schema.ts` to generate a new migration. Run `bun run dev` to start both Vite and Hono.

Semantic search is optional and stays off until `EMBEDDING_API_KEY` is set. Enabling it sends bookmark titles, descriptions, article excerpts, and search queries to the configured endpoint:

- `EMBEDDING_API_KEY`: API key for an OpenAI-compatible `/embeddings` endpoint.
- `EMBEDDING_BASE_URL`: base URL of that endpoint. Defaults to `https://api.openai.com/v1`.
- `EMBEDDING_MODEL`: model name. Defaults to `text-embedding-3-small`. The model must return 1536 values.

Run `bun run embeddings:backfill` to embed bookmarks saved while the feature was off or the provider was unreachable. After changing `EMBEDDING_MODEL`, run `bun run embeddings:backfill --force` to re-embed every bookmark.

Run `bun run contents:backfill` to re-fetch article bodies for bookmarks saved without them, such as those added before a bug fix in the body extraction.

### Tests

- `bun run test` runs all tests. The integration project uses Docker to start one PostgreSQL container and creates a separate database for each test file.
- `bun run test --project unit` runs without Docker. Use `bun run test --project unit -t "test name"` to filter by test name without starting PostgreSQL.

## Deployment

Run `bun run migrate:apply` to apply the latest migrations, and run `bun run build` to produce `dist/`. Then `bun run start` starts the server to serve the built UI and the API together from one process on port 3300. The app needs PostgreSQL and the environment variables above.

On first launch with no accounts, the app asks you to create the first account with an email address, a display name, and a passkey. Later sign-ups are only offered when `ENABLE_SIGNUP=true`.

Keep the `data/` directory across restarts to retain the cached thumbnails and favicons. Health checks are available at `/api/health`.

The app is built for deployment behind Cloudflare Tunnel. Session IP addresses and per-IP rate limiting read Cloudflare's `CF-Connecting-IP` header, falling back to `X-Forwarded-For` when the request does not arrive through Cloudflare.

## MCP

Tsundoko exposes a stateless Streamable HTTP MCP endpoint at `/api/mcp`, so AI clients can search, read, add, edit, archive, and delete bookmarks.

Open Settings and create a token under "Personal access tokens". Choose the permissions (`read`, `write`, `delete`) and an expiry. The token is shown once; copy it then.

Write and delete tokens always include read, so an agent can inspect what it changes. A read-only token sees only `search_bookmarks`, `get_bookmark`, and `list_tags`. `get_bookmark` returns the extracted article body as Markdown, truncated at 100,000 characters.

Claude Code:

```sh
claude mcp add --transport http tsundoko https://tsundoko.example.invalid/api/mcp --header "Authorization: Bearer tsd_your_token"
```

Codex CLI (`~/.codex/config.toml`):

```toml
[mcp_servers.tsundoko]
url = "https://tsundoko.example.invalid/api/mcp"
bearer_token_env_var = "TSUNDOKO_TOKEN"
```

Export the token in the environment before starting Codex:

```sh
export TSUNDOKO_TOKEN=tsd_your_token
```

OpenCode (`opencode.jsonc`):

```jsonc
{
    "$schema": "https://opencode.ai/config.json",
    "mcp": {
        "servers": {
            "tsundoko": {
                "type": "remote",
                "url": "https://tsundoko.example.invalid/api/mcp",
                "oauth": false,
                "headers": {
                    "Authorization": "Bearer {env:TSUNDOKO_TOKEN}"
                }
            }
        }
    }
}
```

## Tracking parameter rules

Saved URLs are cleaned with the rules from [Actually Legitimate URL Shortener Tool](https://github.com/DandelionSprout/adfilt/discussions/163), which is licensed under [Dandelicence v1.4](https://github.com/DandelionSprout/Dandelicence). The bundled rules are generated from [LegitimateURLShortener.txt](https://github.com/DandelionSprout/adfilt/blob/master/LegitimateURLShortener.txt); the paragraph of rules borrowed from AdGuard URL Tracking Protection under GPL-3.0 is excluded.

A weekly GitHub Actions workflow refreshes the rules and opens a pull request. Run `bun run update:tracking-params` to refresh them manually.
