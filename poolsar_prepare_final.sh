#!/bin/bash
# poolsar — preparar ZIP final reproducible
# Ejecutar desde cualquier directorio

BASE="/home/neox/Documents/freelance/atheneox/poolsar/poolsar_v0.1.0_4/poolsar_v0.1.0"
DB_DIR="$BASE/database"
MIGRATIONS_DIR="$DB_DIR/migrations"
SEEDS_DIR="$DB_DIR/seeds"

echo "================================================"
echo " poolsar — preparando release reproducible"
echo "================================================"

mkdir -p "$MIGRATIONS_DIR" "$SEEDS_DIR"

# -------------------------------------------------------
# MIGRACIÓN 016 — fixes del entorno local
# -------------------------------------------------------
echo ""
echo "[1/5] Creando migración 016..."

cat > "$MIGRATIONS_DIR/016_fixes_local_env.sql" << 'SQL'
-- =============================================================================
-- poolsar — Migración 016: Fixes entorno local
-- Corrige todos los problemas encontrados durante el setup inicial
-- =============================================================================

-- 1. Roles requeridos por PostgREST/Supabase (idempotente)
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_admin') THEN
    CREATE ROLE supabase_admin NOLOGIN SUPERUSER;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    CREATE ROLE supabase_auth_admin NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_storage_admin') THEN
    CREATE ROLE supabase_storage_admin NOLOGIN;
  END IF;
END $$;

-- 2. Permisos PostgREST
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;

-- 3. RLS — deshabilitar en tablas que usan service_role desde el API
ALTER TABLE IF EXISTS sos_ubicaciones DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS sos_despachos DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS ubicaciones_tiempo_real DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS notificaciones DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS audit_log DISABLE ROW LEVEL SECURITY;

-- 4. Función buscar_rides_cercanos con parámetro correcto (p_radio_metros)
DROP FUNCTION IF EXISTS buscar_rides_cercanos CASCADE;

CREATE OR REPLACE FUNCTION buscar_rides_cercanos(
  p_origen_lat    NUMERIC,
  p_origen_lng    NUMERIC,
  p_radio_metros  INTEGER DEFAULT 5000,
  p_fecha         DATE    DEFAULT NULL,
  p_asientos      INTEGER DEFAULT 1,
  p_solo_mujeres  BOOLEAN DEFAULT false
)
RETURNS TABLE (
  id UUID, conductor_id UUID, vehiculo_id UUID,
  origen_nombre TEXT, origen_direccion TEXT, origen_lat NUMERIC, origen_lng NUMERIC,
  destino_nombre TEXT, destino_direccion TEXT, destino_lat NUMERIC, destino_lng NUMERIC,
  ruta_distancia_km NUMERIC, ruta_duracion_min INTEGER,
  asientos_disponibles INTEGER, asientos_ocupados INTEGER,
  hora_salida TIMESTAMPTZ, precio_sugerido NUMERIC, notas TEXT,
  conductor_nombre TEXT, conductor_rating NUMERIC, conductor_foto TEXT,
  vehiculo_marca TEXT, vehiculo_modelo TEXT, vehiculo_color TEXT, vehiculo_placa TEXT,
  distancia_origen_km NUMERIC, conductor_verificado BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.id, r.conductor_id, r.vehiculo_id,
    r.origen_nombre, r.origen_direccion, r.origen_lat, r.origen_lng,
    r.destino_nombre, r.destino_direccion, r.destino_lat, r.destino_lng,
    r.ruta_distancia_km, r.ruta_duracion_min,
    r.asientos_disponibles, r.asientos_ocupados,
    r.hora_salida, r.precio_sugerido, r.notas,
    u.full_name AS conductor_nombre,
    c.rating_promedio AS conductor_rating,
    u.avatar_url AS conductor_foto,
    v.marca AS vehiculo_marca, v.modelo AS vehiculo_modelo,
    v.color AS vehiculo_color, v.placa AS vehiculo_placa,
    ROUND((ST_Distance(
      r.origen_geom::geography,
      ST_SetSRID(ST_MakePoint(p_origen_lng, p_origen_lat), 4326)::geography
    ) / 1000)::NUMERIC, 2) AS distancia_origen_km,
    (c.antecedentes_verificados AND c.licencia_verificada = 'aprobado') AS conductor_verificado
  FROM rides r
  JOIN conductores c ON c.id = r.conductor_id
  JOIN users u ON u.id = c.user_id
  JOIN vehiculos v ON v.id = r.vehiculo_id
  WHERE r.estado = 'publicado'
    AND r.asientos_disponibles - r.asientos_ocupados >= p_asientos
    AND (p_solo_mujeres = false OR r.solo_mujeres = true)
    AND (p_fecha IS NULL OR DATE(r.hora_salida) = p_fecha)
    AND ST_DWithin(
      r.origen_geom::geography,
      ST_SetSRID(ST_MakePoint(p_origen_lng, p_origen_lat), 4326)::geography,
      p_radio_metros
    )
  ORDER BY distancia_origen_km ASC;
END;
$$ LANGUAGE plpgsql;

-- 5. Trigger fn_notificar_calificacion_pendiente arreglado
CREATE OR REPLACE FUNCTION fn_notificar_calificacion_pendiente()
RETURNS TRIGGER AS $$
DECLARE
  v_conductor_user_id UUID;
BEGIN
  SELECT c.user_id INTO v_conductor_user_id
  FROM conductores c
  WHERE c.id = NEW.conductor_id;

  IF v_conductor_user_id IS NOT NULL THEN
    INSERT INTO public.notificaciones (user_id, tipo, titulo, cuerpo, datos)
    VALUES (
      v_conductor_user_id,
      'calificacion_recibida',
      '¿Cómo estuvo el viaje?',
      'Califica a tus pasajeros para mantener la comunidad segura.',
      jsonb_build_object('ride_id', NEW.id, 'accion', 'calificar_pasajeros')
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Re-habilitar triggers en rides
ALTER TABLE rides ENABLE TRIGGER ALL;

-- 6. Grants para tablas futuras
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO authenticated;

SELECT '016_fixes_local_env aplicada correctamente' AS status;
SQL

echo "   OK — 016_fixes_local_env.sql"

# -------------------------------------------------------
# SEED CORREGIDO
# -------------------------------------------------------
echo ""
echo "[2/5] Creando seed corregido..."

cat > "$SEEDS_DIR/001_seed_local.sql" << 'SQL'
-- =============================================================================
-- poolsar — Seed local de desarrollo
-- UUIDs estándar válidos para @IsUUID() de class-validator
-- Contraseña todos: Poolsar@2025!
-- =============================================================================

-- Limpiar datos previos (orden correcto por FK)
SET session_replication_role = replica;
DELETE FROM public.calificaciones WHERE TRUE;
DELETE FROM public.ride_pasajeros WHERE TRUE;
DELETE FROM public.ride_solicitudes WHERE TRUE;
DELETE FROM public.rides WHERE TRUE;
DELETE FROM public.vehiculos WHERE TRUE;
DELETE FROM public.suscripciones WHERE TRUE;
DELETE FROM public.agentes_policia WHERE TRUE;
DELETE FROM public.moderadores WHERE TRUE;
DELETE FROM public.administradores WHERE TRUE;
DELETE FROM public.conductores WHERE TRUE;
DELETE FROM public.pasajeros WHERE TRUE;
DELETE FROM public.users WHERE TRUE;
DELETE FROM auth.identities WHERE TRUE;
DELETE FROM auth.users WHERE TRUE;
SET session_replication_role = DEFAULT;

-- =============================================================================
-- AUTH.USERS (GoTrue)
-- Hash bcrypt de "Poolsar@2025!"
-- =============================================================================
INSERT INTO auth.users (
  id, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, aud, role
) VALUES
-- conductor1
(
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'conductor1@poolsar.dev',
  '$2a$10$PH4J9qvgRDq3OWuTEDHPLOcZl7TfDpABzE0JiLI3RX7oH9NlGgVlm',
  NOW(),
  '{"provider":"email","providers":["email"],"user_role":"conductor"}',
  '{"full_name":"Carlos Méndez López"}',
  NOW(), NOW(), '', 'authenticated', 'authenticated'
),
-- pasajero1
(
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'pasajero1@poolsar.dev',
  '$2a$10$PH4J9qvgRDq3OWuTEDHPLOcZl7TfDpABzE0JiLI3RX7oH9NlGgVlm',
  NOW(),
  '{"provider":"email","providers":["email"],"user_role":"pasajero"}',
  '{"full_name":"Ana García Ruiz"}',
  NOW(), NOW(), '', 'authenticated', 'authenticated'
),
-- moderador1
(
  'cccccccc-cccc-cccc-cccc-cccccccccccc',
  'moderador1@poolsar.dev',
  '$2a$10$PH4J9qvgRDq3OWuTEDHPLOcZl7TfDpABzE0JiLI3RX7oH9NlGgVlm',
  NOW(),
  '{"provider":"email","providers":["email"],"user_role":"moderador"}',
  '{"full_name":"Pedro Moderador"}',
  NOW(), NOW(), '', 'authenticated', 'authenticated'
),
-- agente1
(
  'dddddddd-dddd-dddd-dddd-dddddddddddd',
  'agente1@poolsar.dev',
  '$2a$10$PH4J9qvgRDq3OWuTEDHPLOcZl7TfDpABzE0JiLI3RX7oH9NlGgVlm',
  NOW(),
  '{"provider":"email","providers":["email"],"user_role":"agente_policia"}',
  '{"full_name":"Luis Agente PNC"}',
  NOW(), NOW(), '', 'authenticated', 'authenticated'
),
-- admin1
(
  'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  'admin1@poolsar.dev',
  '$2a$10$PH4J9qvgRDq3OWuTEDHPLOcZl7TfDpABzE0JiLI3RX7oH9NlGgVlm',
  NOW(),
  '{"provider":"email","providers":["email"],"user_role":"administrador"}',
  '{"full_name":"Admin poolsar"}',
  NOW(), NOW(), '', 'authenticated', 'authenticated'
);

-- AUTH.IDENTITIES (requerido por GoTrue v2)
INSERT INTO auth.identities (
  id, user_id, identity_data, provider, provider_id, created_at, updated_at, last_sign_in_at
) VALUES
(
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","email":"conductor1@poolsar.dev"}',
  'email', 'conductor1@poolsar.dev', NOW(), NOW(), NOW()
),
(
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","email":"pasajero1@poolsar.dev"}',
  'email', 'pasajero1@poolsar.dev', NOW(), NOW(), NOW()
),
(
  'cccccccc-cccc-cccc-cccc-cccccccccccc',
  'cccccccc-cccc-cccc-cccc-cccccccccccc',
  '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","email":"moderador1@poolsar.dev"}',
  'email', 'moderador1@poolsar.dev', NOW(), NOW(), NOW()
),
(
  'dddddddd-dddd-dddd-dddd-dddddddddddd',
  'dddddddd-dddd-dddd-dddd-dddddddddddd',
  '{"sub":"dddddddd-dddd-dddd-dddd-dddddddddddd","email":"agente1@poolsar.dev"}',
  'email', 'agente1@poolsar.dev', NOW(), NOW(), NOW()
),
(
  'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  '{"sub":"eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee","email":"admin1@poolsar.dev"}',
  'email', 'admin1@poolsar.dev', NOW(), NOW(), NOW()
);

-- =============================================================================
-- PUBLIC.USERS
-- =============================================================================
INSERT INTO public.users (
  id, auth_id, role, account_status, email, phone, phone_verified, full_name
) VALUES
(
  'a0000001-0000-0000-0000-000000000001',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'conductor', 'activo',
  'conductor1@poolsar.dev', '+50222220001', true, 'Carlos Méndez López'
),
(
  'b0000002-0000-0000-0000-000000000002',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'pasajero', 'activo',
  'pasajero1@poolsar.dev', '+50222220002', true, 'Ana García Ruiz'
),
(
  'c0000003-0000-0000-0000-000000000003',
  'cccccccc-cccc-cccc-cccc-cccccccccccc',
  'moderador', 'activo',
  'moderador1@poolsar.dev', '+50222220003', true, 'Pedro Moderador'
),
(
  'd0000004-0000-0000-0000-000000000004',
  'dddddddd-dddd-dddd-dddd-dddddddddddd',
  'agente_policia', 'activo',
  'agente1@poolsar.dev', '+50222220004', true, 'Luis Agente PNC'
),
(
  'e0000005-0000-0000-0000-000000000005',
  'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  'administrador', 'activo',
  'admin1@poolsar.dev', '+50222220005', true, 'Admin poolsar'
);

-- =============================================================================
-- PERFILES
-- =============================================================================
INSERT INTO public.conductores (
  id, user_id, licencia_numero, licencia_tipo, licencia_vence,
  licencia_verificada, antecedentes_verificados, driving_score, rating_promedio
) VALUES (
  'f0000001-0000-0000-0000-000000000001',
  'a0000001-0000-0000-0000-000000000001',
  'L-0012345', 'B', '2027-12-31',
  'aprobado', true, 95.5, 4.8
);

INSERT INTO public.pasajeros (id, user_id) VALUES (
  'f0000002-0000-0000-0000-000000000002',
  'b0000002-0000-0000-0000-000000000002'
);

INSERT INTO public.moderadores (id, user_id) VALUES (
  'f0000003-0000-0000-0000-000000000003',
  'c0000003-0000-0000-0000-000000000003'
);

INSERT INTO public.agentes_policia (
  id, user_id, badge_numero, unidad, turno, activo_turno
) VALUES (
  'f0000004-0000-0000-0000-000000000004',
  'd0000004-0000-0000-0000-000000000004',
  'AG-0044', 'Unidad Central', 'manana', true
);

INSERT INTO public.administradores (id, user_id) VALUES (
  'f0000005-0000-0000-0000-000000000005',
  'e0000005-0000-0000-0000-000000000005'
);

-- =============================================================================
-- VEHÍCULO
-- =============================================================================
INSERT INTO public.vehiculos (
  id, conductor_id, marca, modelo, anio, color, placa,
  capacidad_pasajeros, estado_verificacion, activo
) VALUES (
  'f0000010-0000-0000-0000-000000000010',
  'f0000001-0000-0000-0000-000000000001',
  'Toyota', 'Corolla', 2020, 'Gris Plata', 'P-123456',
  4, 'aprobado', true
);

-- =============================================================================
-- SUSCRIPCIÓN
-- =============================================================================
INSERT INTO public.suscripciones (
  id, conductor_id, plan_tipo, rides_disponibles, rides_usados,
  periodo_inicio, periodo_fin, estado, metodo_pago, monto
) VALUES (
  'f0000020-0000-0000-0000-000000000020',
  'f0000001-0000-0000-0000-000000000001',
  'basico', 60, 0,
  DATE_TRUNC('month', NOW()),
  DATE_TRUNC('month', NOW()) + INTERVAL '1 month' - INTERVAL '1 day',
  'activa', 'stripe', 30.00
);

-- =============================================================================
-- RIDE de ejemplo
-- =============================================================================
INSERT INTO public.rides (
  id, conductor_id, vehiculo_id, suscripcion_id,
  origen_nombre, origen_direccion, origen_lat, origen_lng,
  destino_nombre, destino_direccion, destino_lat, destino_lng,
  asientos_disponibles, hora_salida, precio_sugerido, estado, pin_verificacion
) VALUES (
  'f0000030-0000-0000-0000-000000000030',
  'f0000001-0000-0000-0000-000000000001',
  'f0000010-0000-0000-0000-000000000010',
  'f0000020-0000-0000-0000-000000000020',
  'Zona 10, Ciudad de Guatemala', 'Av. Reforma 1-50, Zona 10',
  14.6349, -90.5069,
  'Zona 1, Ciudad de Guatemala', '6a Av. 11-02, Zona 1',
  14.5893, -90.5175,
  3, NOW() + INTERVAL '1 day', 15.00, 'publicado', '1234'
);

SELECT 'Seed local aplicado correctamente' AS status;
SQL

echo "   OK — 001_seed_local.sql"

# -------------------------------------------------------
# .ENV COMPLETO
# -------------------------------------------------------
echo ""
echo "[3/5] Creando .env completo..."

cat > "$BASE/.env" << 'ENVEOF'
# =============================================================================
# poolsar — Variables de entorno desarrollo local
# IMPORTANTE: Cambiar todos los secrets antes de producción
# =============================================================================

# PostgreSQL
POSTGRES_USER=postgres
POSTGRES_PASSWORD=poolsar_local_2025
POSTGRES_DB=poolsar
DATABASE_URL=postgresql://postgres:poolsar_local_2025@localhost:5432/poolsar

# JWT / Supabase Auth
JWT_SECRET=poolsar_jwt_secret_local_2025_super_seguro
SUPABASE_JWT_SECRET=poolsar_jwt_secret_local_2025_super_seguro
GOTRUE_JWT_SECRET=poolsar_jwt_secret_local_2025_super_seguro

# Supabase URLs (sin Kong)
SUPABASE_URL=http://localhost:9999
SUPABASE_REST_URL=http://localhost:3001
SUPABASE_STORAGE_URL=http://localhost:5000

# Tokens pre-generados con el JWT_SECRET de arriba
# role: service_role
SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2UiLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MTkwMDAwMDAwMH0.kE1xdQKHu6ZeGKhr5IfDf2BkoLtDG9C-lFfOvHxkoGw
# role: anon
ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE5MDAwMDAwMDB9.SOa7zevrHO1qNUzvqsWWfAQQwjik3trSkd2jKIgIvic

# API NestJS
PORT=4001
NODE_ENV=development
API_PREFIX=api/v1
THROTTLE_TTL=60
THROTTLE_LIMIT=100

# JWT API (para firmar tokens propios)
JWT_API_SECRET=poolsar_api_jwt_secret_local_2025
JWT_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d

# Valkey (Redis compatible)
REDIS_URL=redis://localhost:6379
REDIS_HOST=localhost
REDIS_PORT=6379

# MinIO (Object Storage)
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=poolsar_minio_local
MINIO_SECRET_KEY=poolsar_minio_secret_local_2025
MINIO_BUCKET=poolsar-media
MINIO_USE_SSL=false

# InfluxDB (Telemetría)
INFLUXDB_URL=http://localhost:8087
INFLUXDB_TOKEN=poolsar_influx_token_local_2025
INFLUXDB_ORG=poolsar
INFLUXDB_BUCKET=telemetria

# Ntfy (Notificaciones push)
NTFY_URL=http://localhost:8082
NTFY_TOPIC_SOS=poolsar-sos-local
NTFY_TOPIC_RIDES=poolsar-rides-local
NTFY_TOPIC_ADMIN=poolsar-admin-local

# OSRM (Rutas)
OSRM_URL=http://localhost:5000

# Nominatim (Geocodificación)
NOMINATIM_URL=http://localhost:7070

# Stripe (usar test keys)
STRIPE_SECRET_KEY=sk_test_REEMPLAZAR_CON_TU_KEY
STRIPE_WEBHOOK_SECRET=whsec_REEMPLAZAR_CON_TU_SECRET
STRIPE_PRICE_BASICO=price_REEMPLAZAR
STRIPE_PRICE_PRO=price_REEMPLAZAR

# App URLs
WEB_ADMIN_URL=http://localhost:3010
WEB_POLICIA_URL=http://localhost:3020
MOBILE_DEEP_LINK=poolsar://

# Logs
LOG_LEVEL=debug
ENVEOF

echo "   OK — .env"

# -------------------------------------------------------
# SCRIPT DE ARRANQUE
# -------------------------------------------------------
echo ""
echo "[4/5] Creando scripts de arranque..."

cat > "$BASE/scripts/start_local.sh" << 'STARTEOF'
#!/bin/bash
# poolsar — arrancar entorno local completo

BASE="$(cd "$(dirname "$0")/.." && pwd)"

echo "🚀 Arrancando poolsar local..."

# 1. Docker
cd "$BASE/infra/docker"
docker compose up -d
echo "⏳ Esperando servicios Docker..."
sleep 15

# 2. Verificar PostgREST
until curl -s http://localhost:3001/ > /dev/null 2>&1; do
  echo "   Esperando PostgREST..."
  sleep 3
done
echo "✅ PostgREST listo"

# 3. Aplicar migraciones si es primera vez
if ! docker exec poolsar_db psql -U postgres -d poolsar -t -c \
  "SELECT 1 FROM public.users LIMIT 1" 2>/dev/null | grep -q 1; then
  echo "📦 Aplicando migraciones..."
  for f in "$BASE/database/migrations/"*.sql; do
    echo "   → $(basename $f)"
    docker exec -i poolsar_db psql -U postgres -d poolsar < "$f"
  done
  echo "🌱 Aplicando seed..."
  docker exec -i poolsar_db psql -U postgres -d poolsar < "$BASE/database/seeds/001_seed_local.sql"
fi

# 4. Compilar API si no hay dist
if [ ! -f "$BASE/apps/api/dist/main.js" ]; then
  echo "🔨 Compilando API..."
  cd "$BASE/apps/api"
  ./node_modules/.bin/tsc -p tsconfig.json 2>/dev/null
fi

# 5. Arrancar API
echo "🔌 Arrancando API..."
cd "$BASE/apps/api"
set -a && source "$BASE/.env"
export SUPABASE_URL=http://localhost:9999
export SUPABASE_REST_URL=http://localhost:3001
set +a

node dist/main.js &
sleep 5

echo ""
echo "✅ poolsar corriendo:"
echo "   API:     http://localhost:4001/api/v1"
echo "   Swagger: http://localhost:4001/api/docs"
echo ""
echo "   Ejecuta: bash test_endpoints.sh"
STARTEOF

chmod +x "$BASE/scripts/start_local.sh"
mkdir -p "$BASE/scripts"
mv "$BASE/scripts/start_local.sh" "$BASE/scripts/start_local.sh" 2>/dev/null || true

# Re-crear con mkdir
mkdir -p "$BASE/scripts"
cat > "$BASE/scripts/start_local.sh" << 'STARTEOF'
#!/bin/bash
BASE="$(cd "$(dirname "$0")/.." && pwd)"
echo "🚀 Arrancando poolsar local..."
cd "$BASE/infra/docker"
docker compose up -d
echo "⏳ Esperando servicios (20s)..."
sleep 20
until curl -s http://localhost:3001/ > /dev/null 2>&1; do
  echo "   Esperando PostgREST..."
  sleep 3
done
echo "✅ PostgREST listo"
if ! docker exec poolsar_db psql -U postgres -d poolsar -t -c \
  "SELECT 1 FROM public.users LIMIT 1" 2>/dev/null | grep -q 1; then
  echo "📦 Primera vez — aplicando migraciones y seed..."
  for f in "$BASE/database/migrations/"*.sql; do
    echo "   → $(basename $f)"
    docker exec -i poolsar_db psql -U postgres -d poolsar < "$f"
  done
  docker exec -i poolsar_db psql -U postgres -d poolsar \
    < "$BASE/database/seeds/001_seed_local.sql"
fi
if [ ! -f "$BASE/apps/api/dist/main.js" ]; then
  echo "🔨 Compilando API..."
  cd "$BASE/apps/api"
  ./node_modules/.bin/tsc -p tsconfig.json 2>/dev/null
fi
echo "🔌 Arrancando API..."
cd "$BASE/apps/api"
set -a && source "$BASE/.env"
export SUPABASE_URL=http://localhost:9999
export SUPABASE_REST_URL=http://localhost:3001
set +a
node dist/main.js
STARTEOF

chmod +x "$BASE/scripts/start_local.sh"
echo "   OK — scripts/start_local.sh"

# -------------------------------------------------------
# ZIP FINAL
# -------------------------------------------------------
echo ""
echo "[5/5] Creando ZIP final..."

cd "$BASE"
zip -r poolsar_v0.1.0_release.zip . \
  --exclude "*/node_modules/*" \
  --exclude "*/.next/*" \
  --exclude "*/dist/*" \
  --exclude "*.zip" \
  --exclude "*/.git/*" \
  --exclude "*/__pycache__/*" \
  -q

echo "   ZIP: $(du -sh poolsar_v0.1.0_release.zip | cut -f1)"
echo "   Ruta: $BASE/poolsar_v0.1.0_release.zip"

echo ""
echo "================================================"
echo " ✅ Release preparado"
echo ""
echo " Para arrancar desde cero en otra máquina:"
echo "   1. unzip poolsar_v0.1.0_release.zip"
echo "   2. cd poolsar_v0.1.0"
echo "   3. bash scripts/start_local.sh"
echo ""
echo " UUIDs del seed:"
echo "   conductor  user: a0000001-0000-0000-0000-000000000001"
echo "   pasajero   user: b0000002-0000-0000-0000-000000000002"
echo "   conductor  prof: f0000001-0000-0000-0000-000000000001"
echo "   pasajero   prof: f0000002-0000-0000-0000-000000000002"
echo "   agente     prof: f0000004-0000-0000-0000-000000000004"
echo "   vehiculo:        f0000010-0000-0000-0000-000000000010"
echo "================================================"
