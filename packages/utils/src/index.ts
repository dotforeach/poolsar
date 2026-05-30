// =============================================================================
// poolsar v0.1.0 — @poolsar/utils
// Funciones utilitarias compartidas entre API, mobile y web.
// =============================================================================

// ---------------------------------------------------------------------------
// Fechas y tiempo
// ---------------------------------------------------------------------------

/** Formatea una fecha ISO a texto legible en español */
export function formatFecha(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  return new Date(iso).toLocaleDateString('es', {
    day: '2-digit', month: 'short', year: 'numeric', ...opts,
  });
}

/** Formatea hora HH:MM desde ISO */
export function formatHora(iso: string): string {
  return new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}

/** Minutos transcurridos desde una fecha ISO */
export function minutosDesde(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
}

/** Devuelve texto relativo: "hace 3 min", "hace 2h", etc. */
export function tiempoRelativo(iso: string): string {
  const mins = minutosDesde(iso);
  if (mins < 1)   return 'ahora';
  if (mins < 60)  return `hace ${mins}min`;
  if (mins < 1440) return `hace ${Math.floor(mins / 60)}h`;
  return `hace ${Math.floor(mins / 1440)}d`;
}

// ---------------------------------------------------------------------------
// Validaciones de dominio
// ---------------------------------------------------------------------------

/** Valida formato de placa centroamericana (flexible: P-123456, ABC-123) */
export function esPlacaValida(placa: string): boolean {
  return /^[A-Z0-9]{1,3}-?[0-9]{3,6}$/i.test(placa.trim());
}

/** Normaliza placa a mayúsculas sin espacios */
export function normalizarPlaca(placa: string): string {
  return placa.trim().toUpperCase().replace(/\s+/g, '');
}

/** Valida que un PIN de 4 dígitos sea correcto */
export function esPinValido(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

/** Valida formato de teléfono internacional */
export function esTelefonoValido(tel: string): boolean {
  return /^\+?[0-9]{8,15}$/.test(tel.replace(/\s/g, ''));
}

// ---------------------------------------------------------------------------
// Geolocalización
// ---------------------------------------------------------------------------

/** Distancia en kilómetros entre dos coordenadas (fórmula Haversine) */
export function distanciaKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number,
): number {
  const R    = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number): number { return (deg * Math.PI) / 180; }

/** Formatea distancia: "450 m" o "3.2 km" */
export function formatDistancia(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

/** Formatea duración en minutos: "1h 15min" o "45 min" */
export function formatDuracion(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

// ---------------------------------------------------------------------------
// Suscripción y rides
// ---------------------------------------------------------------------------

/** Porcentaje de rides usados en el mes */
export function porcentajeRidesUsados(usados: number, total = 60): number {
  return Math.round((usados / total) * 100);
}

/** Días restantes en el período de suscripción */
export function diasRestantesSuscripcion(periodoFin: string): number {
  const fin   = new Date(periodoFin);
  const hoy   = new Date();
  const diff  = fin.getTime() - hoy.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

/** Texto de estado de suscripción para mostrar al conductor */
export function textoEstadoSuscripcion(
  estado: string,
  ridesDisponibles: number,
  periodoFin: string,
): string {
  if (estado !== 'activa') return 'Suscripción inactiva';
  const dias = diasRestantesSuscripcion(periodoFin);
  if (ridesDisponibles === 0) return 'Sin rides disponibles este mes';
  if (dias <= 3) return `Vence en ${dias} día${dias !== 1 ? 's' : ''}`;
  return `${ridesDisponibles} rides disponibles`;
}

// ---------------------------------------------------------------------------
// Telemetría
// ---------------------------------------------------------------------------

/** Color del driving score para UI */
export function colorDrivingScore(score: number): string {
  if (score >= 85) return '#059669'; // verde
  if (score >= 70) return '#D97706'; // amarillo
  return '#DC2626';                   // rojo
}

/** Etiqueta del driving score */
export function etiquetaDrivingScore(score: number): string {
  if (score >= 90) return 'Excelente';
  if (score >= 80) return 'Muy bueno';
  if (score >= 70) return 'Bueno';
  if (score >= 60) return 'Regular';
  return 'Necesita mejorar';
}

// ---------------------------------------------------------------------------
// Seguridad / SOS
// ---------------------------------------------------------------------------

/** Genera el mensaje SMS de emergencia */
export function mensajeSosEmergencia(
  nombre: string,
  lat: number,
  lng: number,
  placa?: string,
): string {
  const mapsUrl = `https://maps.openstreetmap.org/?mlat=${lat}&mlon=${lng}`;
  const vehiculo = placa ? ` Vehículo: ${placa}.` : '';
  return `🚨 ALERTA SOS poolsar\n${nombre} necesita ayuda.${vehiculo}\nUbicación: ${mapsUrl}`;
}

/** Prioridad SOS según tiempo transcurrido */
export function prioridadSos(activadoEn: string): 'critica' | 'alta' | 'media' {
  const mins = minutosDesde(activadoEn);
  if (mins >= 10) return 'critica';
  if (mins >= 5)  return 'alta';
  return 'media';
}

// ---------------------------------------------------------------------------
// Formato de moneda
// ---------------------------------------------------------------------------
export function formatUSD(monto: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(monto);
}
