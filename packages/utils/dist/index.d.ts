/** Formatea una fecha ISO a texto legible en español */
export declare function formatFecha(iso: string, opts?: Intl.DateTimeFormatOptions): string;
/** Formatea hora HH:MM desde ISO */
export declare function formatHora(iso: string): string;
/** Minutos transcurridos desde una fecha ISO */
export declare function minutosDesde(iso: string): number;
/** Devuelve texto relativo: "hace 3 min", "hace 2h", etc. */
export declare function tiempoRelativo(iso: string): string;
/** Valida formato de placa centroamericana (flexible: P-123456, ABC-123) */
export declare function esPlacaValida(placa: string): boolean;
/** Normaliza placa a mayúsculas sin espacios */
export declare function normalizarPlaca(placa: string): string;
/** Valida que un PIN de 4 dígitos sea correcto */
export declare function esPinValido(pin: string): boolean;
/** Valida formato de teléfono internacional */
export declare function esTelefonoValido(tel: string): boolean;
/** Distancia en kilómetros entre dos coordenadas (fórmula Haversine) */
export declare function distanciaKm(lat1: number, lng1: number, lat2: number, lng2: number): number;
/** Formatea distancia: "450 m" o "3.2 km" */
export declare function formatDistancia(km: number): string;
/** Formatea duración en minutos: "1h 15min" o "45 min" */
export declare function formatDuracion(minutos: number): string;
/** Porcentaje de rides usados en el mes */
export declare function porcentajeRidesUsados(usados: number, total?: number): number;
/** Días restantes en el período de suscripción */
export declare function diasRestantesSuscripcion(periodoFin: string): number;
/** Texto de estado de suscripción para mostrar al conductor */
export declare function textoEstadoSuscripcion(estado: string, ridesDisponibles: number, periodoFin: string): string;
/** Color del driving score para UI */
export declare function colorDrivingScore(score: number): string;
/** Etiqueta del driving score */
export declare function etiquetaDrivingScore(score: number): string;
/** Genera el mensaje SMS de emergencia */
export declare function mensajeSosEmergencia(nombre: string, lat: number, lng: number, placa?: string): string;
/** Prioridad SOS según tiempo transcurrido */
export declare function prioridadSos(activadoEn: string): 'critica' | 'alta' | 'media';
export declare function formatUSD(monto: number): string;
//# sourceMappingURL=index.d.ts.map