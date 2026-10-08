-- =============================================================================
-- poolsar v0.2.0
-- Migration 015: Actualizar búsqueda de rides con prioridad por plan y badge verificado
--
-- Cambios:
--   1. La función buscar_rides_cercanos ahora devuelve:
--      - conductor_plan: tipo de plan del conductor
--      - conductor_verificado: true si tiene antecedentes + licencia verificados
--   2. El ORDER BY pone primero los conductores Pro (prioridad_busqueda = true)
--      luego por proximidad y hora
-- =============================================================================

-- El tipo de retorno cambia respecto a 008: Postgres exige DROP previo.
DROP FUNCTION IF EXISTS public.buscar_rides_cercanos(NUMERIC, NUMERIC, INT, DATE, INT, BOOLEAN);

CREATE OR REPLACE FUNCTION public.buscar_rides_cercanos(
  p_origen_lat   NUMERIC,
  p_origen_lng   NUMERIC,
  p_radio_metros INT     DEFAULT 2000,
  p_fecha        DATE    DEFAULT NULL,
  p_asientos     INT     DEFAULT 1,
  p_solo_mujeres BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  id                    UUID,
  conductor_id          UUID,
  vehiculo_id           UUID,
  origen_nombre         TEXT,
  origen_direccion      TEXT,
  origen_lat            NUMERIC,
  origen_lng            NUMERIC,
  destino_nombre        TEXT,
  destino_direccion     TEXT,
  destino_lat           NUMERIC,
  destino_lng           NUMERIC,
  ruta_distancia_km     NUMERIC,
  ruta_duracion_min     INT,
  asientos_disponibles  INT,
  asientos_ocupados     INT,
  hora_salida           TIMESTAMPTZ,
  precio_sugerido       NUMERIC,
  notas                 TEXT,
  permite_equipaje      BOOLEAN,
  solo_mujeres          BOOLEAN,
  estado                ride_status,
  pin_verificacion      CHAR(4),
  distancia_origen_m    FLOAT,
  -- Datos del conductor
  conductor_nombre      TEXT,
  conductor_foto_url    TEXT,
  conductor_rating      NUMERIC,
  conductor_score       NUMERIC,
  conductor_plan        TEXT,       -- NUEVO: tipo de plan del conductor
  conductor_verificado  BOOLEAN,    -- NUEVO: true si tiene antecedentes + licencia verificados
  -- Datos del vehículo
  vehiculo_marca        TEXT,
  vehiculo_modelo       TEXT,
  vehiculo_color        TEXT,
  vehiculo_placa        TEXT
) AS $$
DECLARE
  v_punto_busqueda GEOGRAPHY;
BEGIN
  v_punto_busqueda := ST_SetSRID(
    ST_MakePoint(p_origen_lng, p_origen_lat), 4326
  )::GEOGRAPHY;

  RETURN QUERY
  SELECT
    r.id, r.conductor_id, r.vehiculo_id,
    r.origen_nombre, r.origen_direccion, r.origen_lat, r.origen_lng,
    r.destino_nombre, r.destino_direccion, r.destino_lat, r.destino_lng,
    r.ruta_distancia_km, r.ruta_duracion_min,
    r.asientos_disponibles, r.asientos_ocupados,
    r.hora_salida, r.precio_sugerido, r.notas,
    r.permite_equipaje, r.solo_mujeres, r.estado, r.pin_verificacion,
    ST_Distance(v_punto_busqueda, r.origen_geom)::FLOAT AS distancia_origen_m,
    -- Conductor
    u.full_name           AS conductor_nombre,
    u.avatar_url          AS conductor_foto_url,
    c.rating_promedio     AS conductor_rating,
    c.driving_score       AS conductor_score,
    -- Plan del conductor (desde suscripción activa)
    COALESCE(s.plan_tipo::TEXT, 'free') AS conductor_plan,
    -- Verificado: antecedentes + licencia
    (c.antecedentes_verificados AND c.licencia_verificada = 'aprobado') AS conductor_verificado,
    -- Vehículo
    v.marca AS vehiculo_marca, v.modelo AS vehiculo_modelo,
    v.color AS vehiculo_color,  v.placa  AS vehiculo_placa
  FROM public.rides r
  JOIN public.conductores c  ON c.id = r.conductor_id
  JOIN public.users u        ON u.id = c.user_id
  JOIN public.vehiculos v    ON v.id = r.vehiculo_id
  -- Join con suscripción activa del conductor (LEFT para no excluir sin suscripción)
  LEFT JOIN public.suscripciones s
    ON  s.conductor_id    = c.id
    AND s.estado          = 'activa'
    AND s.periodo_inicio <= CURRENT_DATE
    AND s.periodo_fin    >= CURRENT_DATE
  -- Join con tabla de planes para saber si tiene prioridad
  LEFT JOIN public.planes p_plan
    ON p_plan.tipo = COALESCE(s.plan_tipo, 'free')
  WHERE
    r.estado                                         = 'publicado'
    AND (r.asientos_disponibles - r.asientos_ocupados) >= p_asientos
    AND ST_DWithin(v_punto_busqueda, r.origen_geom, p_radio_metros)
    AND (p_fecha IS NULL OR r.hora_salida::DATE      = p_fecha)
    AND (NOT p_solo_mujeres OR r.solo_mujeres        = TRUE)
    AND u.account_status                             = 'activo'
    AND r.hora_salida > NOW() + INTERVAL '5 minutes'
  ORDER BY
    -- 1. Conductores Pro primero (prioridad_busqueda = true)
    COALESCE(p_plan.prioridad_busqueda, FALSE) DESC,
    -- 2. Conductores verificados antes que no verificados
    (c.antecedentes_verificados AND c.licencia_verificada = 'aprobado') DESC,
    -- 3. Por proximidad
    distancia_origen_m ASC,
    -- 4. Por hora de salida
    r.hora_salida ASC;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.buscar_rides_cercanos TO anon, authenticated;
