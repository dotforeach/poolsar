-- =============================================================================
-- poolsar v0.1.0
-- Migration 002: Usuarios y Perfiles
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tabla: users
-- Extiende auth.users de Supabase. Almacena datos comunes a todos los roles.
-- ---------------------------------------------------------------------------
CREATE TABLE public.users (
  id                  UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_id             UUID          UNIQUE NOT NULL, -- FK a auth.users de Supabase
  role                user_role     NOT NULL,
  account_status      account_status NOT NULL DEFAULT 'pendiente_verificacion',
  email               TEXT          UNIQUE NOT NULL,
  phone               TEXT          UNIQUE,
  phone_verified      BOOLEAN       NOT NULL DEFAULT FALSE,
  full_name           TEXT          NOT NULL,
  avatar_url          TEXT,                          -- URL en MinIO/Storage
  date_of_birth       DATE,
  push_token          TEXT,                          -- Token Ntfy.sh para notificaciones
  last_seen_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT users_email_format CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  CONSTRAINT users_phone_format CHECK (phone ~* '^\+?[0-9]{8,15}$')
);

COMMENT ON TABLE public.users IS 'Tabla central de usuarios. Todos los roles tienen un registro aquí.';
COMMENT ON COLUMN public.users.auth_id IS 'Referencia al ID de Supabase Auth (auth.users.id).';

-- ---------------------------------------------------------------------------
-- Tabla: conductores
-- Perfil extendido exclusivo del rol conductor.
-- ---------------------------------------------------------------------------
CREATE TABLE public.conductores (
  id                        UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id                   UUID          NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,

  -- Licencia de conducir
  licencia_numero           TEXT          NOT NULL,
  licencia_tipo             TEXT          NOT NULL,       -- A, B, C, etc.
  licencia_vence            DATE          NOT NULL,
  licencia_url              TEXT,                         -- Foto en Storage
  licencia_verificada       verification_status NOT NULL DEFAULT 'pendiente',

  -- Antecedentes
  antecedentes_verificados  BOOLEAN       NOT NULL DEFAULT FALSE,
  antecedentes_fecha        DATE,
  antecedentes_url          TEXT,

  -- Score de manejo (telemetría) 0-100
  driving_score             NUMERIC(5,2)  NOT NULL DEFAULT 100.00,

  -- Calificación promedio como conductor
  rating_promedio           NUMERIC(3,2)  NOT NULL DEFAULT 0.00,
  rating_total_votos        INT           NOT NULL DEFAULT 0,

  -- Rides acumulados (histórico total)
  rides_completados_total   INT           NOT NULL DEFAULT 0,

  created_at                TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT conductores_driving_score_range CHECK (driving_score BETWEEN 0 AND 100),
  CONSTRAINT conductores_rating_range CHECK (rating_promedio BETWEEN 0 AND 5)
);

COMMENT ON TABLE public.conductores IS 'Perfil extendido del conductor. Relación 1:1 con users.';

-- ---------------------------------------------------------------------------
-- Tabla: pasajeros
-- Perfil extendido exclusivo del rol pasajero.
-- ---------------------------------------------------------------------------
CREATE TABLE public.pasajeros (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id               UUID          NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,

  -- Preferencias de viaje
  preferencia_musica    BOOLEAN       NOT NULL DEFAULT TRUE,
  preferencia_ac        BOOLEAN       NOT NULL DEFAULT TRUE,
  preferencia_silencio  BOOLEAN       NOT NULL DEFAULT FALSE,

  -- Calificación promedio como pasajero
  rating_promedio       NUMERIC(3,2)  NOT NULL DEFAULT 0.00,
  rating_total_votos    INT           NOT NULL DEFAULT 0,

  -- Rides acumulados
  rides_completados_total INT         NOT NULL DEFAULT 0,

  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT pasajeros_rating_range CHECK (rating_promedio BETWEEN 0 AND 5)
);

COMMENT ON TABLE public.pasajeros IS 'Perfil extendido del pasajero. Relación 1:1 con users.';

-- ---------------------------------------------------------------------------
-- Tabla: moderadores
-- Perfil extendido del rol moderador (no puede acceder a datos financieros).
-- ---------------------------------------------------------------------------
CREATE TABLE public.moderadores (
  id                UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID          NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  puede_suspender   BOOLEAN       NOT NULL DEFAULT TRUE,
  puede_verificar   BOOLEAN       NOT NULL DEFAULT TRUE,
  departamento      TEXT,
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.moderadores IS 'Perfil del moderador. Sin acceso a datos financieros ni configuración del sistema.';

-- ---------------------------------------------------------------------------
-- Tabla: agentes_policia
-- Perfil extendido del agente de policía con acceso al dashboard SOS.
-- ---------------------------------------------------------------------------
CREATE TABLE public.agentes_policia (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID          NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  badge_numero    TEXT          NOT NULL UNIQUE,  -- Número de placa/badge
  unidad          TEXT,                           -- Unidad o destacamento
  turno           TEXT,                           -- Mañana, tarde, noche
  activo_turno    BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.agentes_policia IS 'Perfil del agente de policía. Solo accede al dashboard de SOSs activos.';

-- ---------------------------------------------------------------------------
-- Tabla: administradores
-- Perfil del administrador con acceso total al sistema.
-- ---------------------------------------------------------------------------
CREATE TABLE public.administradores (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID          NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  puede_crear_roles BOOLEAN     NOT NULL DEFAULT TRUE,
  nivel_acceso    INT           NOT NULL DEFAULT 1, -- 1=admin, 2=super_admin
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.administradores IS 'Perfil del administrador. Acceso total: configuración, métricas financieras, gestión de roles.';

-- ---------------------------------------------------------------------------
-- Tabla: contactos_emergencia
-- Contacto de emergencia de cualquier usuario (conductor o pasajero).
-- ---------------------------------------------------------------------------
CREATE TABLE public.contactos_emergencia (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID          NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  nombre        TEXT          NOT NULL,
  telefono      TEXT          NOT NULL,
  relacion      TEXT          NOT NULL,  -- Familiar, amigo, pareja, etc.
  es_principal  BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT contactos_emergencia_telefono_format CHECK (telefono ~* '^\+?[0-9]{8,15}$')
);

COMMENT ON TABLE public.contactos_emergencia IS 'Contactos de emergencia. Al activar SOS se notifica al contacto principal.';

-- ---------------------------------------------------------------------------
-- Tabla: documentos_identidad
-- Documentos cargados por el usuario para verificación KYC.
-- ---------------------------------------------------------------------------
CREATE TABLE public.documentos_identidad (
  id                  UUID                  PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID                  NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tipo                document_type         NOT NULL,
  numero              TEXT                  NOT NULL,
  fecha_vencimiento   DATE,
  url_frente          TEXT                  NOT NULL,   -- URL en Storage
  url_reverso         TEXT,
  url_selfie          TEXT,                             -- Selfie con documento
  estado              verification_status   NOT NULL DEFAULT 'pendiente',
  revisado_por        UUID                  REFERENCES public.users(id),
  notas_revision      TEXT,
  created_at          TIMESTAMPTZ           NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ           NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.documentos_identidad IS 'Documentos KYC. Revisados por moderadores. Fotos almacenadas en MinIO.';
