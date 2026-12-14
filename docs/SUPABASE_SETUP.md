# Conectar Supabase

1. Crear una cuenta en https://supabase.com y un proyecto Free. Guardar la contraseña de DB fuera del repositorio.
2. Ejecutar cada archivo de `supabase/migrations` en orden numérico en SQL Editor. Aplicarlos una sola vez; para probar de nuevo usar otro proyecto limpio.
3. En Project Settings / API (o Connect), copiar Project URL y la clave pública publishable o legacy anon. Nunca usar secret, service_role ni contraseña de Postgres.
4. Copiar `shared/config.example.js` a `shared/config.local.js` y completar esos dos campos.
5. Authentication / Providers: habilitar Google con credenciales OAuth Web de Google Cloud. Copiar el callback de Supabase al listado de redirects autorizados de Google; el secreto de Google se guarda exclusivamente en Supabase.
6. Authentication / URL Configuration: Site URL y Redirect URLs deben permitir `http://localhost:8000/shared.html` y después la URL HTTPS publicada. Si pruebas con otro puerto, añadirlo también.
7. Ejecutar `python3 -m http.server 8000`; abrir http://localhost:8000/shared.html y entrar con Google.
8. Crear espacio compartido e invitar mediante enlace desde Configuración (a partir de fase 3). La otra persona inicia sesión con el correo invitado antes de aceptar.

La configuración pública no es una barrera de seguridad. La protección está en RLS y funciones autorizadas. No publicar hasta probar con dos miembros y un tercer usuario excluido. No hay conexión real hasta crear el proyecto y completar estos pasos.
