# poolsar v0.1.0

Plataforma de carpooling con telemetría GPS, botón SOS y dashboard de policía en tiempo real.

## Arquitectura — 4 aplicaciones separadas

```
poolsar_v0.1.0/
├── apps/
│   ├── api/                  — Backend NestJS 11 + Fastify (puerto 4001)
│   ├── mobile-conductor/     — App móvil React Native (conductor)
│   ├── mobile-pasajero/      — App móvil React Native (pasajero)
│   ├── web-admin/            — Panel web admin/moderador (puerto 3010)
│   └── web-policia/          — Dashboard policial SOS (puerto 3020)
├── packages/
│   └── types/                — Tipos TypeScript compartidos (@poolsar/types)
├── database/
│   ├── migrations/           — 010 migraciones SQL en orden estricto
│   ├── policies/             — Row Level Security para 5 roles
│   └── seeds/                — Datos de desarrollo
└── infra/
    └── docker/               — docker-compose.yml (12 servicios)
```

## Los 5 roles y sus aplicaciones

| Rol             | App móvil              | App web        | Permisos clave                              |
|-----------------|------------------------|----------------|---------------------------------------------|
| conductor       | mobile-conductor       | —              | Crear rides, telemetría, SOS, vehículos     |
| pasajero        | mobile-pasajero        | —              | Buscar rides, PIN abordaje, SOS             |
| moderador       | —                      | web-admin      | Verificar docs/vehículos, incidentes (sin acceso financiero) |
| agente_policia  | —                      | web-policia    | Mapa SOS en tiempo real, despacho, historial |
| administrador   | —                      | web-admin      | Todo: métricas, roles, audit log |

## Inicio rápido

```bash
cp .env.example .env          # Configurar variables
pnpm infra:up                 # Levantar docker (DB, cache, storage, etc.)
pnpm db:migrate               # Ejecutar migraciones SQL
pnpm db:seed                  # Datos de desarrollo (opcional)

pnpm dev:api                  # API → http://localhost:4001/api/docs
pnpm dev:web-admin            # Panel admin → http://localhost:3010
pnpm dev:web-policia          # Dashboard policía → http://localhost:3020
pnpm dev:mobile-conductor     # App conductor (Expo Go QR)
pnpm dev:mobile-pasajero      # App pasajero (Expo Go QR)
```

## Tests
```bash
pnpm --filter @poolsar/api test
```

## Lógica de suscripción
- $30.00/mes por conductor · 60 rides/mes · No acumulables al siguiente mes
- Trigger SQL descuenta automáticamente al iniciar un ride
- Sin suscripción → conductor bloqueado para crear rides

## Flujo SOS
1. Usuario presiona 3s → INSERT en sos_alertas
2. Supabase Realtime notifica al dashboard de policía instantáneamente
3. BullMQ: SMS contacto emergencia + push a agentes activos
4. GPS actualizado cada 5s
5. Agente atiende → queda registrado en audit_log
