# Fase 2: Cuentas, movimientos y migración

Estado: implementado localmente; validación remota pendiente.
Dependencia: fase 1

## Alcance

- [x] Cuentas con saldo inicial
- [x] Ingresos, gastos y transferencias atómicas
- [x] Obligaciones y pagos parciales
- [x] Importación antigua con preview y deduplicación
- [x] Resumen previsto/real y exportación

## Criterio de aceptación

Conexión Supabase: validar en proyecto configurado con dos usuarios y un tercero ajeno. La demo no demuestra seguridad remota.

- [ ] Ejecutar validación en Supabase con dos miembros y un tercero excluido.
