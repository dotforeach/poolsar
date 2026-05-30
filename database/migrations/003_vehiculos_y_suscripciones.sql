-- =============================================================================
-- poolsar v0.1.0
-- Migration 003: Vehículos y Suscripciones
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tabla: vehiculos
-- Cada conductor puede registrar uno o más vehículos.
-- Solo un vehículo puede estar activo a la vez.
-- ---------------------------------------------------------------------------
CREATE TABLE public.vehiculos (
  id                  UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  conductor_id        UUID          NOT NULL REFERENCES public.conductores(id) ON DELETE CASCADE,

  -- Datos del vehículo
  marca               TEXT          NOT NULL,
  modelo              TEXT          NOT NULL,
  anio                INT           NOT NULL,
  color               TEXT          NOT NULL,
  placa               TEXT          NOT NULL UNIQUE,
  capacidad_pasajeros INT           NOT NULL DEFAULT 4,

  -- Fotos del vehículo (URLs en Storage)
  foto_frente_url     TEXT,
  foto_interior_url   TEXT,
  foto_lateral_url    TEXT,

  -- Documentos del vehículo
  soat_numero         TEXT,
  soat_vence          DATE,
  soat_url            TEXT,
  soat_estado         verification_status NOT NULL DEFAULT 'pendiente',

  revision_tecnica_vence  DATE,
  revision_tecnica_url    TEXT,
  revision_tecnica_estado verification_status NOT NULL DEFAULT 'pendiente',

  -- Estado
  activo              BOOLEAN       NOT NULL DEFAULT TRUE,  -- Vehículo activo para rides
  verificado          BOOLEAN       NOT NULL DEFAULT FALSE,

  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT vehiculos_anio_valido    CHECK (anio BETWEEN 1990 AND EXTRACT(YEAR FROM NOW()) + 1),
  CONSTRAINT vehiculos_capacidad      CHECK (capacidad_pasajeros BETWEEN 1 AND 8)
);

COMMENT ON TABLE public.vehiculos IS 'Vehículos registrados por conductores. SOAT y revisión técnica deben estar vigentes para crear rides.';

-- Índice para búsqueda por placa
CREATE INDEX idx_vehiculos_placa ON public.vehiculos(placa);
CREATE INDEX idx_vehiculos_conductor ON public.vehiculos(conductor_id);

-- ---------------------------------------------------------------------------
-- Tabla: suscripciones
-- Control mensual de la suscripción del conductor ($30/mes, 60 rides).
-- ---------------------------------------------------------------------------
CREATE TABLE public.suscripciones (
  id                      UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
  conductor_id            UUID                NOT NULL REFERENCES public.conductores(id) ON DELETE CASCADE,

  -- Período de la suscripción
  periodo_inicio          DATE                NOT NULL,
  periodo_fin             DATE                NOT NULL,

  -- Estado
  estado                  subscription_status NOT NULL DEFAULT 'activa',

  -- Contador de rides (máximo 60, NO acumulable)
  rides_disponibles       INT                 NOT NULL DEFAULT 60,
  rides_usados            INT                 NOT NULL DEFAULT 0,

  -- Datos de pago
  metodo_pago             payment_method      NOT NULL DEFAULT 'stripe',
  monto                   NUMERIC(10,2)       NOT NULL DEFAULT 30.00,
  moneda                  TEXT                NOT NULL DEFAULT 'USD',
  pago_estado             payment_status      NOT NULL DEFAULT 'pendiente',
  stripe_subscription_id  TEXT,                -- ID en Stripe
  stripe_payment_intent   TEXT,
  mp_preference_id        TEXT,                -- ID en MercadoPago

  -- Metadatos
  renovacion_automatica   BOOLEAN             NOT NULL DEFAULT TRUE,
  created_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

  CONSTRAINT suscripciones_rides_valido CHECK (rides_usados <= 60),
  CONSTRAINT suscripciones_disponibles  CHECK (rides_disponibles >= 0),
  CONSTRAINT suscripciones_periodo      CHECK (periodo_fin > periodo_inicio)
);

COMMENT ON TABLE public.suscripciones IS
  'Suscripción mensual del conductor. 60 rides/mes, no acumulables. Se resetea al inicio de cada período.';

CREATE INDEX idx_suscripciones_conductor ON public.suscripciones(conductor_id);
CREATE INDEX idx_suscripciones_estado    ON public.suscripciones(estado);
CREATE INDEX idx_suscripciones_periodo   ON public.suscripciones(periodo_inicio, periodo_fin);

-- ---------------------------------------------------------------------------
-- Tabla: pagos
-- Registro histórico de todos los pagos de suscripciones.
-- ---------------------------------------------------------------------------
CREATE TABLE public.pagos (
  id                    UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
  suscripcion_id        UUID            NOT NULL REFERENCES public.suscripciones(id),
  conductor_id          UUID            NOT NULL REFERENCES public.conductores(id),

  monto                 NUMERIC(10,2)   NOT NULL,
  moneda                TEXT            NOT NULL DEFAULT 'USD',
  metodo_pago           payment_method  NOT NULL,
  estado                payment_status  NOT NULL DEFAULT 'pendiente',

  -- Referencias externas de pasarela de pago
  referencia_externa    TEXT,           -- ID de la transacción en Stripe/MP
  payload_respuesta     JSONB,          -- Respuesta completa del webhook

  procesado_en          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.pagos IS 'Historial completo de pagos de suscripciones.';

CREATE INDEX idx_pagos_suscripcion ON public.pagos(suscripcion_id);
CREATE INDEX idx_pagos_conductor   ON public.pagos(conductor_id);
CREATE INDEX idx_pagos_estado      ON public.pagos(estado);
