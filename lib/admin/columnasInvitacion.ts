// Las columnas de `invitations` que la administración lee desde el navegador, escritas una por una: el TOKEN (la credencial del enlace del correo) no sale nunca de la base hacia una pantalla.
// Cuando se quite el permiso de leer la columna `token` (etapa A, SQL), un select('*') daría error: por eso las lecturas con sesión usan siempre esta lista.
export const COLUMNAS_INVITACION_ADMIN = 'id,service_id,member_id,team_id,status,comentario,sent_at,needs_reassignment_confirm,declined_reason,superseded_by,email_status,email_error'
