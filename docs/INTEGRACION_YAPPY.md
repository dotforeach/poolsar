# Integración Yappy Panamá — poolsar v0.2.2

## Qué es Yappy

Botón de pago de Banco General con más de **1 millón de usuarios en Panamá**.
Nueva API (2025) que reemplaza al legacy descontinuado el 31/dic/2025.
Documentación oficial: https://www.yappy.com.pa/comercial/desarrolladores/boton-de-pago-yappy-nueva-integracion/

---

## Archivos modificados / creados

| Archivo | Cambio |
|---|---|
| `apps/api/src/modules/subscriptions/subscriptions.module.ts` | Reemplazado completamente — Yappy en lugar de Stripe/Wompi |
| `database/migrations/017_yappy_pagos.sql` | Tabla `pagos` y columna `yappy_confirmation` en `suscripciones` |

Stripe y Wompi eliminados por completo. No quedan referencias a ellos.

---

## Variables de entorno a agregar al `.env`

```env
# Yappy Panamá — Banco General
# Obtener en: https://comercial.yappy.com.pa → Métodos de cobro → Botón de Pago
YAPPY_CLIENT_ID=tu_client_id
YAPPY_CLIENT_SECRET=tu_clave_secreta

# URL de tu sitio registrada en el portal de Yappy (debe coincidir exactamente)
YAPPY_MERCHANT_URL=https://poolsar.app

# URL base de la API (para construir successUrl y failUrl)
SITE_URL=https://api.poolsar.app
```

Variables que ya **no se necesitan** y se pueden eliminar del `.env`:
```
STRIPE_SECRET_KEY          ← eliminar
STRIPE_WEBHOOK_SECRET      ← eliminar
STRIPE_PRICE_ID_MONTHLY    ← eliminar
WOMPI_PUBLIC_KEY           ← eliminar
WOMPI_PRIVATE_KEY          ← eliminar
WOMPI_EVENTS_SECRET        ← eliminar
```

---

## Flujo de pago completo

```
App Conductor                  API poolsar                    Yappy
     │                              │                            │
     │ POST /subscriptions/checkout │                            │
     │ { planTipo: "pro" }          │                            │
     │─────────────────────────────>│                            │
     │                              │ POST /v1/auth/token        │
     │                              │────────────────────────────>
     │                              │ ← { access_token }         │
     │                              │                            │
     │                              │ POST /v1/order             │
     │                              │ { total, orderId, ... }    │
     │                              │────────────────────────────>
     │                              │ ← { orderUrl }             │
     │                              │                            │
     │ ← { order_url, order_id }    │                            │
     │                              │                            │
     │ [conductor abre order_url en el browser / webview]        │
     │                              │                            │
     │                    [usuario confirma en app Banco General]│
     │                              │                            │
     │                              │ GET /subscriptions/yappy/callback
     │                              │ ?orderId=...&status=E      │
     │                              │&confirmationNumber=...     │
     │                              │&hash=...                   │
     │                              │<───────────────────────────
     │                              │                            │
     │                              │ verifica HMAC-SHA256       │
     │                              │ activa suscripción en DB   │
     │                              │                            │
     │ [notificación push: plan activado]                        │
```

---

## Endpoint del callback

**URL que debes registrar en Yappy Comercial:**
```
https://api.poolsar.app/api/v1/subscriptions/yappy/callback
```

Esta URL se registra en el portal de Yappy como `successUrl` y `failUrl`.
Es pública (`@Public()`) — Yappy no envía auth header, verifica integridad via hash.

### Status que llegan en el callback

| Status | Significado | Acción |
|--------|-------------|--------|
| `E` | Ejecutado — pago completado | Activa suscripción |
| `R` | Rechazado — usuario no confirmó en 5 min | Marca pago como `rechazado` |
| `C` | Cancelado — usuario canceló en la app | Marca pago como `cancelado` |

### Verificación del hash

```typescript
const expectedHash = createHmac('sha256', YAPPY_CLIENT_SECRET)
  .update(`${orderId}${status}${confirmationNumber}`)
  .digest('hex');
```

---

## Cómo registrarse (beta tester)

1. Crear cuenta en https://comercial.yappy.com.pa  
2. Ir a **Métodos de cobro → Botón de Pago → Nueva integración**  
3. Seleccionar plataforma: **Desarrollo propio → Node.js**  
4. Llenar datos del sitio y hacer clic en **Activar**  
5. Hacer clic en **Generar clave secreta** — obtienes `YAPPY_CLIENT_ID` y `YAPPY_CLIENT_SECRET`  

Para el programa beta testers específico, enviar a `botondepagoyappy@bgeneral.com`:
- Nombre del comercio: `poolsar`
- Email de cuenta Gmail para registro
- Número de celular panameño
- Versión de SO Android del dispositivo de prueba

---

## Token de autenticación

El token de Yappy dura ~60 minutos. El módulo lo cachea en memoria y lo
renueva automáticamente a los 50 minutos (`TOKEN_TTL_MS = 50 * 60 * 1000`).

En producción con múltiples instancias del API, migrar la caché a Redis
(ya incluido en el docker-compose como Valkey) para evitar múltiples
renovaciones simultáneas:

```typescript
// En getYappyToken(), reemplazar variables en memoria por:
const cached = await redis.get('yappy:token');
if (cached) return cached;
// ... obtener token ...
await redis.setex('yappy:token', 50 * 60, newToken);
```

---

## Precios configurados

| Plan | Precio | Rides incluidos |
|------|--------|-----------------|
| Básico | $8.00/mes | 30 rides |
| Pro | $18.00/mes | 80 rides + prioridad en búsqueda |
| Equipo | $60.00/mes | 80 rides × hasta 5 conductores (B2B) |
| Empresa | $120.00/mes | 80 rides × hasta 15 conductores (B2B) |

El plan Free ($0) no pasa por Yappy — se activa automáticamente al registrarse
mediante el trigger SQL `fn_crear_conductor_y_plan_free` (migration 013).
