# poolsar 🚗

Carpooling seguro para **Panamá**: conductores y pasajeros verificados comparten rutas diarias, con **telemetría GPS en tiempo real**, un **botón SOS** que avisa a la policía al instante y paneles de administración, policía y empresas.

Es un monolito simple de operar: una API NestJS, PostgreSQL con PostGIS y un contenedor por aplicación detrás de Caddy, sin servicios gestionados obligatorios. Ver [docs/arquitectura.md](docs/arquitectura.md).

## Capturas

![Sitio público de poolsar](docs/capturas/landing.jpg)

**[Ver todas las capturas →](docs/capturas/README.md)** (panel de administración, centro de comando policial, portal de empresas y apps móviles).

## Qué incluye

| Área | Funcionalidades |
|---|---|
| **Viajes** | Publicar rides, buscar por ruta, solicitar cupo, ubicación en tiempo real del conductor y calificaciones entre personas |
| **Seguridad SOS** | Botón de pánico (3 s), alerta instantánea al centro de comando policial, GPS cada 5 s, despacho de agentes e historial de incidentes |
| **Verificación** | Documentos de identidad y vehículos revisados por moderadores, contactos de emergencia |
| **Telemetría** | Eventos de manejo por viaje y reporte por conductor (InfluxDB) |
| **Planes y pagos** | Plan Free, Básico y Pro para conductores, cobro de rides extra y pago con **Yappy PA**. Ver [docs/modelo-de-negocio.md](docs/modelo-de-negocio.md) |
| **Empresas (B2B)** | Organizaciones con planes Equipo y Empresa, empleados, rutas y facturas; portal propio |
| **Paneles web** | **Admin y moderación** (métricas, usuarios, documentos, suscripciones, pagos y registro de auditoría), **centro de comando policial** en tiempo real y **portal de empresas** |
| **Apps móviles** | App de **conductor** y app de **pasajero** (Expo, React Native), con sesión persistente y renovación automática del token |
| **Operación** | Despliegue con un comando y reversión automática, respaldos verificados, `GET /health/ready` y Swagger en `/api/docs` |

## Arquitectura en una imagen

```mermaid
flowchart LR
    M(["Apps móviles<br/>conductor · pasajero"]) -->|HTTPS| C["Caddy<br/>TLS automático"]
    W(["Paneles web<br/>admin · policía · empresa"]) -->|HTTPS| C
    C --> A["API<br/>NestJS · Fastify<br/>REST + Socket.IO"]
    A --> P[("PostgreSQL + PostGIS")]
    P -.->|LISTEN / NOTIFY| A
    A --> R[("Redis<br/>caché y colas")]
    A --> S[("MinIO · S3<br/>documentos y fotos")]
    A --> I[("InfluxDB<br/>telemetría")]
    A -.-> X["Ntfy · Resend · Yappy PA"]
```

Más detalle (estructura del monorepo, flujo SOS, roles y modelo de datos) en [docs/arquitectura.md](docs/arquitectura.md).

## Stack

- `apps/api`: NestJS 11 y Fastify, `pg` (SQL directo), Bull, Socket.IO y autenticación propia (JWT y refresh rotativo).
- `apps/web-admin`, `apps/web-policia`: Next.js 15, TanStack Query, Tailwind CSS y Leaflet. `apps/web-empresa`: Next.js 16.
- `apps/mobile-conductor`, `apps/mobile-pasajero`: React Native con Expo SDK 54 y Expo Router.
- `apps/web`: sitio público (landing).
- `packages/*`: tipos, utilidades, configuración y cliente de tiempo real compartidos.
- Datos: PostgreSQL 16 con PostGIS 3.5, Redis 7, MinIO e InfluxDB 3.
- Pruebas: Jest y tests de integración contra servicios reales.

## Levantar

```bash
pnpm install
cp .env.example .env                    # cambia los secretos
docker compose up -d                    # Postgres :5436 · Redis :6380 · MinIO :9000
pnpm db:migrate && pnpm db:seed         # esquema y usuarios de desarrollo
pnpm --filter "./packages/*" build && pnpm --filter @poolsar/api build
pnpm dev:api                            # http://localhost:4001/api/docs
```

Paneles en desarrollo: `pnpm dev:web-admin` (http://localhost:3010) y `pnpm dev:web-policia` (http://localhost:3020). Usuarios de prueba (contraseña `Poolsar@2025!`): `admin1@`, `agente1@`, `conductor1@` y `pasajero1@poolsar.dev`.

### Servicios opcionales

| Servicio | Cómo se activa | Documentación |
|---|---|---|
| Pagos con Yappy PA | Variables `YAPPY_*` | [docs/integracion-yappy.md](docs/integracion-yappy.md) |
| Correo (recuperar contraseña) | `RESEND_API_KEY` | [docs/operacion.md](docs/operacion.md) |
| Notificaciones push | `NTFY_URL` | [docs/operacion.md](docs/operacion.md) |
| Almacenamiento en S3 en vez de MinIO | `MINIO_ENDPOINT`, `S3_*` | [docs/operacion.md](docs/operacion.md) |
| WhatsApp, SMS y eFactura | `WHATSAPP_*`, `BULKSMS_TOKEN`, `EFACTURA_*` | [docs/operacion.md](docs/operacion.md) |

Todas las variables, el despliegue en un servidor y los builds móviles están en [docs/operacion.md](docs/operacion.md).

## Tests

```bash
docker compose up -d && pnpm test:integration   # contra Postgres, Redis y MinIO reales
pnpm lint && pnpm typecheck
```

Sin infraestructura, `pnpm --filter @poolsar/api test` omite las suites de integración.

## Documentación

| Documento | Contenido |
|---|---|
| [docs/arquitectura.md](docs/arquitectura.md) | Componentes, estructura del monorepo, roles, flujo SOS, migraciones y modelo de datos |
| [docs/modelo-de-negocio.md](docs/modelo-de-negocio.md) | Planes de conductores y de organizaciones, límites y cobros |
| [docs/operacion.md](docs/operacion.md) | Desarrollo local, variables de entorno, despliegue, respaldos, pruebas y builds móviles |
| [docs/integracion-yappy.md](docs/integracion-yappy.md) | Pagos con Yappy PA: configuración y flujo |
| [docs/migracion-monolito.md](docs/migracion-monolito.md) | Qué cambió respecto a Supabase, decisiones y deuda conocida |
| [docs/despliegue-vps.md](docs/despliegue-vps.md) | Guía histórica de despliegue (previa al monolito) |
| [docs/capturas/README.md](docs/capturas/README.md) | Capturas de cada aplicación |
| [CHANGELOG.md](CHANGELOG.md) | Historial de cambios |

## Licencia

[GNU GPL-3.0](LICENSE). Puedes usar, estudiar, modificar y redistribuir este software libremente; las versiones modificadas que distribuyas tienen que publicar su código fuente bajo la misma licencia.
