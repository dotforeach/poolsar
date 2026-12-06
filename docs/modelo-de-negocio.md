# Modelo de negocio

Planes, límites y cobros de poolsar. La fuente de verdad es la tabla `planes` (migración `013_planes_y_modelo_negocio.sql`); la API la lee, pero `PLAN_CONFIG` en `apps/api/src/modules/planes/planes.module.ts` repite los valores del plan, y los precios de suscripción también están en `subscriptions.module.ts`. Al cambiar un precio hay que actualizar la tabla y esos dos archivos.

## Conductores

| Plan | Precio | Rides incluidos al mes | Ride extra | Prioridad en búsqueda | Verificación |
|---|---|---|---|---|---|
| Free | $0 | 8 | $0.75 c/u | No | 72 h |
| Básico | $8 | 30 | No permite extras | No | 24 h |
| Pro | $18 | 80 | No permite extras | Sí | 24 h |

- Un trigger SQL descuenta un ride del plan al iniciar cada uno.
- Sin plan activo, el conductor no puede crear rides.
- Los rides extra del plan Free se acumulan en `pay_per_ride_log` y se cobran al inicio del mes siguiente.
- Al registrarse, todo conductor recibe el plan Free (lo crea el trigger `trg_crear_suscripcion_free`).

## Organizaciones (B2B)

| Plan | Precio | Conductores | Rides incluidos | Prioridad en búsqueda | Verificación |
|---|---|---|---|---|---|
| Equipo | $60 al mes | Hasta 5 | 80 | Sí | 24 h |
| Empresa | $120 al mes | Hasta 15 | 80 | Sí | 24 h |

El administrador de la organización (`admin_organizacion`) gestiona empleados, rutas y facturas desde `web-empresa`.

## Pagos

La pasarela es **Yappy PA**, la billetera digital más usada en Panamá. La integración y su configuración están en [integracion-yappy.md](integracion-yappy.md). Wompi, eFactura, WhatsApp y SMS se activan solo si están sus variables de entorno (ver [operacion.md](operacion.md)).
