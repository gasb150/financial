# Financial

Node >=18.18 y Python 3. Ejecutar `python3 -m http.server 8000` y abrir http://localhost:8000.

`npm ci`, `npm test`, `npm run lint`. La app original permanece en `finanzas_tavo_app.html`.

## Stack colaborativo

Ramas: `stack/phase-0-foundation` → `stack/phase-1-spaces` → `stack/phase-2-ledger` → `stack/phase-3-collaboration` → `stack/phase-4-accessibility`.

Cada rama contiene las anteriores. Cambiar con `git switch stack/phase-N-NOMBRE`. Conservar cambios propios mediante commit antes de cambiar. No hace falta resetear ni borrar ramas para volver atrás. Cada fase comparte los archivos de datos de demo del mismo origen: exportar antes de probar versiones antiguas. Usar puertos distintos permite aislar los datos de pruebas de cada fase.

Tickets versionados en `docs/tickets`. Con GitHub autenticado: `node scripts/publish-tickets.mjs`. El script evita títulos duplicados.

## Nueva experiencia compartida (fase 4)

`npm start` y abrir http://localhost:8000/shared.html. No necesita Supabase para **Explorar demostración**. Puedes seguir usando Python como servidor estático.

Para colaboración real: [guía Supabase](docs/SUPABASE_SETUP.md). Estado y limitaciones: [QA del stack](docs/STACK_QA.md). No hay edición offline en el piloto.

## Probar niveles y volver atrás

```bash
git switch stack/phase-4-accessibility
npm start
```

Para bajar: detener servidor con Ctrl+C, `git switch stack/phase-3-collaboration` y arrancar de nuevo. No usar `reset --hard`. La fase 0 muestra la app antigua; fases 1–3 contienen los incrementos de infraestructura y una pantalla básica en `/shared.html`; fase 4 integra el frontend completo. Si un puerto está ocupado, ejecutar `PORT=8001 npm start` desde fase 4.

Cambiar de rama revierte código, **no** los datos remotos. Antes de probar migraciones, exportar y usar un proyecto Supabase de pruebas. Para recorrer el stack hacia atrás usar un proyecto nuevo por nivel, aplicar solo las migraciones de esa rama y no intentar revertir SQL sobre datos reales. Mantener el mismo puerto conserva la demo; otro puerto crea un origen independiente.

Con GitHub reparado: `npm run publish:stack`. Subirá cinco ramas y abrirá cinco PR draft apilados, además de los tickets. Revisar y fusionar desde fase 0 hacia fase 4; si se usa squash merge, rebasar las ramas posteriores antes de continuar. El script no hace merges.

## Conexión local a Supabase

La rama `stack/phase-4-supabase-local` prepara entorno y localhost. Consultar [pasos y estado de conexión](docs/SUPABASE_LOCAL_CONNECTION.md). Las instalaciones y el arranque requieren acceso al registro npm y un motor Docker activo. No se ha modificado el proyecto alojado.
