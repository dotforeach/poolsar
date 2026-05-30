export declare const SUSCRIPCION: {
    readonly PRECIO_USD: 30;
    readonly RIDES_POR_MES: 60;
    readonly RIDES_POR_DIA_IDEAL: 2;
    readonly DIAS_GRACIA: 3;
    readonly ALERTA_DIAS_VENCE: 5;
    readonly ALERTA_RIDES_POCOS: 10;
};
export declare const RIDES: {
    readonly RADIO_BUSQUEDA_KM_DEFAULT: 2;
    readonly RADIO_BUSQUEDA_KM_MAX: 20;
    readonly ASIENTOS_MIN: 1;
    readonly ASIENTOS_MAX: 8;
    readonly MINUTOS_ANTICIPACION_MIN: 5;
    readonly HORAS_ANTICIPACION_MAX: 72;
    readonly PIN_LONGITUD: 4;
    readonly UBICACION_INTERVALO_SEG: 5;
};
export declare const SOS: {
    readonly SEGUNDOS_CONFIRMACION: 3;
    readonly GPS_INTERVALO_SEG: 5;
    readonly SMS_REINTENTOS: 3;
    readonly SMS_BACKOFF_MS: 2000;
    readonly NOTIFICAR_AGENTES: true;
    readonly ALERTA_MINUTOS_SIN_ATENCION: 10;
};
export declare const TELEMETRIA: {
    readonly ACELEROMETRO_HZ: 4;
    readonly GPS_INTERVALO_SEG: 1;
    readonly FLUSH_INTERVALO_SEG: 60;
    readonly BATCH_MAXIMO_PUNTOS: 60;
    readonly UMBRALES: {
        readonly FRENADA_BRUSCA_G: {
            readonly leve: 0.4;
            readonly moderado: 0.7;
            readonly severo: 1;
        };
        readonly ACELERACION_BRUSCA_G: {
            readonly leve: 0.3;
            readonly moderado: 0.6;
            readonly severo: 0.9;
        };
        readonly CURVA_PRONUNCIADA_G: {
            readonly leve: 0.3;
            readonly moderado: 0.5;
            readonly severo: 0.75;
        };
        readonly EXCESO_VELOCIDAD_KMH: {
            readonly leve: 90;
            readonly moderado: 110;
            readonly severo: 130;
        };
    };
    readonly PENALIZACIONES: {
        readonly frenada_brusca: readonly [1, 2.5, 5];
        readonly aceleracion_brusca: readonly [0.5, 1.5, 3];
        readonly curva_pronunciada: readonly [0.5, 1.5, 3];
        readonly exceso_velocidad: readonly [2, 4, 8];
        readonly desvio_ruta: readonly [1, 2, 3];
        readonly telefono_en_mano: readonly [3, 5, 8];
    };
    readonly SCORE_MIN: 0;
    readonly SCORE_MAX: 100;
    readonly SCORE_PROMEDIO_RIDES: 20;
};
export declare const CALIFICACIONES: {
    readonly MIN: 1;
    readonly MAX: 5;
    readonly SUSPENDER_BAJO: 3.5;
    readonly MINIMO_VOTOS_SUSPENSION: 10;
};
export declare const DOCUMENTOS: {
    readonly ALERTA_VENCE_DIAS: 30;
    readonly TIPOS_ACEPTADOS: readonly ["dui", "pasaporte", "licencia_conducir"];
    readonly TAMANO_MAX_MB: 10;
};
export declare const RATE_LIMIT: {
    readonly SOLICITUDES_POR_SEG: 10;
    readonly SOLICITUDES_POR_10SEG: 50;
    readonly SOLICITUDES_POR_MIN: 200;
    readonly SOS_COOLDOWN_SEG: 30;
};
export declare const MAPAS: {
    readonly CENTRO_DEFAULT_LAT: 14.6349;
    readonly CENTRO_DEFAULT_LNG: -90.5133;
    readonly ZOOM_DEFAULT: 13;
    readonly ZOOM_SOS: 16;
    readonly TILE_URL: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
    readonly NOMINATIM_URL: "http://localhost:8081";
    readonly OSRM_URL: "http://localhost:5001";
};
export type TipoDocumento = typeof DOCUMENTOS.TIPOS_ACEPTADOS[number];
export type NivelSeveridad = 1 | 2 | 3;
//# sourceMappingURL=index.d.ts.map