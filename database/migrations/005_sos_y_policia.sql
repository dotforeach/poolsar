-- =============================================================================
-- poolsar v0.1.0
-- Migration 005: SOS y Dashboard de Policía
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tabla: sos_alertas
-- Generada cuando cualquier usuario (conductor o pasajero) activa el botón SOS.
-- Es la tabla más crítica del sistema. Los agentes de policía la monitorean
-- en tiempo real desde el dashboard web (Supabase Realtime).
-- ---------------------------------------------------------------------------
CREATE TABLE public.sos_alertas (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Quién activó el SOS
  activado_por          UUID          NOT NULL REFERENCES public.users(id),
  activado_por_rol      user_role     NOT NULL,

  -- Ride asociado (puede ser NULL si el SOS se activa fuera de un ride)
  ride_id               UUID          REFERENCES public.rides(id),

  -- Ubicación exacta al momento del SOS
  lat                   NUMERIC(10,7) NOT NULL,
  lng                   NUMERIC(10,7) NOT NULL,
  geom                  GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (
                          ST_SetSRID(ST_MakePoint(lng, lat), 4326)::GEOGRAPHY
                        ) STORED,
  direccion_aproximada  TEXT,         -- Geocodificación inversa con Nominatim
  precision_m           NUMERIC(6,1),

  -- Prioridad y estado
  prioridad             sos_priority  NOT NULL DEFAULT 'alta',
  estado                sos_status    NOT NULL DEFAULT 'activo',

  -- Datos del afectado (snapshot al momento del SOS para acceso rápido)
  -- Se denormalizan para que el agente los vea de inmediato sin joins
  afectado_nombre       TEXT          NOT NULL,
  afectado_telefono     TEXT,
  afectado_foto_url     TEXT,

  -- Datos del vehículo (si aplica)
  vehiculo_placa        TEXT,
  vehiculo_marca        TEXT,
  vehiculo_modelo       TEXT,
  vehiculo_color        TEXT,

  -- Atención por agente de policía
  atendido_por          UUID          REFERENCES public.agentes_policia(id),
  atendido_en           TIMESTAMPTZ,
  notas_atencion        TEXT,

  -- Notificación al contacto de emergencia
  contacto_notificado   BOOLEAN       NOT NULL DEFAULT FALSE,
  contacto_notificado_en TIMESTAMPTZ,

  -- SMS enviado
  sms_enviado           BOOLEAN       NOT NULL DEFAULT FALSE,
  sms_enviado_en        TIMESTAMPTZ,

  -- Seguimiento GPS durante el SOS (historial de posiciones)
  -- Las posiciones detalladas van a sos_ubicaciones
  activado_en           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  cerrado_en            TIMESTAMPTZ,
  duracion_seg          INT GENERATED ALWAYS AS (
                          EXTRACT(EPOCH FROM (cerrado_en - activado_en))::INT
                        ) STORED,

  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.sos_alertas IS
  'Tabla crítica. Alertas SOS en tiempo real. Monitoreada por agentes de policía via Supabase Realtime. '
  'Datos del afectado denormalizados para acceso inmediato sin joins.';

-- Índice GIST para búsqueda geoespacial de SOSs activos cercanos
CREATE INDEX idx_sos_alertas_geom      ON public.sos_alertas USING GIST(geom);
CREATE INDEX idx_sos_alertas_estado    ON public.sos_alertas(estado);
CREATE INDEX idx_sos_alertas_activado  ON public.sos_alertas(activado_por);
CREATE INDEX idx_sos_alertas_ride      ON public.sos_alertas(ride_id);
CREATE INDEX idx_sos_alertas_agente    ON public.sos_alertas(atendido_por);
-- Índice parcial para SOSs activos (los más consultados)
CREATE INDEX idx_sos_alertas_activos   ON public.sos_alertas(activado_en DESC)
  WHERE estado = 'activo';

-- ---------------------------------------------------------------------------
-- Tabla: sos_ubicaciones
-- Historial de posiciones GPS durante un SOS activo.
-- Permite al agente ver el movimiento del afectado en tiempo real.
-- ---------------------------------------------------------------------------
CREATE TABLE public.sos_ubicaciones (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  sos_id        UUID          NOT NULL REFERENCES public.sos_alertas(id) ON DELETE CASCADE,
  lat           NUMERIC(10,7) NOT NULL,
  lng           NUMERIC(10,7) NOT NULL,
  geom          GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (
                  ST_SetSRID(ST_MakePoint(lng, lat), 4326)::GEOGRAPHY
                ) STORED,
  velocidad_kmh NUMERIC(5,1),
  registrado_en TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.sos_ubicaciones IS
  'Historial GPS durante un SOS. El agente ve el movimiento del afectado en tiempo real.';

CREATE INDEX idx_sos_ubicaciones_sos        ON public.sos_ubicaciones(sos_id);
CREATE INDEX idx_sos_ubicaciones_geom       ON public.sos_ubicaciones USING GIST(geom);
CREATE INDEX idx_sos_ubicaciones_registrado ON public.sos_ubicaciones(registrado_en DESC);

-- ---------------------------------------------------------------------------
-- Tabla: sos_despachos
-- Registro de unidades policiales despachadas a atender un SOS.
-- ---------------------------------------------------------------------------
CREATE TABLE public.sos_despachos (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  sos_id          UUID          NOT NULL REFERENCES public.sos_alertas(id),
  agente_id       UUID          NOT NULL REFERENCES public.agentes_policia(id),
  notas           TEXT,
  despachado_en   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  llegada_en      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.sos_despachos IS 'Registro de unidades despachadas a una alerta SOS.';

CREATE INDEX idx_sos_despachos_sos    ON public.sos_despachos(sos_id);
CREATE INDEX idx_sos_despachos_agente ON public.sos_despachos(agente_id);
