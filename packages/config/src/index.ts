// =============================================================================
// poolsar v0.1.0 — @poolsar/config
// Constantes de negocio compartidas entre API, mobile y web.
// Cambiar aquí actualiza toda la plataforma.
// =============================================================================

// ---------------------------------------------------------------------------
// Suscripción
// ---------------------------------------------------------------------------
export const SUSCRIPCION = {
  PRECIO_USD:          30.00,
  RIDES_POR_MES:       60,
  RIDES_POR_DIA_IDEAL: 2,       // 60 / 30 días
  DIAS_GRACIA:         3,        // Días de gracia tras fallo de pago
  ALERTA_DIAS_VENCE:   5,        // Avisar cuando falten N días para vencer
  ALERTA_RIDES_POCOS:  10,       // Avisar cuando queden N rides disponibles
} as const;

// ---------------------------------------------------------------------------
// Rides
// ---------------------------------------------------------------------------
export const RIDES = {
  RADIO_BUSQUEDA_KM_DEFAULT:  2,
  RADIO_BUSQUEDA_KM_MAX:      20,
  ASIENTOS_MIN:               1,
  ASIENTOS_MAX:               8,
  MINUTOS_ANTICIPACION_MIN:   5,    // Ride debe ser al menos 5min en el futuro
  HORAS_ANTICIPACION_MAX:     72,   // Ride no puede ser más de 72h en el futuro
  PIN_LONGITUD:               4,
  UBICACION_INTERVALO_SEG:    5,    // GPS cada 5 segundos durante ride activo
} as const;

// ---------------------------------------------------------------------------
// SOS
// ---------------------------------------------------------------------------
export const SOS = {
  SEGUNDOS_CONFIRMACION:      3,    // Mantener presionado N segundos para activar
  GPS_INTERVALO_SEG:          5,    // Actualizar GPS cada N segundos durante SOS
  SMS_REINTENTOS:             3,
  SMS_BACKOFF_MS:             2000,
  NOTIFICAR_AGENTES:          true,
  ALERTA_MINUTOS_SIN_ATENCION: 10,  // Escalar prioridad a 'critica' después de N min
} as const;

// ---------------------------------------------------------------------------
// Telemetría
// ---------------------------------------------------------------------------
export const TELEMETRIA = {
  ACELEROMETRO_HZ:            4,    // 4 lecturas por segundo
  GPS_INTERVALO_SEG:          1,
  FLUSH_INTERVALO_SEG:        60,   // Enviar batch cada 60s
  BATCH_MAXIMO_PUNTOS:        60,
  UMBRALES: {
    FRENADA_BRUSCA_G:         { leve: 0.4,  moderado: 0.7, severo: 1.0  },
    ACELERACION_BRUSCA_G:     { leve: 0.3,  moderado: 0.6, severo: 0.9  },
    CURVA_PRONUNCIADA_G:      { leve: 0.3,  moderado: 0.5, severo: 0.75 },
    EXCESO_VELOCIDAD_KMH:     { leve: 90,   moderado: 110, severo: 130  },
  },
  PENALIZACIONES: {
    frenada_brusca:      [1.0, 2.5, 5.0],
    aceleracion_brusca:  [0.5, 1.5, 3.0],
    curva_pronunciada:   [0.5, 1.5, 3.0],
    exceso_velocidad:    [2.0, 4.0, 8.0],
    desvio_ruta:         [1.0, 2.0, 3.0],
    telefono_en_mano:    [3.0, 5.0, 8.0],
  },
  SCORE_MIN:                  0,
  SCORE_MAX:                  100,
  SCORE_PROMEDIO_RIDES:       20,   // Promedio móvil de N últimos rides
} as const;

// ---------------------------------------------------------------------------
// Calificaciones
// ---------------------------------------------------------------------------
export const CALIFICACIONES = {
  MIN:                        1,
  MAX:                        5,
  SUSPENDER_BAJO:             3.5,   // Suspender cuenta si rating < N
  MINIMO_VOTOS_SUSPENSION:    10,    // Mínimo de votos antes de suspender
} as const;

// ---------------------------------------------------------------------------
// Documentos
// ---------------------------------------------------------------------------
export const DOCUMENTOS = {
  ALERTA_VENCE_DIAS:          30,   // Avisar N días antes del vencimiento
  TIPOS_ACEPTADOS:            ['dui', 'pasaporte', 'licencia_conducir'] as const,
  TAMANO_MAX_MB:              10,
} as const;

// ---------------------------------------------------------------------------
// Seguridad / Rate limiting
// ---------------------------------------------------------------------------
export const RATE_LIMIT = {
  SOLICITUDES_POR_SEG:        10,
  SOLICITUDES_POR_10SEG:      50,
  SOLICITUDES_POR_MIN:        200,
  SOS_COOLDOWN_SEG:           30,   // Segundos mínimos entre SOSs del mismo usuario
} as const;

// ---------------------------------------------------------------------------
// GPS / Mapas
// ---------------------------------------------------------------------------
export const MAPAS = {
  CENTRO_DEFAULT_LAT:         14.6349,  // Guatemala City
  CENTRO_DEFAULT_LNG:         -90.5133,
  ZOOM_DEFAULT:               13,
  ZOOM_SOS:                   16,
  TILE_URL:                   'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  NOMINATIM_URL:              'http://localhost:8081',
  OSRM_URL:                   'http://localhost:5001',
} as const;

// ---------------------------------------------------------------------------
// Exports de tipo útiles
// ---------------------------------------------------------------------------
export type TipoDocumento   = typeof DOCUMENTOS.TIPOS_ACEPTADOS[number];
export type NivelSeveridad  = 1 | 2 | 3;
