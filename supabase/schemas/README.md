# Esquemas declarativos

Las tres migraciones existentes son la base inicial. Cuando la CLI y Docker funcionen, aplicar primero esas migraciones a la base local vacía con `npx supabase start`. Después ejecutar `npx supabase db schema declarative generate` (sin `--remote`) para exportar el esquema local real a este directorio. Revisar y versionar ese resultado antes de usar sync.

Desde ese momento, editar los SQL de este directorio y ejecutar `npx supabase db schema declarative sync -f NOMBRE --apply`. Revisar la migración generada y ejecutar las pruebas de aislamiento. No crear una copia manual del mismo esquema que produzca una segunda migración de alta de tablas.

Si el proyecto alojado tiene tablas propias, detener el flujo: inspección de solo lectura y aprobación específica antes de `db pull --yes --remote`, ya que registra la línea base en el historial remoto. Luego `db schema declarative generate --remote` y `migration up` según el plan aprobado. No ejecutar db push, config push ni functions deploy sin aprobación concreta.
