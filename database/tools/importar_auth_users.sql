-- =============================================================================
-- poolsar — Importar usuarios de GoTrue (Supabase) a la autenticación propia
-- =============================================================================
-- Conserva los UUID (auth_id = JWT sub = users.auth_id) y los hashes bcrypt de GoTrue:
-- los usuarios inician sesión con su contraseña de siempre, sin restablecerla.
--
-- Procedimiento (BD nueva ya migrada con `pnpm db:migrate`):
--   1. Copia la tabla de origen a la BD nueva, en el esquema `auth`:
--        pg_dump "$ORIGEN" --table=auth.users --data-only --column-inserts \
--          | sed 's/INSERT INTO auth.users/INSERT INTO auth.users_origen/' > /tmp/users.sql
--      (o crea auth.users_origen con las columnas de abajo y cárgala por COPY)
--   2. Ejecuta este script:  psql "$DESTINO" -f database/tools/importar_auth_users.sql
--   3. Verifica el resumen que imprime y elimina auth.users_origen.
--
-- Columnas usadas de auth.users_origen: id, email, phone, encrypted_password,
-- email_confirmed_at, raw_app_meta_data, raw_user_meta_data, banned_until, created_at, updated_at.
--
-- Los usuarios sin email o sin contraseña (cuentas solo-teléfono/OAuth) NO se importan:
-- se listan al final para decidir qué hacer con ellos.
-- =============================================================================
BEGIN;

INSERT INTO public.auth_credentials
  (auth_id, email, phone, password_hash, app_metadata, user_metadata,
   email_confirmed_at, banned_until, created_at, updated_at)
SELECT o.id,
       lower(btrim(o.email)),
       NULLIF(btrim(o.phone), ''),
       o.encrypted_password,
       COALESCE(o.raw_app_meta_data, '{}'::jsonb),
       COALESCE(o.raw_user_meta_data, '{}'::jsonb),
       o.email_confirmed_at,
       o.banned_until,
       COALESCE(o.created_at, now()),
       COALESCE(o.updated_at, now())
  FROM auth.users_origen o
 WHERE o.email IS NOT NULL AND btrim(o.email) <> ''
   AND o.encrypted_password IS NOT NULL AND o.encrypted_password <> ''
ON CONFLICT (auth_id) DO NOTHING;

-- Resumen
SELECT (SELECT count(*) FROM auth.users_origen)                                   AS en_origen,
       (SELECT count(*) FROM public.auth_credentials)                             AS importados,
       (SELECT count(*) FROM public.users u
         WHERE NOT EXISTS (SELECT 1 FROM public.auth_credentials c WHERE c.auth_id = u.auth_id)) AS usuarios_sin_login;

-- Usuarios de public.users que quedaron sin credenciales (revisar uno a uno)
SELECT u.id, u.email, u.role FROM public.users u
 WHERE NOT EXISTS (SELECT 1 FROM public.auth_credentials c WHERE c.auth_id = u.auth_id);

COMMIT;
