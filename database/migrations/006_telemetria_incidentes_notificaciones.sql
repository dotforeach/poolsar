-- =============================================================================
-- poolsar v0.1.0
-- Migration 006: Telemetría, Incidentes y Notificaciones
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tabla: telemetria_eventos
-- Eventos de telemetría detectados durante un ride.
-- Los datos de series de tiempo detallados van a InfluxDB.
-- Esta tabla almacena solo los EVENTOS relevantes (frenadas, excesos, etc.)
-- para que sean consultables en PostgreSQL sin tocar InfluxDB.
-- ---------------------------------------------------------------------------
CREATE TABLE public.telemetria_eventos (
  id                UUID                  PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id           UUID                  NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  conductor_id      UUID                  NOT NULL REFERENCES public.conductores(id),
  tipo              telemetry_event_type  NOT NULL,
  severidad         INT                   NOT NULL DEFAULT 1, -- 1=leve, 2=moderado, 3=severo
  lat               NUMERIC(10,7),
  lng               NUMERIC(10,7),
  velocidad_kmh     NUMERIC(5,1),
  valor_sensor      NUMERIC(8,4),          -- Valor del acelerómetro u otro sensor
  penalizacion      NUMERIC(4,2)           NOT NULL DEFAULT 0.00, -- Puntos restados al driving_score
  registrado_en     TIMESTAMPTZ           NOT NULL DEFAULT NOW(),

  CONSTRAINT telemetria_severidad CHECK (severidad BETWEEN 1 AND 3),
  CONSTRAINT telemetria_penalizacion CHECK (penalizacion BETWEEN 0 AND 10)
);

COMMENT ON TABLE public.telemetria_eventos IS
  'Eventos de manejo peligroso detectados por sensores del teléfono. '
  'Datos detallados de series de tiempo en InfluxDB. Este tabla guarda solo eventos relevantes.';

CREATE INDEX idx_telemetria_ride       ON public.telemetria_eventos(ride_id);
CREATE INDEX idx_telemetria_conductor  ON public.telemetria_eventos(conductor_id);
CREATE INDEX idx_telemetria_tipo       ON public.telemetria_eventos(tipo);
CREATE INDEX idx_telemetria_registrado ON public.telemetria_eventos(registrado_en DESC);

-- ---------------------------------------------------------------------------
-- Tabla: telemetria_resumen_ride
-- Resumen de telemetría por ride (se genera al completar el ride).
-- Usado para actualizar el driving_score del conductor.
-- ---------------------------------------------------------------------------
CREATE TABLE public.telemetria_resumen_ride (
  id                      UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id                 UUID          NOT NULL UNIQUE REFERENCES public.rides(id),
  conductor_id            UUID          NOT NULL REFERENCES public.conductores(id),

  -- Conteo de eventos por tipo
  frenadas_bruscas        INT           NOT NULL DEFAULT 0,
  aceleraciones_bruscas   INT           NOT NULL DEFAULT 0,
  curvas_pronunciadas     INT           NOT NULL DEFAULT 0,
  excesos_velocidad       INT           NOT NULL DEFAULT 0,
  desvios_ruta            INT           NOT NULL DEFAULT 0,

  -- Métricas del viaje
  velocidad_maxima_kmh    NUMERIC(5,1),
  velocidad_promedio_kmh  NUMERIC(5,1),
  distancia_km            NUMERIC(8,2),
  duracion_min            INT,

  -- Score calculado para este ride (0-100)
  score_ride              NUMERIC(5,2)  NOT NULL DEFAULT 100.00,
  penalizacion_total      NUMERIC(6,2)  NOT NULL DEFAULT 0.00,

  generado_en             TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.telemetria_resumen_ride IS
  'Resumen de telemetría por ride. Se genera al completar el viaje y actualiza el driving_score.';

CREATE INDEX idx_tel_resumen_conductor ON public.telemetria_resumen_ride(conductor_id);

-- ---------------------------------------------------------------------------
-- Tabla: incidentes
-- Reportes de incidentes entre usuarios. Gestionados por moderadores.
-- ---------------------------------------------------------------------------
CREATE TABLE public.incidentes (
  id                UUID              PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id           UUID              REFERENCES public.rides(id),
  reportado_por     UUID              NOT NULL REFERENCES public.users(id),
  reportado_contra  UUID              REFERENCES public.users(id),
  sos_id            UUID              REFERENCES public.sos_alertas(id),

  -- Descripción
  titulo            TEXT              NOT NULL,
  descripcion       TEXT              NOT NULL,
  evidencia_urls    TEXT[],           -- Array de URLs de fotos/videos en Storage

  -- Gestión
  estado            incident_status   NOT NULL DEFAULT 'abierto',
  asignado_a        UUID              REFERENCES public.users(id), -- Moderador asignado
  resolucion        TEXT,
  resuelto_en       TIMESTAMPTZ,

  created_at        TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ       NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.incidentes IS 'Reportes de incidentes. Gestionados por moderadores.';

CREATE INDEX idx_incidentes_ride       ON public.incidentes(ride_id);
CREATE INDEX idx_incidentes_reportado  ON public.incidentes(reportado_por);
CREATE INDEX idx_incidentes_estado     ON public.incidentes(estado);
CREATE INDEX idx_incidentes_asignado   ON public.incidentes(asignado_a);

-- ---------------------------------------------------------------------------
-- Tabla: notificaciones
-- Notificaciones enviadas a usuarios (push, SMS, email).
-- ---------------------------------------------------------------------------
CREATE TABLE public.notificaciones (
  id            UUID                  PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID                  NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tipo          notification_type     NOT NULL,
  titulo        TEXT                  NOT NULL,
  cuerpo        TEXT                  NOT NULL,
  datos         JSONB,                -- Payload adicional (ride_id, sos_id, etc.)
  leida         BOOLEAN               NOT NULL DEFAULT FALSE,
  leida_en      TIMESTAMPTZ,
  push_enviada  BOOLEAN               NOT NULL DEFAULT FALSE,
  push_enviada_en TIMESTAMPTZ,
  created_at    TIMESTAMPTZ           NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.notificaciones IS 'Historial de notificaciones push y en-app para todos los usuarios.';

CREATE INDEX idx_notificaciones_user   ON public.notificaciones(user_id);
CREATE INDEX idx_notificaciones_leida  ON public.notificaciones(user_id, leida) WHERE leida = FALSE;
CREATE INDEX idx_notificaciones_tipo   ON public.notificaciones(tipo);

-- ---------------------------------------------------------------------------
-- Tabla: audit_log
-- Registro de acciones críticas en el sistema (solo admin puede ver).
-- ---------------------------------------------------------------------------
CREATE TABLE public.audit_log (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id      UUID          NOT NULL REFERENCES public.users(id),
  accion          TEXT          NOT NULL,   -- 'suspender_cuenta', 'verificar_documento', etc.
  tabla_afectada  TEXT,
  registro_id     UUID,
  datos_antes     JSONB,
  datos_despues   JSONB,
  ip_address      INET,
  user_agent      TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.audit_log IS
  'Registro de auditoría de acciones críticas. Solo visible para administradores.';

CREATE INDEX idx_audit_log_usuario    ON public.audit_log(usuario_id);
CREATE INDEX idx_audit_log_created_at ON public.audit_log(created_at DESC);
CREATE INDEX idx_audit_log_accion     ON public.audit_log(accion);
