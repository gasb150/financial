# Verificación remota antes del piloto

Aplicar las tres migraciones en orden, configurar Auth y ejecutar con tres usuarios distintos en perfiles separados de navegador.

- A crea espacio personal y hogar. B no puede consultar ninguno antes de aceptar.
- A genera enlace para el correo B. C no puede aceptarlo aunque tenga el token. B acepta una vez; reintento falla.
- Enlace vencido o revocado no permite aceptar.
- B ve el hogar, nunca el espacio personal de A. C no ve ni escribe en ninguno, incluso mediante REST/RPC.
- Crear cuentas en dos espacios; RPC rechaza movimientos que usan una cuenta de otro espacio.
- Pasar B a lector: lecturas válidas, RPC financieras e invitaciones rechazadas.
- Un único administrador no puede retirarse ni degradarse. Con dos, sí se puede retirar uno.
- Enviar dos pagos con la misma versión: uno confirma, el otro devuelve CONFLICT. Repetir el mismo operation_id no duplica el pago.
- Retirar B y volver a consultar/escribir: acceso rechazado. La app se reconcilia por Realtime, al enfocar y al reconectar. No puede borrar lo ya visto o exportado.
- Apagar conexión: la primera versión no confirma ni encola escrituras. Al volver, recupera datos completos.

Pendiente hasta disponer de Supabase: no sustituir esta verificación por la demo local ni afirmar que RLS fue validado en nube.
