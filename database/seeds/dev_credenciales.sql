-- =============================================================================
-- poolsar — Credenciales de DESARROLLO para los usuarios sembrados
-- =============================================================================
-- Crea login (contraseña Poolsar@2025!) para todo public.users que aún no lo
-- tenga. NUNCA ejecutar en producción: scripts/db-seed.sh lo bloquea.
-- crypt(..., gen_salt('bf')) produce hashes bcrypt $2a$ válidos para la API.
-- =============================================================================
INSERT INTO public.auth_credentials (auth_id, email, phone, password_hash, app_metadata, user_metadata)
SELECT u.auth_id,
       lower(u.email),
       u.phone,
       crypt('Poolsar@2025!', gen_salt('bf', 10)),
       jsonb_build_object('provider', 'email', 'user_role', u.role::text),
       jsonb_build_object('full_name', u.full_name)
  FROM public.users u
 WHERE u.email IS NOT NULL
ON CONFLICT (auth_id) DO NOTHING;
