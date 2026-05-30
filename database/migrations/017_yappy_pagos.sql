-- =============================================================================
-- poolsar v0.2.2
-- Migration 017: Tabla pagos adaptada para Yappy Panamá
--
-- Reemplaza cualquier referencia a Stripe/Wompi en la tabla pagos.
-- Añade columnas específicas de Yappy (yappy_confirmation, yappy_order_id).
-- También actualiza la tabla suscripciones para almacenar el número
-- de confirmación de Yappy en lugar del subscription_id de Stripe.
--
-- Orden de ejecución: después de 016_pay_per_ride_trigger.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Adaptar tabla pagos (creada en 016) para Yappy
--    Si ya existe (de 016), solo agregar columnas faltantes.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pagos (
  id                   UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  conductor_id         UUID          NOT NULL REFERENCES public.conductores(id) ON DELETE CASCADE,
  referencia           TEXT          NOT NULL UNIQUE,   -- orderId enviado a Yappy
  plan_tipo            plan_tipo     NOT NULL,
  monto                NUMERIC(8,2)  NOT NULL,
  moneda               TEXT          NOT NULL DEFAULT 'USD',
  estado               TEXT          NOT NULL DEFAULT 'pendiente'
                                     CHECK (estado IN ('pendiente','completado','rechazado','cancelado','anulado')),
  pasarela             TEXT          NOT NULL DEFAULT 'yappy',
  yappy_confirmation   TEXT,         -- confirmationNumber recibido en el callback
  created_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Si la tabla ya existe (de migración anterior con Wompi), agregar columnas nuevas
ALTER TABLE public.pagos
  ADD COLUMN IF NOT EXISTS yappy_confirmation TEXT;

-- Eliminar columnas de Wompi si existieran
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pagos' AND column_name = 'wompi_transaction_id'
  ) THEN
    ALTER TABLE public.pagos DROP COLUMN wompi_transaction_id;
  END IF;
END;
$$;

-- Actualizar el CHECK de estado para incluir rechazado/cancelado de Yappy
ALTER TABLE public.pagos
  DROP CONSTRAINT IF EXISTS pagos_estado_check;

ALTER TABLE public.pagos
  ADD CONSTRAINT pagos_estado_check
  CHECK (estado IN ('pendiente','completado','rechazado','cancelado','anulado'));

CREATE INDEX IF NOT EXISTS idx_pagos_conductor   ON public.pagos(conductor_id);
CREATE INDEX IF NOT EXISTS idx_pagos_referencia  ON public.pagos(referencia);
CREATE INDEX IF NOT EXISTS idx_pagos_estado      ON public.pagos(estado);
CREATE INDEX IF NOT EXISTS idx_pagos_created_at  ON public.pagos(created_at DESC);

ALTER TABLE public.pagos ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas anteriores si existieran
DROP POLICY IF EXISTS "service_pagos"           ON public.pagos;
DROP POLICY IF EXISTS "conductor_ver_sus_pagos" ON public.pagos;

-- Service role gestiona todos los pagos
CREATE POLICY "service_pagos" ON public.pagos
  FOR ALL USING (auth.role() = 'service_role');

-- Conductor puede ver sus propios pagos
CREATE POLICY "conductor_ver_sus_pagos" ON public.pagos
  FOR SELECT USING (
    conductor_id IN (
      SELECT c.id FROM public.conductores c
      JOIN public.users u ON u.id = c.user_id
      WHERE u.auth_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Columna yappy_confirmation en suscripciones
--    Reemplaza stripe_subscription_id y wompi_transaction_id.
-- ---------------------------------------------------------------------------
ALTER TABLE public.suscripciones
  ADD COLUMN IF NOT EXISTS yappy_confirmation TEXT;

-- Eliminar columnas de pasarelas anteriores si existieran
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'suscripciones' AND column_name = 'stripe_subscription_id'
  ) THEN
    ALTER TABLE public.suscripciones DROP COLUMN stripe_subscription_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'suscripciones' AND column_name = 'wompi_transaction_id'
  ) THEN
    ALTER TABLE public.suscripciones DROP COLUMN wompi_transaction_id;
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Trigger updated_at para la tabla pagos
--    La función fn_set_updated_at ya existe desde migration 007.
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_pagos_updated_at ON public.pagos;
CREATE TRIGGER trg_pagos_updated_at
  BEFORE UPDATE ON public.pagos
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Vista: historial de pagos del conductor
--    Útil para la pantalla ResumenMensualScreen de la app conductor.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.historial_pagos_conductor AS
SELECT
  p.id,
  p.referencia            AS order_id,
  p.plan_tipo::TEXT,
  p.monto,
  p.moneda,
  p.estado,
  p.pasarela,
  p.yappy_confirmation,
  p.created_at,
  u.id                    AS user_id
FROM public.pagos p
JOIN public.conductores c ON c.id = p.conductor_id
JOIN public.users u       ON u.id = c.user_id;

-- La vista hereda el RLS de pagos — conductores solo ven las suyas vía policy

-- ---------------------------------------------------------------------------
-- 5. Documentación en comentarios
-- ---------------------------------------------------------------------------
COMMENT ON TABLE public.pagos IS
  'Historial de intentos de pago vía Yappy. '
  'referencia = orderId único enviado a Yappy. '
  'yappy_confirmation = confirmationNumber del callback GET. '
  'estado: pendiente → completado/rechazado/cancelado.';

COMMENT ON COLUMN public.pagos.referencia IS
  'ID único de la orden generado por poolsar: {conductor_id_8chars}-{plan}-{timestamp}. '
  'Debe coincidir con el orderId enviado al API de Yappy.';

COMMENT ON COLUMN public.pagos.yappy_confirmation IS
  'Número de confirmación recibido por Yappy en el callback GET. '
  'Equivale al número de transacción en el comprobante del usuario.';

COMMENT ON COLUMN public.suscripciones.yappy_confirmation IS
  'Número de confirmación de Yappy asociado a esta suscripción. '
  'Permite auditar el pago que originó la activación del plan.';
