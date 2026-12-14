# Conectar Supabase

1. Crear una cuenta en https://supabase.com y un proyecto Free. Guardar la contraseña de DB fuera del repositorio.
2. Ejecutar cada archivo de `supabase/migrations` en orden numérico en SQL Editor. Aplicarlos una sola vez; para probar de nuevo usar otro proyecto limpio.
3. En Project Settings / API (o Connect), copiar Project URL y la clave pública publishable o legacy anon. Nunca usar secret, service_role ni contraseña de Postgres.
4. Abrir la app y desplegar «Conectar mi proyecto de Supabase» para guardar URL y clave pública en ese navegador. Para un despliegue accesible a otros, completar `shared/config.js` con esos dos valores públicos, usando `shared/config.example.js` como referencia; así cada invitado no tiene que configurar nada.
5. Authentication / Providers: habilitar Google con credenciales OAuth Web de Google Cloud. Copiar el callback de Supabase al listado de redirects autorizados de Google; el secreto de Google se guarda exclusivamente en Supabase. Si la aplicación OAuth está en modo de pruebas, añadir tu correo y el de tu esposa como usuarios de prueba en Google Cloud.
6. Authentication / URL Configuration: Site URL y Redirect URLs deben permitir `http://localhost:8000/shared.html` y después la URL HTTPS publicada. Si pruebas con otro puerto, añadirlo también.
7. Ejecutar `python3 -m http.server 8000`; abrir http://localhost:8000/shared.html y entrar con Google.
8. Crear espacio compartido e invitar mediante enlace desde Configuración (a partir de fase 3). La otra persona inicia sesión con el correo invitado antes de aceptar.

La configuración pública no es una barrera de seguridad. La protección está en RLS y funciones autorizadas. No publicar hasta probar con dos miembros y un tercer usuario excluido. No hay conexión real hasta crear el proyecto y completar estos pasos.

## Acceso para tu esposa y otras personas

Publicar el frontend una sola vez con la configuración pública del proyecto incluida. Cada persona entra con su propia cuenta de Google. Crear «Nuestro hogar» como espacio compartido; desde Configuración, generar invitación para su correo y compartir el enlace manualmente. El correo debe coincidir con la cuenta de Google usada al aceptar. No se necesitan correos automáticos ni servicio SMTP para este flujo.

Las tablas y funciones no se crean al abrir la app: hay que ejecutar SQL primero. Usar un proyecto de prueba hasta pasar la matriz de `docs/COLLABORATION_QA.md`. El piloto es online; restauración completa de exportaciones nuevas y edición offline son fase 5.

## Comprobar capacidad

Medir en SQL Editor: `select pg_size_pretty(pg_database_size(current_database()));`. Para tablas: `select relname, pg_size_pretty(pg_total_relation_size(relid)) from pg_catalog.pg_statio_user_tables order by pg_total_relation_size(relid) desc;`. No guardar adjuntos en columnas de movimientos. Evitar snapshots completos en el historial. Revisar también transferencia y Realtime en Usage del dashboard.

Referencias: https://supabase.com/docs/guides/auth/social-login/auth-google y https://supabase.com/docs/guides/database/postgres/row-level-security
