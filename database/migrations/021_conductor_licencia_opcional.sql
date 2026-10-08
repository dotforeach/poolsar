-- =============================================================================
-- poolsar — Migration 021: licencia del conductor opcional al registrarse
-- =============================================================================
-- POST /auth/register crea la fila de conductores solo con user_id: la API no
-- recibe datos de licencia en el registro. Con NOT NULL el INSERT fallaba y el
-- error se ignoraba, dejando usuarios "conductor" sin perfil ni plan Free.
-- La licencia se completa después; licencia_verificada ya nace 'pendiente'.
-- =============================================================================
ALTER TABLE public.conductores ALTER COLUMN licencia_numero DROP NOT NULL;
ALTER TABLE public.conductores ALTER COLUMN licencia_tipo   DROP NOT NULL;
ALTER TABLE public.conductores ALTER COLUMN licencia_vence  DROP NOT NULL;
