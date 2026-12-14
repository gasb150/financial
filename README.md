# Financial

Node >=18.18 y Python 3. Ejecutar `python3 -m http.server 8000` y abrir http://localhost:8000.

`npm ci`, `npm test`, `npm run lint`. La app original permanece en `finanzas_tavo_app.html`.

## Stack colaborativo

Ramas: `stack/phase-0-foundation` → `stack/phase-1-spaces` → `stack/phase-2-ledger` → `stack/phase-3-collaboration` → `stack/phase-4-accessibility`.

Cada rama contiene las anteriores. Cambiar con `git switch stack/phase-N-NOMBRE`. Conservar cambios propios mediante commit antes de cambiar. No hace falta resetear ni borrar ramas para volver atrás. Cada fase comparte los archivos de datos de demo del mismo origen: exportar antes de probar versiones antiguas. Usar puertos distintos permite aislar los datos de pruebas de cada fase.

Tickets versionados en `docs/tickets`. Con GitHub autenticado: `node scripts/publish-tickets.mjs`. El script evita títulos duplicados.
