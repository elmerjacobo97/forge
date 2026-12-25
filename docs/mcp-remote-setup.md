# Configurar el MCP remoto de Forge desde cero

Guía para levantar el servidor MCP remoto por primera vez: Cloudflare, login con GitHub, KV y deploy. Las herramientas, la conexión de cada cliente y la operación diaria están en [`apps/mcp/README.md`](../apps/mcp/README.md).

## Qué vas a construir

```
Claude, Claude Code, opencode, Cursor o MCP Inspector
        │  OAuth 2.1 (GitHub vía Supabase Auth, allowlist)
        ▼
Worker forge-mcp (Cloudflare)  ──  Durable Object (sesión de Supabase por cliente)
        │
        ▼
@forge/core services  →  Supabase (RLS de tu cuenta)
```

## 1. Requisitos

- Node 20+ y `pnpm`.
- Cuenta de Cloudflare (gratis, sin tarjeta).
- GitHub habilitado como proveedor en Supabase Auth: sigue [`github-oauth-setup.md`](github-oauth-setup.md). El MCP usa ese mismo proveedor; no necesita otra GitHub OAuth App.

## 2. Cloudflare: cuenta y login local

1. Crea la cuenta: https://dash.cloudflare.com/sign-up
2. Autentica Wrangler (abre el navegador):
   ```bash
   pnpm --filter @forge/mcp exec wrangler login
   ```
3. Verifica que salgan tu email y el Account ID:
   ```bash
   pnpm --filter @forge/mcp exec wrangler whoami
   ```
4. Anota tu subdominio workers.dev (dashboard → **Workers & Pages**).

## 3. Configuración del repo

En `apps/mcp/wrangler.jsonc`, ajusta las `vars` (ninguna es secreta):

- `ALLOWED_GITHUB_LOGIN`: el único usuario de GitHub que puede entrar.
- `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`: las mismas de la web.

Para desarrollo local, copia `apps/mcp/.dev.vars.example` a `apps/mcp/.dev.vars` (ignorado por git) y completa las dos variables de Supabase.

El Worker no necesita secrets en Cloudflare. `FORGE_REFRESH_TOKEN` es opcional: solo respalda a clientes autorizados antes del login con Supabase.

## 4. KV namespace (estado OAuth)

```bash
pnpm --filter @forge/mcp exec wrangler kv namespace create OAUTH_KV
```

Copia el `id` que imprime en `kv_namespaces`, dentro de `apps/mcp/wrangler.jsonc`.

## 5. Deploy y callback

1. Despliega; el comando imprime la URL del Worker:
   ```bash
   pnpm --filter @forge/mcp exec wrangler deploy
   ```
2. En **Supabase → Authentication → URL Configuration → Redirect URLs**, agrega:
   ```
   https://forge-mcp.<tu-subdominio>.workers.dev/callback
   http://localhost:8787/callback
   ```

El callback va en Supabase, no en la GitHub OAuth App.

## 6. Verificación sin navegador

```bash
B=https://forge-mcp.<tu-subdominio>.workers.dev

# Sin token debe dar 401 y anunciar el discovery OAuth
curl -sS -o /dev/null -D - -X POST $B/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}'

# Metadata del servidor de autorización
curl -sS $B/.well-known/oauth-protected-resource
curl -sS $B/.well-known/oauth-authorization-server
```

## 7. Conectar un cliente

Sigue **Connecting clients** en [`apps/mcp/README.md`](../apps/mcp/README.md#connecting-clients). Si algo falla, revisa **Troubleshooting** en el mismo archivo.

## Sesión de cada cliente

- Al autorizar, el Worker guarda una sesión de Supabase propia de ese cliente y la renueva en su Durable Object.
- Los clientes no comparten sesión entre sí ni con `forge-cli`; volver a hacer `forge-cli login` no los afecta.
- Si la sesión vence o se revoca, autoriza de nuevo ese cliente. No hace falta redeploy.

## Valores de esta instalación

| Dato          | Valor                                          |
| ------------- | ---------------------------------------------- |
| Worker        | `https://forge-mcp.ejacobotiniano.workers.dev` |
| KV `OAUTH_KV` | `cfdedac087224487ba75c3e84e8e92d9`             |
| Allowlist     | `elmerjacobo97`                                |
