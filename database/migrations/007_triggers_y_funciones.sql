-- =============================================================================
-- poolsar v0.1.0
-- Migration 007: Triggers y Funciones Automáticas
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Función genérica: actualizar updated_at automáticamente
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Aplicar trigger a todas las tablas con updated_at
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'conductores', 'pasajeros', 'moderadores',
    'agentes_policia', 'administradores', 'documentos_identidad',
    'vehiculos', 'suscripciones', 'rides', 'ride_solicitudes',
    'sos_alertas', 'incidentes'
  ]
  LOOP
    EXECUTE FORMAT(
      'CREATE TRIGGER trg_%s_updated_at
       BEFORE UPDATE ON public.%s
       FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at()',
      t, t
    );
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- Función: descontar ride al activar un ride (estado: en_camino_pasajero)
-- Valida que el conductor tenga suscripción activa y rides disponibles.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_descontar_ride_suscripcion()
RETURNS TRIGGER AS $$
DECLARE
  v_suscripcion RECORD;
BEGIN
  -- Solo actuar cuando el ride pasa a 'en_camino_pasajero'
  IF NEW.estado = 'en_camino_pasajero' AND OLD.estado = 'publicado' THEN

    -- Buscar suscripción activa vigente del conductor
    SELECT * INTO v_suscripcion
    FROM public.suscripciones
    WHERE conductor_id = NEW.conductor_id
      AND estado = 'activa'
      AND periodo_inicio <= CURRENT_DATE
      AND periodo_fin >= CURRENT_DATE
      AND rides_disponibles > 0
    FOR UPDATE;  -- Lock para evitar condición de carrera

    IF NOT FOUND THEN
      RAISE EXCEPTION 'El conductor no tiene suscripción activa o rides disponibles.'
        USING ERRCODE = 'P0001';
    END IF;

    -- Descontar el ride
    UPDATE public.suscripciones
    SET
      rides_usados      = rides_usados + 1,
      rides_disponibles = rides_disponibles - 1
    WHERE id = v_suscripcion.id;

    -- Asociar la suscripción al ride
    NEW.suscripcion_id = v_suscripcion.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_rides_descontar_suscripcion
  BEFORE UPDATE ON public.rides
  FOR EACH ROW EXECUTE FUNCTION public.fn_descontar_ride_suscripcion();

-- ---------------------------------------------------------------------------
-- Función: actualizar rating del conductor al crear una calificación
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_actualizar_rating_conductor()
RETURNS TRIGGER AS $$
DECLARE
  v_user_role user_role;
BEGIN
  -- Verificar si el evaluado es conductor
  SELECT role INTO v_user_role
  FROM public.users WHERE id = NEW.evaluado_id;

  IF v_user_role = 'conductor' THEN
    UPDATE public.conductores c
    SET
      rating_promedio    = (
        SELECT ROUND(AVG(puntuacion)::NUMERIC, 2)
        FROM public.calificaciones
        WHERE evaluado_id = NEW.evaluado_id
      ),
      rating_total_votos = (
        SELECT COUNT(*)
        FROM public.calificaciones
        WHERE evaluado_id = NEW.evaluado_id
      )
    FROM public.users u
    WHERE u.id = NEW.evaluado_id
      AND c.user_id = u.id;
  END IF;

  -- Verificar si el evaluado es pasajero
  IF v_user_role = 'pasajero' THEN
    UPDATE public.pasajeros p
    SET
      rating_promedio    = (
        SELECT ROUND(AVG(puntuacion)::NUMERIC, 2)
        FROM public.calificaciones
        WHERE evaluado_id = NEW.evaluado_id
      ),
      rating_total_votos = (
        SELECT COUNT(*)
        FROM public.calificaciones
        WHERE evaluado_id = NEW.evaluado_id
      )
    FROM public.users u
    WHERE u.id = NEW.evaluado_id
      AND p.user_id = u.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calificacion_actualizar_rating
  AFTER INSERT ON public.calificaciones
  FOR EACH ROW EXECUTE FUNCTION public.fn_actualizar_rating_conductor();

-- ---------------------------------------------------------------------------
-- Función: actualizar driving_score al insertar resumen de telemetría
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_actualizar_driving_score()
RETURNS TRIGGER AS $$
BEGIN
  -- Promedio móvil de los últimos 20 rides
  UPDATE public.conductores
  SET driving_score = (
    SELECT ROUND(AVG(score_ride)::NUMERIC, 2)
    FROM (
      SELECT score_ride
      FROM public.telemetria_resumen_ride
      WHERE conductor_id = NEW.conductor_id
      ORDER BY generado_en DESC
      LIMIT 20
    ) ultimos_rides
  )
  WHERE id = NEW.conductor_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_telemetria_actualizar_score
  AFTER INSERT ON public.telemetria_resumen_ride
  FOR EACH ROW EXECUTE FUNCTION public.fn_actualizar_driving_score();

-- ---------------------------------------------------------------------------
-- Función: incrementar rides_completados al finalizar un ride
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_incrementar_rides_completados()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.estado = 'completado' AND OLD.estado != 'completado' THEN
    -- Incrementar contador del conductor
    UPDATE public.conductores
    SET rides_completados_total = rides_completados_total + 1
    WHERE id = NEW.conductor_id;

    -- Incrementar contador de todos los pasajeros del ride
    UPDATE public.pasajeros p
    SET rides_completados_total = rides_completados_total + 1
    FROM public.ride_pasajeros rp
    WHERE rp.ride_id = NEW.id
      AND rp.pasajero_id = p.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_rides_incrementar_completados
  AFTER UPDATE ON public.rides
  FOR EACH ROW EXECUTE FUNCTION public.fn_incrementar_rides_completados();

-- ---------------------------------------------------------------------------
-- Función: suspender conductor si rating baja de 3.5
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_suspender_por_rating_bajo()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
BEGIN
  -- Aplicar solo a conductores con más de 10 votos
  IF NEW.rating_total_votos >= 10 AND NEW.rating_promedio < 3.5 THEN
    SELECT user_id INTO v_user_id FROM public.conductores WHERE id = NEW.id;

    UPDATE public.users
    SET account_status = 'suspendido_temporal'
    WHERE id = v_user_id
      AND account_status = 'activo';

    -- Registrar en audit_log
    INSERT INTO public.audit_log (usuario_id, accion, tabla_afectada, registro_id, datos_despues)
    VALUES (
      v_user_id,
      'suspension_automatica_rating_bajo',
      'conductores',
      NEW.id,
      jsonb_build_object('rating_promedio', NEW.rating_promedio, 'total_votos', NEW.rating_total_votos)
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_conductores_suspender_rating
  AFTER UPDATE OF rating_promedio ON public.conductores
  FOR EACH ROW EXECUTE FUNCTION public.fn_suspender_por_rating_bajo();

-- ---------------------------------------------------------------------------
-- Función: limpiar ubicaciones_tiempo_real de más de 24h
-- (Se ejecuta manualmente o via pg_cron si está habilitado)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_limpiar_ubicaciones_antiguas()
RETURNS void AS $$
BEGIN
  DELETE FROM public.ubicaciones_tiempo_real
  WHERE registrado_en < NOW() - INTERVAL '24 hours';
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION public.fn_limpiar_ubicaciones_antiguas IS
  'Limpia posiciones GPS de más de 24h. Ejecutar via pg_cron diariamente.';
