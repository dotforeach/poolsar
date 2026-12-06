# Changelog — poolsar

## v0.3.1 — 2026-12-05: auditoría de dependencias y seguridad

- Actualizadas dependencias menores/parches (react-query, zustand, nativewind, maplibre, tailwind postcss, ts-jest, typescript-eslint, etc.)
- Seguridad: `next` 15.2.4 → 15.5.29 (RCE/DoS críticos) y 16.2.6 → 16.5.0; `fastify`, `@nestjs/platform-fastify`, `@fastify/static` y transitivas (`undici`, `ws`, `engine.io`, `node-forge`, `fast-uri`, `cross-spawn`, `shell-quote`, `sharp`, `js-yaml`, `zod`, `xmldom`…) parcheadas con `pnpm.overrides`
- Pendiente por requerir migración mayor: Nest 12, Next 16 en los paneles, Expo SDK 58/RN 0.88, TypeScript 7 (Nest CLI aún no lo soporta), Tailwind 4, ESLint 10, Jest 30. Sin parche disponible dentro de la major actual: `tar` 7 y `decode-uri-component` (solo tooling de build/`minio`)
- Fix: `health.controller` (tipos de `setTimeout`), mocks obsoletos de `@supabase/supabase-js` en tests, `trustProxy` con fastify 5.12, Jest transpila deps ESM-only de fastify
- Capturas de todas las apps en `docs/capturas/`
- Documentación reestructurada: README breve con tablas, diagramas Mermaid y enlaces; el detalle pasó a `docs/arquitectura.md`, `docs/operacion.md` y `docs/modelo-de-negocio.md`; archivos renombrados a minúsculas (`migracion-monolito.md`, `integracion-yappy.md`, `despliegue-vps.md`)
- Docs corregidas: precios de los planes de conductor (Free $0 · 8 rides, Básico $8 · 30, Pro $18 · 80, según migración 013), `apps/web` es la landing pública y no un esqueleto duplicado, y la licencia es GPL-3.0

## v0.3.0 — 2026-10-08 (rama `poolsar_monolitic`): arquitectura monolito, sin Supabase

Ver el detalle, las decisiones y lo pendiente en [`docs/migracion-monolito.md`](docs/migracion-monolito.md).

### Infraestructura
- PostgreSQL 16 + PostGIS plano, Redis 7 y MinIO en `docker-compose.yml`; migraciones 000–023 corren desde una BD vacía
- Un Dockerfile por app (api, web, web-admin, web-policia, web-empresa) con `turbo prune`; imagen de la API 1.1 GB → 447 MB
- `infra/docker/docker-compose.prod.yml` + Caddy (HTTPS automático): caddy, postgres, migrate, redis, minio, influxdb, ntfy, api y paneles
- `deploy.sh` con rollback automático, `backup.sh` verificado por restauración, `healthcheck.sh`; `GET /health/ready` (Postgres + Redis)
- CI: tests de integración con Postgres/Redis/MinIO reales y build de las 5 imágenes

### Backend
- Capa de datos sobre `pg` con la interfaz de PostgREST (los módulos no cambian); embeds por claves foráneas
- Autenticación propia: login, registro, refresh rotativo con detección de reuso, recuperación de contraseña, rate limiting en `/auth`
- Tiempo real propio: `LISTEN/NOTIFY` → Socket.IO con la misma autorización que las políticas RLS
- Endpoints nuevos: `GET /sos`, `/notificaciones`, `POST /rides/:id/ubicacion`, `GET /auth/reset-password`
- Comando `create-admin` para crear el primer administrador; herramienta de importación de usuarios de GoTrue conservando contraseñas
- Storage y Redis configurables (MinIO o S3); se corrigió que las colas Bull ignoraran `REDIS_URL`

### Clientes
- Paneles y apps móviles sin `supabase-js`; paquete `@poolsar/realtime`; refresh automático en móvil con renovación única
- Cookie de sesión `poolsar-access-token`

### Correcciones (ya existían)
- Búsqueda de rides, registro de conductores, enum de métodos de pago, historial SOS, logout del admin, entre otras: ver la sección 3 del documento

## v0.2.1 — 2026-04-14 (parche)

### Onboarding del conductor
- Flujo de 3 pasos al registrarse: bienvenida + planes, agregar vehículo, espera de verificación
- Estado `onboardingCompleto` persistido en SecureStore — no se vuelve a mostrar al re-abrir la app
- El registro redirige al onboarding en lugar de directo a los tabs

### Manejo de errores global
- `ErrorBoundary` que captura errores de render con pantalla de recuperación
- `NoConnectionBanner` animado — aparece al perder conexión, desaparece al recuperarla
- `SESSION_EXPIRED_EVENT` via `DeviceEventEmitter` — redirige al login automáticamente cuando el refresh token expira
- Dependencia `@react-native-community/netinfo` agregada a ambas apps mobile

### Recuperación de contraseña
- Pantalla `ForgotPasswordScreen` con estados idle/enviando/enviado/error
- Usa `supabase.auth.resetPasswordForEmail()` con deep link `poolsar://reset-password`
- Link "Olvidé mi contraseña" agregado a LoginScreen de conductor y pasajero

### Chat WhatsApp básico
- Botón 💬 WhatsApp en `DetalleRideScreen` (pasajero → conductor) durante rides activos
- Botón 💬 WhatsApp en `GestionarRideScreen` (conductor → pasajero) para solicitudes aceptadas
- Abre la app de WhatsApp con mensaje predefinido contextual

### Pantalla estado de verificación
- `EstadoVerificacionScreen` con timeline de 4 pasos del proceso
- Lista de vehículos con estado de SOAT y revisión técnica por colores
- Auto-refetch cada 30s para detectar aprobación del moderador
- Acceso desde el menú de perfil del conductor

### Exportación CSV telemetría
- Endpoint `GET /telemetry/reportes/conductor/:id/csv` con BOM para Excel
- Botón "⬇ CSV" en la página de telemetría del web-admin
- Incluye 14 columnas: fecha, ruta, score, eventos por tipo, velocidad, distancia

### Correcciones
- URL del endpoint `GET /vehicles` corregida en `EstadoVerificacionScreen`
- Duplicado `EstadoVerificacionScreen` en carpeta incorrecta eliminado
- `import type { Response }` de Express agregado al módulo de telemetría



### Modelo de negocio
- Sistema de planes Free / Básico ($8) / Pro ($18) / Equipo B2B ($60) / Empresa B2B ($120)
- Pay-per-ride $0.75 por ride extra en plan Free, cobrado mensualmente via Stripe
- Trigger automático al registrar conductor: plan Free activado inmediatamente
- Trigger por ride: descuenta del plan o registra cobro extra
- Cron job día 1 de cada mes para cobrar rides extra acumulados

### Calificaciones post-ride
- Modal de estrellas 1–5 con comentario opcional (conductor y pasajero)
- Trigger SQL que notifica a ambas partes al completar un ride
- Hook `useCalificacionPendiente` con polling cada 60s — modal automático al abrir la app

### Perfil público del conductor
- Rating con distribución de estrellas, driving score con semáforo, badges de verificación
- Historial de calificaciones recibidas con comentarios y ruta del ride

### Notificaciones in-app Realtime
- Supabase Realtime suscrito a INSERT en `notificaciones` filtrado por usuario
- `NotificacionesBell` con badge de no leídas en todos los tabs
- Navegación contextual por tipo de notificación

### Push inmediato de solicitudes
- Conductor recibe push al instante cuando un pasajero solicita su ride

### Historial de rides con filtros
- Filtros: Todos / Completados / Cancelados, paginación, pull-to-refresh
- Disponible en conductor y pasajero

### Búsqueda mejorada
- Conductores Pro aparecen primero en resultados
- Badge 🚀 Pro y badge ✓ verificado en tarjeta de búsqueda
- Toca el avatar para ver perfil público del conductor

### B2B y telemetría (web-admin)
- CRUD organizaciones B2B con asignación de conductores
- Panel de telemetría: score por conductor, gráficos de eventos, filtros

### Correcciones críticas
- 11 métodos con bug `auth_id` vs `public.users.id` corregidos
- `publicUserId` persistido en SecureStore para notificaciones Realtime correctas

## v0.1.0 — Alpha (en desarrollo)

### Base de datos
- 11 migraciones SQL para PostgreSQL 17 + PostGIS 3.5
- Row Level Security para 5 roles con políticas por tabla
- 6 triggers automáticos: updated_at, descuento de rides, ratings, driving_score, suspensión por rating bajo, contador de rides completados
- Función PostGIS `buscar_rides_cercanos` con ST_DWithin para búsqueda por proximidad
- Funciones `incrementar_asientos_ocupados` y `decrementar_asientos_ocupados`
- Seeds de desarrollo con usuarios de prueba por cada rol
- Schema Prisma completo con todos los modelos

### Backend API (NestJS 11 + Fastify)
- **Auth** — registro por rol, login, refresh token, integración Supabase Auth
- **Users** — perfiles, documentos KYC, contactos de emergencia, suspensión de cuentas
- **Vehicles** — CRUD vehículos, validación SOAT/revisión técnica, verificación por moderador
- **Rides** — crear, buscar (PostGIS), gestionar solicitudes, aceptar/rechazar, PIN verificación, iniciar/finalizar
- **SOS** — botón de pánico, datos denormalizados, actualización GPS en tiempo real
- **Telemetry** — pipeline acelerómetro → InfluxDB 3, eventos en PostgreSQL, scoring automático
- **Subscriptions** — Stripe checkout + webhooks, lógica de 60 rides no acumulables
- **Notifications** — Ntfy push, BulkSMS emergencias, Resend email, BullMQ asíncrono
- **Moderation** — cola de verificación, gestión de incidentes, estadísticas
- **Admin** — métricas financieras, audit log, gestión de roles privilegiados
- Health check endpoint sin autenticación
- Filtro global de excepciones con manejo de errores P0001 de PostgreSQL
- Swagger disponible en `/api/docs` (solo desarrollo)
- Cron jobs: vencer suscripciones, alertas de documentos/vehículos, limpiar GPS, resumen semanal

### App Mobile Conductor (React Native + Expo SDK 52)
- Login y registro de conductor
- Crear ride con mapa, selección de vehículo y validación de suscripción
- Gestionar solicitudes: aceptar/rechazar pasajeros, mostrar PIN
- Mapa en vivo con Leaflet/OSM durante el ride (tracking GPS)
- Botón SOS con confirmación de 3 segundos
- Perfil: vehículos con estados de documentos, suscripción con contador de rides
- Hook `useTelemetria`: acelerómetro → InfluxDB, detección de eventos peligrosos
- Expo Router con navegación por tabs y guards de autenticación

### App Mobile Pasajero (React Native + Expo SDK 52)
- Login y registro de pasajero
- Buscar rides por proximidad (PostGIS, radio configurable)
- Detalle de ride: info del conductor/vehículo, solicitar, verificar PIN de abordaje
- Mapa en vivo del conductor durante el viaje
- Botón SOS con confirmación de 3 segundos
- Compartir viaje en vivo con contacto de emergencia
- Perfil: contactos de emergencia, documentos de identidad
- Expo Router con tabs y guards

### Panel Web Admin (Next.js 15.2)
- Login dedicado para moderadores y administradores
- Dashboard con métricas: rides, usuarios, ingresos, SOSs, incidentes (gráficos Recharts)
- Cola de verificación: documentos KYC y vehículos pendientes
- Panel de moderación: incidentes con filtros por estado
- Gestión de roles privilegiados: crear moderadores, agentes, admins
- Audit log completo
- Middleware de protección de rutas por rol
- QueryClient provider para TanStack Query

### Panel Web Policía (Next.js 15.2)
- Login dedicado con diseño oscuro para turno policial
- Mapa SOS en tiempo real con Leaflet: pines animados, popups con datos del afectado, botón de llamada directa
- Panel lateral con lista de alertas activas + filtros
- Historial de incidentes cerrados
- Supabase Realtime: nuevas alertas aparecen sin recargar
- Sonido de alerta al recibir nuevo SOS
- Middleware de protección: solo agente_policia y administrador

### Infraestructura
- Docker Compose de desarrollo con 12 servicios
- Docker Compose de producción con Caddy HTTPS automático
- Caddyfile con subdominios por servicio
- Grafana con datasources provisionados (InfluxDB + PostgreSQL)
- Dashboard de telemetría con 7 paneles
- Ntfy server.yml configurado
- Dockerfile de producción multi-stage para la API

### Documentación
- Colección Postman completa con todos los endpoints y variables por rol
- Guía de despliegue a producción (VPS Hetzner)
- Checklist pre-lanzamiento
- README por app con instrucciones de inicio

### Packages compartidos
- `@poolsar/types` — todos los tipos TypeScript del dominio
- `@poolsar/config` — constantes de negocio (suscripción, rides, SOS, telemetría)
- `@poolsar/utils` — funciones compartidas (fechas, geo, validaciones, SMS, scoring)
