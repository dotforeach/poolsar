"use strict";
// =============================================================================
// poolsar v0.1.0 — @poolsar/utils
// Funciones utilitarias compartidas entre API, mobile y web.
// =============================================================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatFecha = formatFecha;
exports.formatHora = formatHora;
exports.minutosDesde = minutosDesde;
exports.tiempoRelativo = tiempoRelativo;
exports.esPlacaValida = esPlacaValida;
exports.normalizarPlaca = normalizarPlaca;
exports.esPinValido = esPinValido;
exports.esTelefonoValido = esTelefonoValido;
exports.distanciaKm = distanciaKm;
exports.formatDistancia = formatDistancia;
exports.formatDuracion = formatDuracion;
exports.porcentajeRidesUsados = porcentajeRidesUsados;
exports.diasRestantesSuscripcion = diasRestantesSuscripcion;
exports.textoEstadoSuscripcion = textoEstadoSuscripcion;
exports.colorDrivingScore = colorDrivingScore;
exports.etiquetaDrivingScore = etiquetaDrivingScore;
exports.mensajeSosEmergencia = mensajeSosEmergencia;
exports.prioridadSos = prioridadSos;
exports.formatUSD = formatUSD;
// ---------------------------------------------------------------------------
// Fechas y tiempo
// ---------------------------------------------------------------------------
/** Formatea una fecha ISO a texto legible en español */
function formatFecha(iso, opts) {
    return new Date(iso).toLocaleDateString('es', {
        day: '2-digit', month: 'short', year: 'numeric', ...opts,
    });
}
/** Formatea hora HH:MM desde ISO */
function formatHora(iso) {
    return new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}
/** Minutos transcurridos desde una fecha ISO */
function minutosDesde(iso) {
    return Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
}
/** Devuelve texto relativo: "hace 3 min", "hace 2h", etc. */
function tiempoRelativo(iso) {
    const mins = minutosDesde(iso);
    if (mins < 1)
        return 'ahora';
    if (mins < 60)
        return `hace ${mins}min`;
    if (mins < 1440)
        return `hace ${Math.floor(mins / 60)}h`;
    return `hace ${Math.floor(mins / 1440)}d`;
}
// ---------------------------------------------------------------------------
// Validaciones de dominio
// ---------------------------------------------------------------------------
/** Valida formato de placa centroamericana (flexible: P-123456, ABC-123) */
function esPlacaValida(placa) {
    return /^[A-Z0-9]{1,3}-?[0-9]{3,6}$/i.test(placa.trim());
}
/** Normaliza placa a mayúsculas sin espacios */
function normalizarPlaca(placa) {
    return placa.trim().toUpperCase().replace(/\s+/g, '');
}
/** Valida que un PIN de 4 dígitos sea correcto */
function esPinValido(pin) {
    return /^\d{4}$/.test(pin);
}
/** Valida formato de teléfono internacional */
function esTelefonoValido(tel) {
    return /^\+?[0-9]{8,15}$/.test(tel.replace(/\s/g, ''));
}
// ---------------------------------------------------------------------------
// Geolocalización
// ---------------------------------------------------------------------------
/** Distancia en kilómetros entre dos coordenadas (fórmula Haversine) */
function distanciaKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function toRad(deg) { return (deg * Math.PI) / 180; }
/** Formatea distancia: "450 m" o "3.2 km" */
function formatDistancia(km) {
    if (km < 1)
        return `${Math.round(km * 1000)} m`;
    return `${km.toFixed(1)} km`;
}
/** Formatea duración en minutos: "1h 15min" o "45 min" */
function formatDuracion(minutos) {
    if (minutos < 60)
        return `${minutos} min`;
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return m > 0 ? `${h}h ${m}min` : `${h}h`;
}
// ---------------------------------------------------------------------------
// Suscripción y rides
// ---------------------------------------------------------------------------
/** Porcentaje de rides usados en el mes */
function porcentajeRidesUsados(usados, total = 60) {
    return Math.round((usados / total) * 100);
}
/** Días restantes en el período de suscripción */
function diasRestantesSuscripcion(periodoFin) {
    const fin = new Date(periodoFin);
    const hoy = new Date();
    const diff = fin.getTime() - hoy.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}
/** Texto de estado de suscripción para mostrar al conductor */
function textoEstadoSuscripcion(estado, ridesDisponibles, periodoFin) {
    if (estado !== 'activa')
        return 'Suscripción inactiva';
    const dias = diasRestantesSuscripcion(periodoFin);
    if (ridesDisponibles === 0)
        return 'Sin rides disponibles este mes';
    if (dias <= 3)
        return `Vence en ${dias} día${dias !== 1 ? 's' : ''}`;
    return `${ridesDisponibles} rides disponibles`;
}
// ---------------------------------------------------------------------------
// Telemetría
// ---------------------------------------------------------------------------
/** Color del driving score para UI */
function colorDrivingScore(score) {
    if (score >= 85)
        return '#059669'; // verde
    if (score >= 70)
        return '#D97706'; // amarillo
    return '#DC2626'; // rojo
}
/** Etiqueta del driving score */
function etiquetaDrivingScore(score) {
    if (score >= 90)
        return 'Excelente';
    if (score >= 80)
        return 'Muy bueno';
    if (score >= 70)
        return 'Bueno';
    if (score >= 60)
        return 'Regular';
    return 'Necesita mejorar';
}
// ---------------------------------------------------------------------------
// Seguridad / SOS
// ---------------------------------------------------------------------------
/** Genera el mensaje SMS de emergencia */
function mensajeSosEmergencia(nombre, lat, lng, placa) {
    const mapsUrl = `https://maps.openstreetmap.org/?mlat=${lat}&mlon=${lng}`;
    const vehiculo = placa ? ` Vehículo: ${placa}.` : '';
    return `🚨 ALERTA SOS poolsar\n${nombre} necesita ayuda.${vehiculo}\nUbicación: ${mapsUrl}`;
}
/** Prioridad SOS según tiempo transcurrido */
function prioridadSos(activadoEn) {
    const mins = minutosDesde(activadoEn);
    if (mins >= 10)
        return 'critica';
    if (mins >= 5)
        return 'alta';
    return 'media';
}
// ---------------------------------------------------------------------------
// Formato de moneda
// ---------------------------------------------------------------------------
function formatUSD(monto) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(monto);
}
//# sourceMappingURL=index.js.map