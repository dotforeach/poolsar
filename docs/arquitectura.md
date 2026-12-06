# Arquitectura

Visión general de cómo está armado poolsar: componentes, estructura del monorepo, roles, flujo SOS y modelo de datos. La operación y el despliegue están en [operacion.md](operacion.md); los planes y precios, en [modelo-de-negocio.md](modelo-de-negocio.md).

> Principio rector: **un monolito simple y operable**. Una API NestJS, una base PostgreSQL con PostGIS y un contenedor por app, todo detrás de Caddy en un solo host. Sin Supabase ni servicios gestionados obligatorios.

## Componentes

```mermaid
flowchart LR
    subgraph Clientes
        MC["App Conductor<br/>Expo · React Native"]
        MP["App Pasajero<br/>Expo · React Native"]
        WA["web-admin<br/>Next.js :3010"]
        WP["web-policia<br/>Next.js :3020"]
        WE["web-empresa<br/>Next.js :3030"]
    end

    MC & MP & WA & WP & WE -->|HTTPS| CD["Caddy<br/>TLS automático"]
    CD --> API["API<br/>NestJS 11 · Fastify :4001<br/>REST + Socket.IO"]

    API --> PG[("PostgreSQL 16 + PostGIS<br/>datos del negocio")]
    PG -.->|LISTEN / NOTIFY| API
    API --> RD[("Redis 7<br/>caché y colas Bull")]
    API --> MN[("MinIO · S3<br/>documentos y fotos")]
    API --> IF[("InfluxDB 3<br/>telemetría GPS")]
    API -.-> NT["Ntfy<br/>push"]
    API -.-> RS["Resend<br/>correo"]
    API -.-> YP["Yappy PA<br/>pagos"]
```

El tiempo real no usa un bus aparte: la base emite `pg_notify` desde triggers (SOS, notificaciones, ubicaciones) y la API los reenvía por Socket.IO con la misma autorización que tenían las políticas RLS.

## Estructura del monorepo

`pnpm workspaces` con aplicaciones independientes que comparten tipos TypeScript.

```
poolsar/
├── apps/
│   ├── api/                  Backend NestJS 11 + Fastify (REST + WebSocket)        :4001
│   ├── mobile-conductor/     App React Native (Expo SDK 54)
│   ├── mobile-pasajero/      App React Native (Expo SDK 54)
│   ├── web-admin/            Panel de administración y moderación (Next.js 15)     :3010
│   ├── web-policia/          Centro de comando SOS en tiempo real (Next.js 15)     :3020
│   ├── web-empresa/          Portal B2B (Next.js 16)                               :3030
│   └── web/                  Sitio público (landing). Perfil `legacy` en producción
├── packages/
│   ├── types/                Tipos compartidos (@poolsar/types)
│   ├── utils/                Utilidades compartidas (@poolsar/utils)
│   ├── config/               Configuración compartida (@poolsar/config)
│   └── realtime/             Cliente WebSocket con renovación de token (@poolsar/realtime)
├── database/
│   ├── migrations/           Migraciones SQL 000–023; corren desde una base vacía
│   └── seeds/ · tools/       Datos de desarrollo · importación desde GoTrue
├── infra/
│   ├── docker/               docker-compose.prod.yml + Caddyfile
│   └── scripts/              deploy (con rollback), backup y healthcheck
├── docker-compose.yml        Infraestructura de desarrollo (Postgres, Redis, MinIO)
└── docs/                     Esta documentación
```

## Stack

| Capa | Tecnología |
|---|---|
| API | NestJS 11, Fastify, `pg` (SQL directo), Bull |
| Base de datos | PostgreSQL 16 + PostGIS 3.5 |
| Autenticación | Propia: JWT HS256, refresh rotativo con detección de reuso y bcrypt |
| Tiempo real | PostgreSQL `LISTEN/NOTIFY` → Socket.IO |
| Almacenamiento | MinIO (compatible con S3) |
| Caché y colas | Redis 7 |
| Telemetría | InfluxDB 3 |
| Notificaciones | Ntfy y Resend |
| Pagos | Yappy PA |
| Móvil | React Native, Expo SDK 54, Expo Router |
| Web | Next.js 15 y 16, TanStack Query, Tailwind CSS |
| Mapas | Leaflet + OpenStreetMap (web), Maptiler (móvil) |
| Monorepo | pnpm workspaces y `turbo prune` para las imágenes Docker |
| Proxy y TLS | Caddy (HTTPS automático) |

## Roles y aplicaciones

| Rol | App móvil | App web | Permisos clave |
|---|---|---|---|
| `conductor` | mobile-conductor | — | Crear rides, telemetría GPS, SOS, vehículos |
| `pasajero` | mobile-pasajero | — | Buscar y solicitar rides, SOS |
| `moderador` | — | web-admin | Verificar documentos y vehículos, gestionar incidentes |
| `agente_policia` | — | web-policia | Mapa SOS en tiempo real, despacho e historial |
| `administrador` | — | web-admin | Métricas, roles privilegiados y registro de auditoría completo |
| `admin_organizacion` | — | web-empresa | Empleados, rutas y facturas de su organización |

La autorización vive en los guards de la API (`JwtAuthGuard` y `RolesGuard`).

## Flujo SOS

```mermaid
sequenceDiagram
    actor U as Conductor / pasajero
    participant A as API
    participant D as PostgreSQL
    participant P as web-policia
    participant Q as Cola Bull

    U->>A: Mantiene el botón 3 s
    A->>D: INSERT en sos_alertas (estado: activo)
    D-->>A: NOTIFY poolsar_realtime
    A-->>P: Socket.IO: alerta nueva
    A->>Q: Aviso al contacto de emergencia y push a agentes
    loop cada 5 s
        U->>A: Ubicación actual
        A-->>P: Se actualiza el mapa
    end
    P->>A: Un agente acepta el despacho
    A->>D: estado = atendido + audit_log
    P->>A: Cierra el incidente
    A-->>U: Notificación a todas las partes
```

Prioridades: `crítica`, `alta` y `media`.

## Base de datos

### Migraciones

Se aplican en orden con `pnpm db:migrate` y corren desde una base vacía (idempotentes).

| # | Archivo | Descripción |
|---|---|---|
| 000 | compat_postgres_plano | Roles y `auth.uid()` / `auth.role()` para que las migraciones 001–019 corran sin Supabase |
| 001 | extensions_and_enums | PostGIS, pgcrypto y enums base |
| 002 | usuarios_y_perfiles | users, conductores, pasajeros y agentes |
| 003 | vehiculos_y_suscripciones | Vehículos, planes y pagos |
| 004 | rides_y_geolocalizacion | Rides, solicitudes y ubicaciones GPS |
| 005 | sos_y_policia | Alertas SOS y despachos |
| 006 | telemetria_incidentes | Telemetría de manejo y audit log |
| 007 | triggers_y_funciones | Triggers automáticos |
| 008–015 | funciones y RLS | Búsqueda de rides y Row Level Security |
| 016 | pay_per_ride_trigger | Cobro por ride extra |
| 017 | yappy_pagos | Integración con Yappy PA |
| 020 | auth_propia | `auth_credentials`, refresh tokens y resets de contraseña (reemplaza GoTrue) |
| 021 | conductor_licencia_opcional | La licencia se completa después del registro |
| 022 | payment_method_yappy_ninguno | Valores del enum que el código ya usaba |
| 023 | realtime_notify | Triggers `pg_notify` para SOS, notificaciones y ubicaciones |

Las políticas RLS siguen definidas pero **inertes**: la API es dueña de las tablas y autoriza en los guards. El plan para depurarlas está en [migracion-monolito.md](migracion-monolito.md).

### Modelo de datos

```mermaid
erDiagram
    users ||--o| conductores : "perfil"
    users ||--o| pasajeros : "perfil"
    users ||--o| moderadores : "perfil"
    users ||--o| agentes_policia : "perfil"
    users ||--o| administradores : "perfil"
    conductores ||--o{ vehiculos : "tiene"
    conductores ||--o{ rides : "publica"
    rides ||--o{ ride_solicitudes : "recibe"
    rides ||--o{ ride_pasajeros : "lleva"
    rides ||--o{ ubicaciones_tiempo_real : "emite"
    rides ||--o{ calificaciones : "genera"
    sos_alertas }o--o| rides : "durante"
    users ||--o{ sos_alertas : "activa"
    agentes_policia ||--o{ sos_alertas : "atiende"
    sos_alertas ||--o{ sos_ubicaciones : "registra"
    sos_alertas ||--o{ sos_despachos : "atiende"
    conductores ||--o{ suscripciones : "contrata"
    suscripciones ||--o{ pagos : "cobra"
    organizaciones ||--o{ organizacion_conductores : "agrupa"
    rides ||--o{ telemetria_eventos : "mide"
    rides ||--o| telemetria_resumen_ride : "resume"
```

El diagrama muestra las relaciones principales, no todas las columnas. `planes` es el catálogo de precios y límites; suscripciones y organizaciones lo referencian por el enum `plan_tipo` (`free`, `basico`, `pro`, `equipo`, `empresa`), no por clave foránea. Las tablas y sus definiciones están en `database/migrations/`.
