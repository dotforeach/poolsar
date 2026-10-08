-- =============================================================================
-- poolsar — Migration 000: compatibilidad con PostgreSQL plano (sin Supabase)
-- =============================================================================
-- Las migraciones 001-019 se escribieron para Supabase y asumen:
--   · los roles anon / authenticated / service_role
--   · las funciones auth.uid() y auth.role()
-- En el monolito no existe GoTrue ni PostgREST. Este shim define esos objetos
-- para que las migraciones corran sin cambios. La API se conecta como dueña de
-- las tablas, por lo que RLS no se aplica; la autorización vive en la API.
-- Se elimina cuando se depuren las políticas RLS (ver docs/MIGRACION-MONOLITO.md).
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN;
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS auth;

-- Mismas fuentes que usa PostgREST: claims del JWT en GUCs de la sesión.
CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.role', true), '')
$$;

GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid(), auth.role() TO anon, authenticated, service_role;
