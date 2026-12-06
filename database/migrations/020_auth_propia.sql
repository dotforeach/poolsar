-- =============================================================================
-- poolsar — Migration 020: autenticación propia (reemplaza GoTrue / auth.users)
-- =============================================================================
-- auth_credentials.auth_id es el mismo UUID que public.users.auth_id y que el
-- claim `sub` del JWT, de modo que los tokens y las FKs existentes no cambian.
-- password_hash admite los hashes bcrypt ($2a$/$2b$) de GoTrue tal cual: ver
-- docs/migracion-monolito.md para importar auth.users de una instalación previa.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.auth_credentials (
  auth_id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Siempre en minúsculas: la API normaliza y el CHECK lo garantiza.
  email               TEXT        NOT NULL CHECK (email = lower(email)),
  phone               TEXT,
  password_hash       TEXT        NOT NULL,
  -- Claims del JWT: user_role, organizacion_id... (mismo lugar que en Supabase)
  app_metadata        JSONB       NOT NULL DEFAULT '{}'::jsonb,
  user_metadata       JSONB       NOT NULL DEFAULT '{}'::jsonb,
  email_confirmed_at  TIMESTAMPTZ DEFAULT NOW(),
  banned_until        TIMESTAMPTZ,
  last_sign_in_at     TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS auth_credentials_email_key
  ON public.auth_credentials (email);

-- Refresh tokens rotativos. Se guarda solo el hash (SHA-256); el valor en claro
-- sale una única vez hacia el cliente. `family_id` agrupa la cadena de rotación:
-- si se reutiliza un token ya rotado, se revoca toda la familia.
CREATE TABLE IF NOT EXISTS public.auth_refresh_tokens (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_id     UUID        NOT NULL REFERENCES public.auth_credentials(auth_id) ON DELETE CASCADE,
  family_id   UUID        NOT NULL,
  token_hash  TEXT        NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_refresh_auth   ON public.auth_refresh_tokens (auth_id);
CREATE INDEX IF NOT EXISTS idx_auth_refresh_family ON public.auth_refresh_tokens (family_id);

-- Recuperación de contraseña: token de un solo uso con expiración corta.
CREATE TABLE IF NOT EXISTS public.auth_password_resets (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_id     UUID        NOT NULL REFERENCES public.auth_credentials(auth_id) ON DELETE CASCADE,
  token_hash  TEXT        NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_resets_auth ON public.auth_password_resets (auth_id);

COMMENT ON TABLE public.auth_credentials IS
  'Credenciales de login (reemplaza auth.users de Supabase). auth_id = users.auth_id = JWT sub.';
COMMENT ON TABLE public.auth_refresh_tokens IS
  'Refresh tokens rotativos; solo hash. Reuso de un token rotado revoca la familia.';

-- Estas tablas contienen hashes: nadie salvo el dueño (la API) debe leerlas.
ALTER TABLE public.auth_credentials    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_password_resets ENABLE ROW LEVEL SECURITY;
