-- =============================================================================
-- poolsar v0.2.0
-- Migration 014: Calificaciones post-ride
-- Trigger que crea notificación para calificar al completar un ride.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Agregar campo 'comentario' si no existe en calificaciones
-- ---------------------------------------------------------------------------
ALTER TABLE public.calificaciones
  ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'post_ride'
    CHECK (tipo IN ('post_ride', 'reporte'));

-- ---------------------------------------------------------------------------
-- 2. Función: notificar a ambas partes para calificar al completar ride
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_notificar_calificacion_pendiente()
RETURNS TRIGGER AS $$
DECLARE
  v_conductor_user_id UUID;
  v_pasajero_ids      UUID[];
  v_pasajero_id       UUID;
BEGIN
  -- Solo cuando el ride pasa a 'completado'
  IF NEW.estado <> 'completado' OR OLD.estado = 'completado' THEN
    RETURN NEW;
  END IF;

  -- Obtener user_id del conductor
  SELECT u.id INTO v_conductor_user_id
  FROM public.conductores c
  JOIN public.users u ON u.id = c.user_id
  WHERE c.id = NEW.conductor_id;

  -- Notificar al conductor para calificar a sus pasajeros
  INSERT INTO public.notificaciones (user_id, tipo, titulo, cuerpo, datos)
  VALUES (
    v_conductor_user_id,
    'calificacion_recibida',
    '¿Cómo estuvo el viaje?',
    'Califica a tus pasajeros para mantener la comunidad segura.',
    jsonb_build_object('ride_id', NEW.id, 'accion', 'calificar_pasajeros')
  );

  -- Obtener pasajeros del ride y notificarles
  SELECT ARRAY_AGG(DISTINCT p.user_id)
  INTO v_pasajero_ids
  FROM public.ride_pasajeros rp
  JOIN public.pasajeros p ON p.id = rp.pasajero_id
  WHERE rp.ride_id = NEW.id AND rp.abordado = TRUE;

  IF v_pasajero_ids IS NOT NULL THEN
    FOREACH v_pasajero_id IN ARRAY v_pasajero_ids LOOP
      INSERT INTO public.notificaciones (user_id, tipo, titulo, cuerpo, datos)
      VALUES (
        v_pasajero_id,
        'calificacion_recibida',
        '¿Cómo estuvo el viaje?',
        'Califica al conductor para ayudar a otros pasajeros.',
        jsonb_build_object('ride_id', NEW.id, 'accion', 'calificar_conductor',
                           'conductor_user_id', v_conductor_user_id)
      );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_notificar_calificacion
  AFTER UPDATE OF estado ON public.rides
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_notificar_calificacion_pendiente();

-- ---------------------------------------------------------------------------
-- 3. Vista: calificaciones pendientes de un usuario
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.calificaciones_pendientes AS
SELECT
  r.id                AS ride_id,
  r.origen_nombre,
  r.destino_nombre,
  r.completado_en,
  -- Conductor esperando calificar pasajeros
  c_user.id           AS conductor_user_id,
  -- Pasajeros que no han calificado aún
  p_user.id           AS pasajero_user_id,
  p_user.full_name    AS pasajero_nombre,
  -- ¿Ya calificó?
  EXISTS (
    SELECT 1 FROM public.calificaciones cal
    WHERE cal.ride_id    = r.id
      AND cal.evaluador_id = c_user.id
      AND cal.evaluado_id  = p_user.id
  ) AS conductor_califico,
  EXISTS (
    SELECT 1 FROM public.calificaciones cal
    WHERE cal.ride_id    = r.id
      AND cal.evaluador_id = p_user.id
      AND cal.evaluado_id  = c_user.id
  ) AS pasajero_califico
FROM public.rides r
JOIN public.conductores c ON c.id = r.conductor_id
JOIN public.users c_user  ON c_user.id = c.user_id
JOIN public.ride_pasajeros rp ON rp.ride_id = r.id AND rp.abordado = TRUE
JOIN public.pasajeros p   ON p.id = rp.pasajero_id
JOIN public.users p_user  ON p_user.id = p.user_id
WHERE r.estado = 'completado'
  AND r.completado_en >= NOW() - INTERVAL '7 days';  -- Solo últimos 7 días

-- ---------------------------------------------------------------------------
-- 4. Función para cobrar rides extra acumulados al fin de mes
-- (llamada por el SubscriptionsScheduler en NestJS)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_cobros_pendientes_mes(p_mes DATE)
RETURNS TABLE(
  conductor_id    UUID,
  conductor_email TEXT,
  rides_extra     INT,
  total_usd       NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ppr.conductor_id,
    u.email,
    COUNT(ppr.id)::INT       AS rides_extra,
    SUM(ppr.monto_usd)       AS total_usd
  FROM public.pay_per_ride_log ppr
  JOIN public.conductores c ON c.id = ppr.conductor_id
  JOIN public.users u        ON u.id = c.user_id
  WHERE ppr.mes_cobro = DATE_TRUNC('month', p_mes)::DATE
    AND ppr.cobrado   = FALSE
  GROUP BY ppr.conductor_id, u.email
  HAVING SUM(ppr.monto_usd) > 0;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.fn_cobros_pendientes_mes(DATE) TO service_role;
