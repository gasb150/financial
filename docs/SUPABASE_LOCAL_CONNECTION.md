# Conexión Supabase: preparación local

Rama: `stack/phase-4-supabase-local`, encima de fase 4. Proyecto alojado de destino: `tihyjpvsojcaemdiqhcs` (gasb150's Project). Ninguna migración ni configuración alojada se ha aplicado.

## Estado real

Preparados: carga de entorno para el servidor, entrega al navegador de URL/clave pública exclusivamente, soporte para localhost, separación local/hosted, protección de archivos de entorno y scripts de preparación. 89 pruebas pasaron antes de la comprobación final. No se leyeron archivos `.env` preexistentes.

Bloqueos de esta sesión: no puede escribir en el repositorio original, no resuelve registry.npmjs.org para instalar paquetes y no puede contactar con Docker. La instalación de CLI y plugin se intentó y falló; no están instalados por este trabajo. El conector MCP no está disponible y no existe una herramienta aquí para registrarlo automáticamente.

## Llevar esta rama al repositorio original

Ejecutar en tu terminal (no sobrescribe ramas existentes de forma forzada):

```bash
cd /Users/gsanmartin/Documents/Personal/financial
git fetch /Users/gsanmartin/Documents/Codex/2026-12-14/new-chat-2/financial-stack 'refs/heads/stack/phase-4-supabase-local:refs/heads/stack/phase-4-supabase-local'
git switch stack/phase-4-supabase-local
npm run supabase:setup
```

El script instala la CLI como devDependency, completa la configuración con `supabase init` si falta, conserva las migraciones, convierte a TOML si la CLI generó JSONC, prepara redirects locales e instala `supabase-community/supabase-plugin`. El lockfile quedará actualizado por npm en tu repo original; versionar ese cambio. No ejecuta login, link, start, pull ni push remotos. Si el plugin requiere reinicio, reiniciar Codex y decir: «Supabase está instalado y ya ejecuté login; retoma la conexión local». La primera llamada MCP abrirá la autenticación de Supabase en tu navegador.

Después ejecutar personalmente:

```bash
npx supabase login
```

No pegar tokens, claves secretas ni contraseñas en el chat. Una vez confirmado login, el asistente podrá ejecutar `npx supabase link --project-ref tihyjpvsojcaemdiqhcs`; vincular no autoriza desplegar.

## Arrancar la base local

Abrir Docker Desktop y esperar que el motor funcione. Desde la rama preparada:

```bash
npm run supabase:start:native
npm run supabase:env
npm start
```

`supabase:start:native` usa el runtime experimental nativo de la CLI para macOS Apple Silicon; se eligió porque la imagen Docker de PostgREST requerida por la CLI 3.6.0 no está publicada. Mantiene PostgreSQL 17 y genera `supabase/supabase.lock` para fijar las versiones locales. `supabase:env` consulta status como JSON, copia solamente API_URL y la clave pública/anon a `.env.supabase.local` e ignora el resto de credenciales. No imprime la salida completa. `npm start` carga `.env.local` y después los valores públicos locales generados. Abrir http://localhost:8000/shared.html. Node >=22.9 requerido (este equipo tiene Node 24).

Si no existe `.env.local`, copiar `.env.local.example` a `.env.local` sin sobrescribir un archivo existente. La preparación realizada en la copia creó un archivo de valores vacíos; los archivos ignorados no se transfieren con Git. Nunca leer el archivo existente desde el asistente. Los archivos generados/env están ignorados y el servidor impide servirlos como archivos estáticos.

La configuración se entrega por `/shared/config.js`, pero solo con URL, clave pública y entorno. El modo local rechaza URLs alojadas, incluso si hay una configuración antigua en localStorage. El modo alojado requiere `SUPABASE_TARGET=hosted` y sus valores públicos; `.env.hosted.example` es solo una referencia, no activa el proyecto remoto.

## Auth local: Google o email/contraseña

La app ofrece ambos métodos. Email/contraseña está activado en la configuración local y no necesita credenciales externas. En proyectos Supabase alojados, la confirmación de email está activada normalmente: configurar la URL de retorno publicada antes de probar registros.

Google es opcional y requiere una configuración adicional:

El backend local necesita su propia configuración OAuth. En Google Cloud crear o configurar un cliente Web: https://console.cloud.google.com/auth/clients. Añadir como redirect autorizado `http://127.0.0.1:54321/auth/v1/callback` (usar la URL exacta de Auth local si cambia el puerto/hostname).

Añadir personalmente a `.env.local` los valores `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`; el segundo es secreto. En `supabase/config.toml` activar `[auth.external.google]`, usar esas referencias `env(...)` y mantener los redirects de la app en `http://localhost:8000/shared.html` y `http://127.0.0.1:8000/shared.html`. Si init dejó una sección Google, revisar que sus referencias coincidan. No se ha habilitado Google ni alterado un cliente OAuth durante esta preparación. Al arrancar/reiniciar la CLI, cargar esas variables en el proceso desde tu archivo; no copiarlas al navegador.

Supabase CLI usa las variables del entorno al resolver `env(...)`; si no carga tu `.env.local` automáticamente, ejecutar mediante Node con `--env-file=.env.local` o exportarlas en tu propia terminal sin mostrarlas. No enviar el secreto al asistente.

No se necesita secret key de Supabase, contraseña de DB ni JWKS para este frontend. JWKS solo sería necesario al añadir un backend que valide JWT propios.

## Esquema y comprobación

No se inspeccionaron las tablas alojadas ni se creó una tabla todos: falta una conexión autenticada con la CLI/MCP. Una lista vacía bajo RLS no demuestra que la DB esté vacía.

Las migraciones existentes crean las tablas de finanzas cuando se inicia una DB local nueva. Ejecutar luego `npx supabase db schema declarative generate` para exportar esa DB local a `supabase/schemas`, revisar el resultado y trabajar desde allí con `npx supabase db schema declarative sync -f NOMBRE --apply`. Comprobar la versión CLI instalada y su ayuda antes de usar estos comandos; el flujo requiere una versión con soporte declarativo pg-delta.

Validar con dos usuarios y un tercero excluido, usando `supabase/tests/isolation.sql` en un entorno local de prueba y la matriz `docs/COLLABORATION_QA.md`. Si se constata que el proyecto alojado ya contiene tablas, solicitar aprobación antes de `db pull --yes --remote`, luego generar el esquema remoto y sincronizar la base local. Si está vacío y se acuerda probar todos, preparar migración y política pública solo para esa tabla, solicitar aprobación antes de ejecutarla y decidir después si se conserva.

Antes de tocar el proyecto alojado, explicar y aprobar el cambio concreto. Después previsualizar con `db push --dry-run --remote`. `db push`, `config push` o `functions deploy` solo se ejecutan si corresponden a cambios preparados y aprobados; no hay Edge Functions nuevas que desplegar.
