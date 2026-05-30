#!/usr/bin/env bash
# =============================================================================
# poolsar v0.1.0 — Seeds de desarrollo
# IMPORTANTE: Solo ejecutar en entorno local de desarrollo.
# El seed (migration 012) ya se ejecuta automáticamente con pnpm db:migrate.
# Este script crea los usuarios en auth.users de Supabase primero.
# =============================================================================
set -euo pipefail

if [ -f ".env" ]; then
  export $(grep -v '^#' .env | xargs 2>/dev/null) || true
fi

DATABASE_URL="${DATABASE_URL:-postgresql://postgres:poolsar_dev_pass@localhost:54322/postgres}"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  poolsar — Seeds de desarrollo"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo "  Paso 1: Creando usuarios en auth.users..."
psql "$DATABASE_URL" -q << 'SQL'
-- Crear usuarios en auth.users de Supabase para desarrollo
-- Contraseña para todos: Poolsar@2025!  (hash bcrypt)
INSERT INTO auth.users (
  id, instance_id, aud, role, email,
  encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
VALUES
  (
    'aaaaaaaa-0001-0001-0001-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'conductor1@poolsar.dev',
    '$2a$10$PW8hxHp0U3wYRCOiMhlr4.8cSapNHqWoBSmXmkq.yK9e9E3k3NZMO',
    NOW(), NOW(), NOW(),
    '{"provider":"email","providers":["email"],"user_role":"conductor"}',
    '{"full_name":"Carlos Méndez López"}'
  ),
  (
    'bbbbbbbb-0002-0002-0002-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'pasajero1@poolsar.dev',
    '$2a$10$PW8hxHp0U3wYRCOiMhlr4.8cSapNHqWoBSmXmkq.yK9e9E3k3NZMO',
    NOW(), NOW(), NOW(),
    '{"provider":"email","providers":["email"],"user_role":"pasajero"}',
    '{"full_name":"Ana García Ruiz"}'
  ),
  (
    'cccccccc-0003-0003-0003-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'moderador1@poolsar.dev',
    '$2a$10$PW8hxHp0U3wYRCOiMhlr4.8cSapNHqWoBSmXmkq.yK9e9E3k3NZMO',
    NOW(), NOW(), NOW(),
    '{"provider":"email","providers":["email"],"user_role":"moderador"}',
    '{"full_name":"Diego Torres Vega"}'
  ),
  (
    'dddddddd-0004-0004-0004-000000000004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'agente1@poolsar.dev',
    '$2a$10$PW8hxHp0U3wYRCOiMhlr4.8cSapNHqWoBSmXmkq.yK9e9E3k3NZMO',
    NOW(), NOW(), NOW(),
    '{"provider":"email","providers":["email"],"user_role":"agente_policia"}',
    '{"full_name":"Inspector Roberto Flores"}'
  ),
  (
    'eeeeeeee-0005-0005-0005-000000000005',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'admin1@poolsar.dev',
    '$2a$10$PW8hxHp0U3wYRCOiMhlr4.8cSapNHqWoBSmXmkq.yK9e9E3k3NZMO',
    NOW(), NOW(), NOW(),
    '{"provider":"email","providers":["email"],"user_role":"administrador"}',
    '{"full_name":"Admin Sistema Poolsar"}'
  )
ON CONFLICT (id) DO NOTHING;
SQL

echo "  Paso 2: Ejecutando seed de datos de dominio (migration 012)..."
psql "$DATABASE_URL" -f "database/migrations/012_seed_desarrollo.sql" -q

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Seeds cargados."
echo ""
echo "  Usuarios de desarrollo (contraseña: Poolsar@2025!):"
echo "    conductor1@poolsar.dev  → App Conductor"
echo "    pasajero1@poolsar.dev   → App Pasajero"
echo "    moderador1@poolsar.dev  → web-admin (moderador)"
echo "    agente1@poolsar.dev     → web-policia (agente)"
echo "    admin1@poolsar.dev      → web-admin (admin)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
