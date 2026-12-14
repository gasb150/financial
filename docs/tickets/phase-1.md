# Fase 1: Identidad, espacios y permisos

Estado: implementado localmente; validación remota pendiente.
Dependencia: fase 0

## Alcance

- [x] Migraciones SQL y Auth
- [x] Espacios personales y compartidos
- [x] Roles administrador/editor/lector
- [x] RLS y relaciones aisladas por espacio
- [x] Demo local separada y configuración pública

## Criterio de aceptación

Conexión Supabase: validar en proyecto configurado con dos usuarios y un tercero ajeno. La demo no demuestra seguridad remota.

- [ ] Ejecutar validación en Supabase con dos miembros y un tercero excluido.
