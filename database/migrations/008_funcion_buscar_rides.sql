-- =============================================================================
-- poolsar v0.1.0
-- Migration 010: Función PostGIS para búsqueda de rides por proximidad
-- Llamada desde NestJS via Supabase RPC: supabase.rpc('buscar_rides_cercanos')
-- =============================================================================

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
  distancia_origen_m    FLOAT,   -- Distancia del punto de búsqueda al origen del ride
  -- Datos del conductor (para mostrar en la tarjeta)
  conductor_nombre      TEXT,
  conductor_foto_url    TEXT,
  conductor_rating      NUMERIC,
  conductor_score       NUMERIC,
  -- Datos del vehículo
  vehiculo_marca        TEXT,
  vehiculo_modelo       TEXT,
  vehiculo_color        TEXT,
  vehiculo_placa        TEXT
) AS $$
DECLARE
  v_punto_busqueda GEOGRAPHY;
BEGIN
  -- Construir el punto de búsqueda del pasajero
  v_punto_busqueda := ST_SetSRID(
    ST_MakePoint(p_origen_lng, p_origen_lat),
    4326
  )::GEOGRAPHY;

  RETURN QUERY
  SELECT
    r.id,
    r.conductor_id,
    r.vehiculo_id,
    r.origen_nombre,
    r.origen_direccion,
    r.origen_lat,
    r.origen_lng,
    r.destino_nombre,
    r.destino_direccion,
    r.destino_lat,
    r.destino_lng,
    r.ruta_distancia_km,
    r.ruta_duracion_min,
    r.asientos_disponibles,
    r.asientos_ocupados,
    r.hora_salida,
    r.precio_sugerido,
    r.notas,
    r.permite_equipaje,
    r.solo_mujeres,
    r.estado,
    r.pin_verificacion,
    -- Distancia en metros del pasajero al origen del ride
    ST_Distance(v_punto_busqueda, r.origen_geom)::FLOAT AS distancia_origen_m,
    -- Datos del conductor
    u.full_name           AS conductor_nombre,
    u.avatar_url          AS conductor_foto_url,
    c.rating_promedio     AS conductor_rating,
    c.driving_score       AS conductor_score,
    -- Datos del vehículo
    v.marca               AS vehiculo_marca,
    v.modelo              AS vehiculo_modelo,
    v.color               AS vehiculo_color,
    v.placa               AS vehiculo_placa
  FROM public.rides r
  -- Joins para datos del conductor y vehículo
  JOIN public.conductores c  ON c.id = r.conductor_id
  JOIN public.users u        ON u.id = c.user_id
  JOIN public.vehiculos v    ON v.id = r.vehiculo_id
  WHERE
    -- Solo rides publicados
    r.estado = 'publicado'
    -- Asientos suficientes
    AND (r.asientos_disponibles - r.asientos_ocupados) >= p_asientos
    -- Dentro del radio de búsqueda
    AND ST_DWithin(v_punto_busqueda, r.origen_geom, p_radio_metros)
    -- Fecha (si se especificó)
    AND (p_fecha IS NULL OR r.hora_salida::DATE = p_fecha)
    -- Preferencia de solo mujeres
    AND (NOT p_solo_mujeres OR r.solo_mujeres = TRUE)
    -- Conductor activo
    AND u.account_status = 'activo'
    -- Ride en el futuro (al menos 5 minutos)
    AND r.hora_salida > NOW() + INTERVAL '5 minutes'
  ORDER BY
    distancia_origen_m ASC,   -- Primero los más cercanos al origen
    r.hora_salida ASC;         -- Luego por hora de salida
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

COMMENT ON FUNCTION public.buscar_rides_cercanos IS
  'Búsqueda de rides por proximidad usando PostGIS ST_DWithin. '
  'Llamada desde NestJS via Supabase RPC.';

-- Dar permisos de ejecución al rol anónimo y autenticado
GRANT EXECUTE ON FUNCTION public.buscar_rides_cercanos TO anon, authenticated;
