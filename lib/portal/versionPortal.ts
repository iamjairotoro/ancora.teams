// Las pestañas abiertas ANTES de que el portal dejara de recibir tokens siguen con su código anterior: responden una convocatoria con el token que venía en los datos.
// El código actual pide sus datos con `v=2` y responde por id de convocatoria. Sin esa marca (pestaña vieja) el servidor todavía incluye el token de SUS PROPIAS convocatorias, para que sus botones no queden muertos.
// Se puede quitar (y con ella `conToken` de armarPortal y la rama del token en /api/confirm-rsvp) cuando ya no queden pestañas viejas: ver docs/PENDIENTES-code.md.
export const MARCA_VERSION = 'v=2'
export const esPestanaVieja = (req: { nextUrl?: { searchParams: URLSearchParams } }): boolean => req.nextUrl?.searchParams.get('v') !== '2'
