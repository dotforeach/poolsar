-- =============================================================================
-- poolsar v0.2.1
-- Migration 016: Trigger pay-per-ride para plan Free
--
-- Problema resuelto:
--   El trigger fn_descontar_ride_suscripcion (migration 007) descuenta rides
--   de la suscripción activa, pero cuando un conductor Free supera los 8
--   rides incluidos, la transacción falla con P0001 porque rides_disponibles
--   llega a 0. No había registro del exceso en pay_per_ride_log.
--
-- Esta migración agrega:
--   1. fn_registrar_ride_extra — registra en pay_per_ride_log cuando un
--      conductor Free inicia un ride sin rides disponibles.
--   2. Actualiza fn_descontar_ride_suscripcion para permitir que conductores
--      Free continúen con rides extra ($0.75 c/u) en lugar de bloquearlos.
--   3. Columna wompi_transaction_id en suscripciones y pagos.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Columna wompi_transaction_id en suscripciones (reemplaza stripe_*)
-- ---------------------------------------------------------------------------
ALTER TABLE public.suscripciones
  ADD COLUMN IF NOT EXISTS wompi_transaction_id TEXT;

-- Tabla pagos: registro de intentos de pago via Wompi
-- 003 crea una tabla pagos con otro esquema (sin 'referencia'). Desde cero está
-- vacía y se reemplaza; si ya tiene filas (BD existente) se deja intacta.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables
             WHERE table_schema = 'public' AND table_name = 'pagos')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'pagos'
                       AND column_name = 'referencia')
     AND NOT EXISTS (SELECT 1 FROM public.pagos) THEN
    DROP TABLE public.pagos CASCADE;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.pagos (
  id                   UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  conductor_id         UUID          NOT NULL REFERENCES public.conductores(id) ON DELETE CASCADE,
  referencia           TEXT          NOT NULL UNIQUE,
  plan_tipo            plan_tipo     NOT NULL,
  monto                NUMERIC(8,2)  NOT NULL,
  moneda               TEXT          NOT NULL DEFAULT 'USD',
  estado               TEXT          NOT NULL DEFAULT 'pendiente'
                                     CHECK (estado IN ('pendiente','completado','fallido','anulado')),
  pasarela             TEXT          NOT NULL DEFAULT 'wompi',
  wompi_transaction_id TEXT,
  created_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pagos_conductor ON public.pagos(conductor_id);
CREATE INDEX IF NOT EXISTS idx_pagos_referencia ON public.pagos(referencia);
CREATE INDEX IF NOT EXISTS idx_pagos_estado     ON public.pagos(estado);

ALTER TABLE public.pagos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_pagos" ON public.pagos USING (auth.role() = 'service_role');

-- ---------------------------------------------------------------------------
-- 2. Función: registrar ride extra para plan Free
--    Llamada por fn_descontar_ride_suscripcion cuando rides_disponibles = 0
--    y el plan es 'free'.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_registrar_ride_extra(
  p_conductor_id   UUID,
  p_ride_id        UUID,
  p_suscripcion_id UUID
) RETURNS void AS $$
DECLARE
  v_mes_cobro DATE;
BEGIN
  v_mes_cobro := DATE_TRUNC('month', CURRENT_DATE)::DATE;

  INSERT INTO public.pay_per_ride_log (
    conductor_id,
    ride_id,
    suscripcion_id,
    mes_cobro,
    monto_usd,
    cobrado
  ) VALUES (
    p_conductor_id,
    p_ride_id,
    p_suscripcion_id,
    v_mes_cobro,
    0.75,   -- precio por ride extra para plan Free
    FALSE
  );

  -- Incrementar contador de rides_extra en la suscripción
  UPDATE public.suscripciones
  SET
    rides_extra      = rides_extra + 1,
    cobro_extra_usd  = cobro_extra_usd + 0.75
  WHERE id = p_suscripcion_id;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.fn_registrar_ride_extra(UUID, UUID, UUID) TO service_role;

-- ---------------------------------------------------------------------------
-- 3. Actualizar fn_descontar_ride_suscripcion
--    Nueva lógica para plan Free:
--      - Si rides_disponibles > 0: descuenta normalmente (igual que antes).
--      - Si rides_disponibles = 0 y plan = 'free': permite el ride y registra
--        en pay_per_ride_log para cobro al mes siguiente.
--      - Si rides_disponibles = 0 y plan != 'free': bloquea con P0001
--        (igual que antes — el conductor debe renovar).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_descontar_ride_suscripcion()
RETURNS TRIGGER AS $$
DECLARE
  v_suscripcion RECORD;
BEGIN
  -- Solo actuar cuando el ride pasa a 'en_camino_pasajero'
  IF NEW.estado <> 'en_camino_pasajero' OR OLD.estado = 'en_camino_pasajero' THEN
    RETURN NEW;
  END IF;

  -- Buscar suscripción activa del conductor (con o sin rides disponibles)
  SELECT * INTO v_suscripcion
  FROM public.suscripciones
  WHERE conductor_id   = NEW.conductor_id
    AND estado         = 'activa'
    AND periodo_inicio <= CURRENT_DATE
    AND periodo_fin    >= CURRENT_DATE
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  -- Sin suscripción activa de ningún tipo → bloquear
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El conductor no tiene suscripción activa.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_suscripcion.rides_disponibles > 0 THEN
    -- Camino normal: descontar ride del plan
    UPDATE public.suscripciones
    SET
      rides_usados      = rides_usados + 1,
      rides_disponibles = rides_disponibles - 1
    WHERE id = v_suscripcion.id;

  ELSIF v_suscripcion.plan_tipo = 'free' THEN
    -- Plan Free agotado: ride extra permitido, se cobrará el día 1 del próximo mes
    PERFORM public.fn_registrar_ride_extra(
      NEW.conductor_id,
      NEW.id,
      v_suscripcion.id
    );

    -- Sumar a rides_usados igual (para métricas), rides_disponibles queda en 0
    UPDATE public.suscripciones
    SET rides_usados = rides_usados + 1
    WHERE id = v_suscripcion.id;

  ELSE
    -- Plan de pago agotado (basico/pro/equipo/empresa): bloquear
    RAISE EXCEPTION 'Has alcanzado el límite de rides de tu plan. Renueva o espera al próximo mes.'
      USING ERRCODE = 'P0001';
  END IF;

  NEW.suscripcion_id := v_suscripcion.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- 4. Función de utilidad: resumen del mes actual para un conductor
--    Útil para la pantalla ResumenMensualScreen del conductor.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_resumen_mes_conductor(
  p_conductor_id UUID
) RETURNS TABLE (
  plan_tipo          TEXT,
  rides_incluidos    INT,
  rides_usados       INT,
  rides_disponibles  INT,
  rides_extra        INT,
  cobro_extra_usd    NUMERIC,
  periodo_fin        DATE,
  estado_suscripcion TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(s.plan_tipo::TEXT, 'free')           AS plan_tipo,
    COALESCE(pl.rides_incluidos, 8)               AS rides_incluidos,
    COALESCE(s.rides_usados, 0)                   AS rides_usados,
    COALESCE(s.rides_disponibles, 8)              AS rides_disponibles,
    COALESCE(s.rides_extra, 0)                    AS rides_extra,
    COALESCE(s.cobro_extra_usd, 0.00)             AS cobro_extra_usd,
    s.periodo_fin                                  AS periodo_fin,
    COALESCE(s.estado, 'activa')                  AS estado_suscripcion
  FROM public.conductores c
  LEFT JOIN public.suscripciones s
    ON  s.conductor_id   = c.id
    AND s.estado         = 'activa'
    AND s.periodo_inicio <= CURRENT_DATE
    AND s.periodo_fin    >= CURRENT_DATE
  LEFT JOIN public.planes pl ON pl.tipo = COALESCE(s.plan_tipo, 'free')
  WHERE c.id = p_conductor_id
  ORDER BY s.created_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.fn_resumen_mes_conductor(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. pg_cron: limpiar ubicaciones GPS antiguas cada hora (si pg_cron disponible)
--    fn_limpiar_ubicaciones_antiguas ya existe en migration 007.
--    Registrar el job aquí para que sea reproducible.
-- ---------------------------------------------------------------------------
DO $do$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) THEN
    PERFORM cron.schedule(
      'limpiar-ubicaciones-antiguas',
      '5 * * * *',
      $$SELECT public.fn_limpiar_ubicaciones_antiguas()$$
    );
  END IF;
END;
$do$;

COMMENT ON FUNCTION public.fn_descontar_ride_suscripcion IS
  'v0.2.1 — Plan Free permite rides extra con registro en pay_per_ride_log. '
  'Planes de pago (basico/pro/equipo/empresa) bloquean al agotar rides incluidos.';

COMMENT ON TABLE public.pagos IS
  'Registro de intentos e historial de pagos via Wompi. '
  'Reemplaza el uso directo de Stripe a partir de v0.2.1.';
