# Configurar GitHub OAuth para Forge Web

Esta guía configura el acceso GitHub de la web de Forge. Hay dos callbacks distintos: GitHub devuelve al backend de Supabase; después, Supabase devuelve al callback de Forge. No intercambies esas URL.

## Configuración rápida

1. Crea una GitHub OAuth App para el proyecto de Supabase que usarás.
2. Configura GitHub como proveedor en **Supabase → Authentication → Providers → GitHub** y guarda allí el Client ID y Client Secret.
3. Agrega el callback de Forge en **Supabase → Authentication → URL Configuration → Redirect URLs**.
4. Define `NEXT_PUBLIC_APP_URL` en local y en producción.
5. Ejecuta las verificaciones manuales de abajo.

## Los dos callbacks

| Callback              | Quién lo registra                                         | URL                                           |
| --------------------- | --------------------------------------------------------- | --------------------------------------------- |
| **GitHub → Supabase** | En la GitHub OAuth App, como _Authorization callback URL_ | `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1/callback` |
| **Supabase → Forge**  | En las URL de redirección permitidas de Supabase Auth     | `<NEXT_PUBLIC_APP_URL>/api/auth/callback`     |

Por ejemplo, con Supabase alojado y Forge local, el callback de GitHub apunta al backend de Supabase, mientras que el callback de Forge es `http://localhost:3000/api/auth/callback`. No pongas la URL de Forge en el campo _Authorization callback URL_ de GitHub.

Si usas varios entornos, agrega cada callback de Forge a las Redirect URLs de Supabase. GitHub solo acepta un callback por OAuth App; si necesitas varios backends, crea una OAuth App por backend.

## GitHub y Supabase

1. En GitHub, abre **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Registra la app. El _Homepage URL_ es el sitio de Forge; el _Authorization callback URL_ es el callback **GitHub → Supabase** de la tabla.
3. Copia el Client ID y genera un Client Secret. Trátalos como credenciales: no los pegues en el código, en este documento ni en variables `NEXT_PUBLIC_*`.
4. En el dashboard de Supabase, abre **Authentication → Providers → GitHub**. Habilita el proveedor y guarda allí el Client ID y el Client Secret.
5. En **Authentication → URL Configuration → Redirect URLs**, agrega el callback **Supabase → Forge** de cada entorno. Debe coincidir exactamente, incluyendo esquema, host y ruta.

## URL de Forge por entorno

En `apps/web/.env.local`, define el origen público donde corre la web local:

```bash
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

En el entorno de despliegue, define la misma variable con el origen HTTPS real de Forge, sin ruta, por ejemplo `https://forge.example.com`. Añade `<NEXT_PUBLIC_APP_URL>/api/auth/callback` a las Redirect URLs de Supabase para ese entorno. Reinicia el servidor local tras cambiar `.env.local`.

`NEXT_PUBLIC_SUPABASE_URL` debe seguir apuntando al proyecto Supabase elegido. La aplicación construye el callback de Forge como `<NEXT_PUBLIC_APP_URL>/api/auth/callback`; Supabase gestiona el salto intermedio hacia GitHub.

## Verificación manual

Haz estas pruebas en local y repite las aplicables después de configurar producción:

- [ ] `/login` inicia el flujo de GitHub y vuelve a Forge con sesión.
- [ ] Cancelar el consentimiento vuelve a `/login` con un mensaje.
- [ ] Un `redirect` local vuelve a esa ruta; un destino externo o que empieza con `//` no sale de Forge y usa `/dev-board`.
- [ ] Las cookies de sesión `sb-*` y la temporal `forge_oauth_redirect` son `httpOnly`, expiran pronto y desaparecen tras el callback.
- [ ] Una cuenta de GitHub sin email verificado no entra y vuelve a `/login` con un mensaje.
- [ ] El Client Secret no aparece en el repositorio, en variables públicas, JavaScript del navegador ni URL.

La asociación de cuentas por email depende de la configuración de Supabase Auth. No la des por verificada hasta completar la prueba con el usuario existente; si Supabase no la garantiza para GitHub, revisa la spec antes de habilitar este flujo para usuarios.
