-- =============================================================================
-- poolsar v0.1.0
-- Migration 004: Rides y Geolocalización
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tabla: rides
-- Un ride es un viaje publicado por un conductor.
-- PostGIS se usa para almacenar origen/destino como puntos geográficos.
-- ---------------------------------------------------------------------------
CREATE TABLE public.rides (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  conductor_id          UUID          NOT NULL REFERENCES public.conductores(id),
  vehiculo_id           UUID          NOT NULL REFERENCES public.vehiculos(id),
  suscripcion_id        UUID          NOT NULL REFERENCES public.suscripciones(id),

  -- Origen
  origen_nombre         TEXT          NOT NULL,
  origen_direccion      TEXT          NOT NULL,
  origen_geom           GEOGRAPHY(POINT, 4326) NOT NULL,  -- PostGIS punto GPS
  origen_lat            NUMERIC(10,7) NOT NULL,
  origen_lng            NUMERIC(10,7) NOT NULL,

  -- Destino
  destino_nombre        TEXT          NOT NULL,
  destino_direccion     TEXT          NOT NULL,
  destino_geom          GEOGRAPHY(POINT, 4326) NOT NULL,
  destino_lat           NUMERIC(10,7) NOT NULL,
  destino_lng           NUMERIC(10,7) NOT NULL,

  -- Ruta calculada (OSRM)
  ruta_geom             GEOGRAPHY(LINESTRING, 4326),   -- Línea de la ruta
  ruta_distancia_km     NUMERIC(8,2),
  ruta_duracion_min     INT,
  ruta_polilinea        TEXT,                           -- Encoded polyline para el mapa

  -- Configuración del ride
  asientos_disponibles  INT           NOT NULL DEFAULT 1,
  asientos_ocupados     INT           NOT NULL DEFAULT 0,
  hora_salida           TIMESTAMPTZ   NOT NULL,
  precio_sugerido       NUMERIC(8,2),                   -- Opcional, puede ser gratuito
  notas                 TEXT,
  permite_equipaje      BOOLEAN       NOT NULL DEFAULT FALSE,
  solo_mujeres          BOOLEAN       NOT NULL DEFAULT FALSE,

  -- Estado y tiempos
  estado                ride_status   NOT NULL DEFAULT 'publicado',
  iniciado_en           TIMESTAMPTZ,
  completado_en         TIMESTAMPTZ,
  cancelado_en          TIMESTAMPTZ,
  motivo_cancelacion    TEXT,

  -- PIN de verificación (conductor lo muestra, pasajero lo confirma)
  pin_verificacion      CHAR(4)       NOT NULL DEFAULT LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0'),
  pin_confirmado        BOOLEAN       NOT NULL DEFAULT FALSE,

  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT rides_asientos_valido    CHECK (asientos_disponibles BETWEEN 1 AND 8),
  CONSTRAINT rides_ocupados_valido    CHECK (asientos_ocupados <= asientos_disponibles),
  CONSTRAINT rides_hora_futura        CHECK (hora_salida > created_at - INTERVAL '1 minute')
);

COMMENT ON TABLE public.rides IS
  'Viajes publicados por conductores. Incluye geometría PostGIS para origen/destino y ruta OSRM.';

-- Índices geoespaciales para búsqueda por proximidad
CREATE INDEX idx_rides_origen_geom   ON public.rides USING GIST(origen_geom);
CREATE INDEX idx_rides_destino_geom  ON public.rides USING GIST(destino_geom);
CREATE INDEX idx_rides_conductor     ON public.rides(conductor_id);
CREATE INDEX idx_rides_estado        ON public.rides(estado);
CREATE INDEX idx_rides_hora_salida   ON public.rides(hora_salida);

-- ---------------------------------------------------------------------------
-- Tabla: ride_solicitudes
-- Solicitud de un pasajero para unirse a un ride.
-- ---------------------------------------------------------------------------
CREATE TABLE public.ride_solicitudes (
  id              UUID                    PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id         UUID                    NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  pasajero_id     UUID                    NOT NULL REFERENCES public.pasajeros(id),
  asientos        INT                     NOT NULL DEFAULT 1,
  estado          ride_request_status     NOT NULL DEFAULT 'pendiente',
  mensaje         TEXT,                   -- Mensaje opcional del pasajero
  respondido_en   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),

  CONSTRAINT ride_solicitudes_unique UNIQUE (ride_id, pasajero_id),
  CONSTRAINT ride_solicitudes_asientos CHECK (asientos BETWEEN 1 AND 4)
);

COMMENT ON TABLE public.ride_solicitudes IS 'Solicitudes de pasajeros para unirse a un ride publicado.';

CREATE INDEX idx_ride_solicitudes_ride     ON public.ride_solicitudes(ride_id);
CREATE INDEX idx_ride_solicitudes_pasajero ON public.ride_solicitudes(pasajero_id);
CREATE INDEX idx_ride_solicitudes_estado   ON public.ride_solicitudes(estado);

-- ---------------------------------------------------------------------------
-- Tabla: ride_pasajeros
-- Pasajeros confirmados en un ride (después de aceptar la solicitud).
-- ---------------------------------------------------------------------------
CREATE TABLE public.ride_pasajeros (
  id                UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id           UUID          NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  pasajero_id       UUID          NOT NULL REFERENCES public.pasajeros(id),
  solicitud_id      UUID          NOT NULL REFERENCES public.ride_solicitudes(id),
  asientos          INT           NOT NULL DEFAULT 1,
  abordado          BOOLEAN       NOT NULL DEFAULT FALSE,  -- Pasajero confirmó con PIN
  abordado_en       TIMESTAMPTZ,
  destino_lat       NUMERIC(10,7),                         -- Destino personalizado del pasajero
  destino_lng       NUMERIC(10,7),
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT ride_pasajeros_unique UNIQUE (ride_id, pasajero_id)
);

COMMENT ON TABLE public.ride_pasajeros IS 'Pasajeros confirmados en un ride. Se crea al aceptar la solicitud.';

CREATE INDEX idx_ride_pasajeros_ride     ON public.ride_pasajeros(ride_id);
CREATE INDEX idx_ride_pasajeros_pasajero ON public.ride_pasajeros(pasajero_id);

-- ---------------------------------------------------------------------------
-- Tabla: ubicaciones_tiempo_real
-- Posición GPS del conductor durante el ride (actualizada cada 5 segundos).
-- Se usa con Supabase Realtime para tracking en vivo.
-- ---------------------------------------------------------------------------
CREATE TABLE public.ubicaciones_tiempo_real (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id       UUID          NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  conductor_id  UUID          NOT NULL REFERENCES public.conductores(id),
  lat           NUMERIC(10,7) NOT NULL,
  lng           NUMERIC(10,7) NOT NULL,
  geom          GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (
                  ST_SetSRID(ST_MakePoint(lng, lat), 4326)::GEOGRAPHY
                ) STORED,
  velocidad_kmh NUMERIC(5,1),
  rumbo         NUMERIC(5,1), -- 0-360 grados
  precision_m   NUMERIC(6,1), -- Precisión del GPS en metros
  registrado_en TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.ubicaciones_tiempo_real IS
  'Posición GPS del conductor cada 5s. Suscripción Supabase Realtime para tracking live.';

-- Solo se mantienen las últimas 24h para no crecer indefinidamente.
-- Los datos históricos se envían a InfluxDB.
CREATE INDEX idx_ubicaciones_ride        ON public.ubicaciones_tiempo_real(ride_id);
CREATE INDEX idx_ubicaciones_registrado  ON public.ubicaciones_tiempo_real(registrado_en DESC);
CREATE INDEX idx_ubicaciones_geom        ON public.ubicaciones_tiempo_real USING GIST(geom);

-- ---------------------------------------------------------------------------
-- Tabla: calificaciones
-- Calificación bidireccional después de completar un ride.
-- ---------------------------------------------------------------------------
CREATE TABLE public.calificaciones (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id         UUID          NOT NULL REFERENCES public.rides(id),
  evaluador_id    UUID          NOT NULL REFERENCES public.users(id),   -- Quien califica
  evaluado_id     UUID          NOT NULL REFERENCES public.users(id),   -- Quien recibe la calificación
  puntuacion      INT           NOT NULL,                               -- 1 a 5 estrellas
  comentario      TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT calificaciones_unique    UNIQUE (ride_id, evaluador_id, evaluado_id),
  CONSTRAINT calificaciones_puntuacion CHECK (puntuacion BETWEEN 1 AND 5)
);

COMMENT ON TABLE public.calificaciones IS
  'Calificaciones post-ride bidireccionales (conductor califica pasajero y viceversa).';

CREATE INDEX idx_calificaciones_evaluado ON public.calificaciones(evaluado_id);
CREATE INDEX idx_calificaciones_ride     ON public.calificaciones(ride_id);
