-- =============================================================================
-- poolsar v0.1.0
-- Migration 001: Extensions & Enums
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- Custom types / enums
-- ---------------------------------------------------------------------------

-- Roles del sistema
CREATE TYPE user_role AS ENUM (
  'conductor',
  'pasajero',
  'moderador',
  'agente_policia',
  'administrador'
);

-- Estado de la cuenta de usuario
CREATE TYPE account_status AS ENUM (
  'pendiente_verificacion',
  'activo',
  'suspendido_temporal',
  'suspendido_permanente',
  'baneado'
);

-- Estado del ride
CREATE TYPE ride_status AS ENUM (
  'publicado',
  'en_camino_pasajero',
  'en_curso',
  'completado',
  'cancelado_conductor',
  'cancelado_pasajero'
);

-- Estado de la solicitud de un pasajero a un ride
CREATE TYPE ride_request_status AS ENUM (
  'pendiente',
  'aceptada',
  'rechazada',
  'cancelada'
);

-- Estado de la suscripción del conductor
CREATE TYPE subscription_status AS ENUM (
  'activa',
  'vencida',
  'cancelada',
  'en_gracia'
);

-- Estado de un incidente / reporte
CREATE TYPE incident_status AS ENUM (
  'abierto',
  'en_revision',
  'resuelto',
  'cerrado',
  'escalado'
);

-- Prioridad de un incidente SOS
CREATE TYPE sos_priority AS ENUM (
  'baja',
  'media',
  'alta',
  'critica'
);

-- Estado de un SOS
CREATE TYPE sos_status AS ENUM (
  'activo',
  'atendido',
  'falsa_alarma',
  'cerrado'
);

-- Tipo de documento de identidad
CREATE TYPE document_type AS ENUM (
  'dui',
  'pasaporte',
  'licencia_conducir'
);

-- Estado de verificación de documento
CREATE TYPE verification_status AS ENUM (
  'pendiente',
  'aprobado',
  'rechazado',
  'vencido'
);

-- Método de pago
CREATE TYPE payment_method AS ENUM (
  'stripe',
  'mercadopago',
  'efectivo'
);

-- Estado de pago de suscripción
CREATE TYPE payment_status AS ENUM (
  'pendiente',
  'completado',
  'fallido',
  'reembolsado'
);

-- Tipo de evento de telemetría
CREATE TYPE telemetry_event_type AS ENUM (
  'frenada_brusca',
  'aceleracion_brusca',
  'curva_pronunciada',
  'exceso_velocidad',
  'desvio_ruta',
  'telefono_en_mano'
);

-- Tipo de notificación
CREATE TYPE notification_type AS ENUM (
  'ride_solicitud',
  'ride_aceptado',
  'ride_iniciado',
  'ride_completado',
  'ride_cancelado',
  'sos_activado',
  'suscripcion_vence',
  'documento_vence',
  'cuenta_suspendida',
  'calificacion_recibida'
);
