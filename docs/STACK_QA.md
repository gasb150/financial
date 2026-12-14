# Estado del stack y verificación

Fecha: 14 de diciembre de 2026.

## Implementado

Cinco ramas apiladas, desde `main`, con tickets de fases 0–6 y scripts de publicación GitHub. Fases 0–4 contienen implementación local. Las fases 5–6 siguen en backlog.

La nueva interfaz vive en `shared.html` y es el destino del index en fase 4. La aplicación anterior sigue disponible en `finanzas_tavo_app.html`; no se cambian sus datos por usar la demo. Los registros de demostración están en una clave local distinta. Supabase guarda datos reales autorizados por espacio; no se copian en la caché de la demo.

## Pruebas realizadas

- Suite Node: 85 pruebas pasaron en la fase 4 (incluye pagos, idempotencia local, importación, transferencias, proyecciones, calendario y persistencia).
- Stack inferior verificado en worktrees temporales: fases 0 y 1 con 80 pruebas; fases 2 y 3 con 83 pruebas, todas verdes.
- ESLint: sin errores; existen advertencias heredadas de variables y funciones globales.
- Navegador: entrada nueva, demo, pago parcial de $100.000, actualización de saldo y pendiente, seis vistas, recarga, creación de espacio personal vacío y vuelta al hogar sin mezclar cuentas.
- Vista móvil: contenido sin desbordamiento horizontal del documento; navegación desplazable y formularios adaptados.

## Pendiente y limitaciones concretas

- No hay proyecto Supabase configurado; Google OAuth, RLS, RPC, invitaciones y Realtime aún no se validaron contra un servicio real.
- El entorno restringe arranque local de PostgreSQL. Se incluye `supabase/tests/isolation.sql` para ejecutar en SQL Editor de un proyecto de prueba; no fue ejecutado aquí.
- `gh` tiene credenciales inválidas; la integración GitHub rechazó crear issues. El push SSH falló por resolución de github.com. No hay issues o PR remotos creados por este trabajo.
- Exportación JSON/CSV disponible; restauración del nuevo formato, versiones completas y edición offline siguen para fase 5.
- Importación del legado conserva compromisos explícitos y primas. Las fuentes recurrentes requieren recreación manual para no inventar fechas ni duplicar cobros. No incluye todavía reversión de lote desde la interfaz.
- Cuentas y movimientos permiten alta; no hay borrado ni corrección contable de movimientos en este piloto. Las obligaciones sí permiten edición versionada. Historial de cambios muestra autor y tipo, no un diff completo.
- Las lecturas remotas se paginan técnicamente pero recuperan el historial del espacio para calcular saldos. Antes de abrir a muchos hogares, añadir agregados SQL y carga por periodo.
- Sin notificaciones de pago en background, adjuntos, intereses, reservas ni liquidaciones automáticas entre miembros.
- El modo instalable PWA se declara por manifest; instalación en Android/iOS y ejecución autónoma quedan para validar en dispositivo. No se promete apertura offline de la nueva app.

## Publicar y configurar

1. Reparar autenticación con `gh auth login` (si GITHUB_TOKEN contiene un token inválido, corregirlo o retirarlo de esa sesión antes de autenticar).
2. Ejecutar `npm run publish:stack` para crear tickets, subir ramas y abrir PR draft contra la rama anterior. El script no hace merges ni force-push.
3. Crear proyecto Supabase siguiendo `docs/SUPABASE_SETUP.md`, aplicar migraciones en orden y ejecutar pruebas SQL antes del piloto con datos reales.
4. Completar prueba de tres usuarios de `docs/COLLABORATION_QA.md`.
