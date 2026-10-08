# poolsar v0.1.0 — Base de Datos

Stack: PostgreSQL 16 + PostGIS 3.5 (plano; sin Supabase desde la rama poolsar_monolitic)

## Estructura de migraciones

```
database/
├── migrations/
│   ├── 001_extensions_and_enums.sql      — Extensiones UUID, PostGIS, pgcrypto y todos los tipos ENUM
│   ├── 002_usuarios_y_perfiles.sql        — Tabla users + perfiles de los 5 roles
│   ├── 003_vehiculos_y_suscripciones.sql  — Vehículos, suscripciones $30/mes y pagos
│   ├── 004_rides_y_geolocalizacion.sql    — Rides, solicitudes, tracking GPS en tiempo real
│   ├── 005_sos_y_policia.sql             — Alertas SOS, historial GPS y despachos de policía
│   ├── 006_telemetria_incidentes_notificaciones.sql — Telemetría, incidentes y notificaciones
│   └── 007_triggers_y_funciones.sql       — Triggers automáticos y funciones de negocio
├── policies/
│   └── 008_row_level_security.sql         — RLS para los 5 roles
└── seeds/
    └── 009_seed_desarrollo.sql            — Datos de prueba (NO ejecutar en producción)
```

## Orden de ejecución

Las migraciones deben ejecutarse en orden numérico:

```bash
# Con psql directamente
psql $DATABASE_URL -f migrations/001_extensions_and_enums.sql
psql $DATABASE_URL -f migrations/002_usuarios_y_perfiles.sql
psql $DATABASE_URL -f migrations/003_vehiculos_y_suscripciones.sql
psql $DATABASE_URL -f migrations/004_rides_y_geolocalizacion.sql
psql $DATABASE_URL -f migrations/005_sos_y_policia.sql
psql $DATABASE_URL -f migrations/006_telemetria_incidentes_notificaciones.sql
psql $DATABASE_URL -f migrations/007_triggers_y_funciones.sql
psql $DATABASE_URL -f policies/008_row_level_security.sql

# Solo en desarrollo
psql $DATABASE_URL -f seeds/009_seed_desarrollo.sql
```

## Los 5 roles y sus permisos clave

| Rol             | Rides | Suscripción | SOS | Moderación | Métricas | Config |
|-----------------|-------|-------------|-----|------------|----------|--------|
| conductor       | ✅    | Solo propia  | ✅  | ❌         | Propia   | ❌     |
| pasajero        | Solo públicos | ❌  | ✅  | ❌         | ❌       | ❌     |
| moderador       | ✅ lectura | ❌     | ❌  | ✅         | Básicas  | ❌     |
| agente_policia  | ❌    | ❌          | ✅ total | ❌      | ❌       | ❌     |
| administrador   | ✅    | ✅ total    | ✅  | ✅         | ✅ total | ✅     |

## Tablas críticas de seguridad

- **sos_alertas**: monitoreada por agentes via WebSocket (LISTEN/NOTIFY, migración 023). Datos del afectado
  denormalizados para acceso inmediato sin joins adicionales.
- **ubicaciones_tiempo_real**: se limpia automáticamente cada 24h.
  Los datos históricos se envían a InfluxDB 3 Core.
- **audit_log**: solo visible para administradores. Registra todas las acciones críticas.

## Lógica de suscripción

- 60 rides por mes, no acumulables al mes siguiente.
- El trigger `trg_rides_descontar_suscripcion` descuenta automáticamente
  cuando el ride cambia a estado `en_camino_pasajero`.
- Si el conductor no tiene suscripción activa o rides disponibles,
  el update falla con error P0001.

## Telemetría

- Los **eventos relevantes** (frenadas, excesos de velocidad) se guardan
  en `telemetria_eventos` (PostgreSQL).
- Los **datos de series de tiempo** (posición cada segundo, acelerómetro)
  van a **InfluxDB 3 Core** desde el backend NestJS.
- Al completar un ride, el backend genera un `telemetria_resumen_ride`
  que actualiza el `driving_score` del conductor (promedio móvil 20 rides).
