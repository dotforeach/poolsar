// =============================================================================
// poolsar v0.3.0 — Servicio de Facturación Electrónica DGI
// Integración con eFactura PTY (https://www.efacturapty.com)
//
// URLs oficiales:
//   Producción:  https://api.efacturapty.com
//   Staging:     https://api-staging.efacturapty.com (confirmar con eFactura)
//   Swagger:     https://api.efacturapty.com/api-doc/index.html
//   Docs:        https://efacturapty.stoplight.io/docs/efactura-api
//
// Variables de entorno requeridas:
//   EFACTURA_API_KEY     → API key proporcionada por eFactura PTY
//   EFACTURA_SANDBOX     → 'true' para usar mocks, 'false' para producción real
//   EFACTURA_EMISOR_RUC  → RUC de poolsar registrado ante DGI
//   EFACTURA_EMISOR_DV   → Dígito verificador del RUC de poolsar
//   EFACTURA_PUNTO_FACTURACION → Número de punto de facturación (ej: 001)
// =============================================================================

import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// ---------------------------------------------------------------------------
// Tipos basados en la especificación técnica DGI Panamá y API de eFactura PTY
// Ref: https://efacturapty.stoplight.io/docs/efactura-api
// ---------------------------------------------------------------------------

export interface EFacturaItem {
    descripcion: string;
    cantidad: number;
    precioUnitario: number;
    precioTotal: number;
    tasaITBMS: number;   // 0 = exento, 7 = 7%, 10 = 10%
    montoITBMS: number;
    codigoProducto?: string;
    unidadMedida?: string;   // 'und', 'mes', 'dia', etc.
}

export interface EFacturaReceptor {
    tipoContribuyente: number;  // 1 = persona natural, 2 = persona jurídica
    ruc: string;
    digitoVerificador: string;
    razonSocial: string;
    email: string;
    direccion: string;
    telefono?: string;
}

export interface EFacturaRequest {
    tipoDocumento: string;   // 'FE' = Factura Electrónica
    numeroDocumento?: number;   // Auto-asignado por eFactura si no se envía
    fechaEmision: string;   // ISO 8601
    receptor: EFacturaReceptor;
    items: EFacturaItem[];
    subtotal: number;
    totalITBMS: number;
    total: number;
    moneda: string;   // 'USD'
    ordenCompra?: string;
    observaciones?: string;
}

export interface EFacturaResponse {
    success: boolean;
    cufe: string;   // Código Único de Factura Electrónica
    numeroControl: string;   // Número de control DGI
    numeroDocumento: string;   // Número de factura asignado
    fechaAutorizacion: string;
    xmlUrl?: string;   // URL del XML firmado
    pdfUrl?: string;   // URL del PDF generado por eFactura
    qrCode?: string;   // QR de verificación DGI
    estadoDgi: string;   // 'AUTORIZADA', 'RECHAZADA', etc.
    mensajeDgi?: string;
}

export interface EFacturaAnulacionResponse {
    success: boolean;
    cufe: string;
    estadoDgi: string;
    mensaje: string;
}

// ---------------------------------------------------------------------------
// Mocks — respuestas simuladas para desarrollo sin credenciales
// Reflejan exactamente la estructura que devolvería eFactura PTY en producción
// ---------------------------------------------------------------------------

const MOCK_EMITIR: EFacturaResponse = {
    success: true,
    cufe: 'MOCK-CUFE-' + Date.now() + '-DGI-PA',
    numeroControl: 'NC-2026-001234',
    numeroDocumento: 'FE-001-' + String(Math.floor(Math.random() * 9000) + 1000),
    fechaAutorizacion: new Date().toISOString(),
    xmlUrl: 'https://api.efacturapty.com/facturas/mock/xml',
    pdfUrl: 'https://api.efacturapty.com/facturas/mock/pdf',
    qrCode: 'https://efacturapty.com/verificar/MOCK-CUFE',
    estadoDgi: 'AUTORIZADA',
    mensajeDgi: '[SANDBOX] Factura autorizada correctamente por la DGI',
};

const MOCK_ANULAR = (cufe: string): EFacturaAnulacionResponse => ({
    success: true,
    cufe,
    estadoDgi: 'ANULADA',
    mensaje: '[SANDBOX] Factura anulada correctamente ante la DGI',
});

const MOCK_CONSULTAR = (cufe: string): EFacturaResponse => ({
    ...MOCK_EMITIR,
    cufe,
    mensajeDgi: '[SANDBOX] Consulta exitosa',
});

// ---------------------------------------------------------------------------
// Servicio principal
// ---------------------------------------------------------------------------

@Injectable()
export class EFacturaService {
    private readonly logger = new Logger(EFacturaService.name);
    private readonly sandbox: boolean;
    private readonly apiKey: string;
    private readonly baseUrl: string;
    private readonly emisorRuc: string;
    private readonly emisorDv: string;
    private readonly punto: string;

    constructor(private readonly config: ConfigService) {
        this.sandbox = config.get('EFACTURA_SANDBOX', 'true') === 'true';
        this.apiKey = config.get('EFACTURA_API_KEY', 'sandbox-key');
        this.baseUrl = this.sandbox
            ? 'https://api-staging.efacturapty.com'   // Staging — confirmar URL con eFactura PTY
            : 'https://api.efacturapty.com';           // Producción oficial
        this.emisorRuc = config.get('EFACTURA_EMISOR_RUC', '');
        this.emisorDv = config.get('EFACTURA_EMISOR_DV', '');
        this.punto = config.get('EFACTURA_PUNTO_FACTURACION', '001');

        this.logger.log(
            this.sandbox
                ? '[SANDBOX] eFactura PTY en modo mock — sin llamadas reales a DGI'
                : `[PRODUCCIÓN] eFactura PTY → ${this.baseUrl}`
        );
    }

    // ── Emitir factura electrónica ─────────────────────────────────────────────
    // POST https://api.efacturapty.com/v1/facturas/emitir
    // Ref: https://efacturapty.stoplight.io/docs/efactura-api/emitir
    async emitirFactura(req: EFacturaRequest): Promise<EFacturaResponse> {
        if (this.sandbox) {
            this.logger.log(`[MOCK] Emitiendo factura para ${req.receptor.razonSocial} — $${req.total}`);
            // Simular latencia de red
            await new Promise(r => setTimeout(r, 300));
            return { ...MOCK_EMITIR, numeroDocumento: 'FE-001-' + String(Math.floor(Math.random() * 9000) + 1000), cufe: 'MOCK-CUFE-' + Date.now() };
        }

        // Construir payload según especificación DGI Panamá
        // Ref estructura: https://www.efacturapty.com/docs
        const payload = {
            datosGenerales: {
                tipoEmision: '01',           // 01 = Normal
                tipoDocumento: req.tipoDocumento,
                puntoFacturacion: parseInt(this.punto),
                fechaEmision: req.fechaEmision,
                naturalezaOperacion: '01',           // 01 = Venta
                tipoOperacion: 1,              // 1 = Contado/Crédito
                destinoOperacion: 1,              // 1 = Nacional
                formatoGeneracionCafe: 2,             // 2 = API
                manejaEntregaCafe: 2,              // 2 = Email
                procesoGeneracionFe: 1,
                tipoTransaccionVenta: 1,
                tipoSucursal: 1,
                informacionEmisor: {
                    datosRucEmisor: {
                        tipoContribuyente: 2,             // 2 = Persona jurídica
                        ruc: this.emisorRuc,
                        digitoVerificador: this.emisorDv,
                    },
                    nombreORazonSocial: 'poolsar S.A.',
                    codigoSucursal: this.punto,
                },
                informacionOrdenDeCompra: req.ordenCompra ?? '',
            },
            receptor: {
                datosRucReceptor: {
                    tipoContribuyente: req.receptor.tipoContribuyente,
                    ruc: req.receptor.ruc,
                    digitoVerificador: req.receptor.digitoVerificador,
                },
                nombreRazonSocialReceptor: req.receptor.razonSocial,
                correoElectronico: req.receptor.email,
                direccionReceptor: req.receptor.direccion,
                telefono: req.receptor.telefono ?? '',
            },
            listaItems: req.items.map((item, idx) => ({
                descripcion: item.descripcion,
                cantidad: item.cantidad,
                precioUnitario: item.precioUnitario,
                precioTotal: item.precioTotal,
                tasaITBMS: item.tasaITBMS,
                montoITBMS: item.montoITBMS,
                unidadMedida: item.unidadMedida ?? 'und',
                secuenciaItem: idx + 1,
            })),
            totalesSubTotales: {
                totalPrecioNeto: req.subtotal,
                totalITBMS: req.totalITBMS,
                totalMontoGravado: req.subtotal,
                totalFactura: req.total,
                moneda: req.moneda,
            },
        };

        try {
            const res = await fetch(`${this.baseUrl}/v1/facturas/emitir`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`,
                    'apikey': this.apiKey,
                },
                body: JSON.stringify(payload),
            });

            const data = await res.json() as any;

            if (!res.ok || !data.cufe) {
                this.logger.error(`eFactura PTY error: ${JSON.stringify(data)}`);
                throw new BadRequestException(
                    data.mensaje ?? 'Error al emitir factura electrónica ante la DGI.'
                );
            }

            return {
                success: true,
                cufe: data.cufe,
                numeroControl: data.numeroControl,
                numeroDocumento: data.numeroDocumento,
                fechaAutorizacion: data.fechaAutorizacion,
                xmlUrl: data.xmlUrl,
                pdfUrl: data.pdfUrl,
                qrCode: data.qrCode,
                estadoDgi: data.estadoDgi,
                mensajeDgi: data.mensajeDgi,
            };
        } catch (err: any) {
            if (err instanceof BadRequestException) throw err;
            this.logger.error(`Error de red con eFactura PTY: ${err.message}`);
            throw new BadRequestException('No se pudo conectar con el servicio de facturación electrónica.');
        }
    }

    // ── Anular factura electrónica ─────────────────────────────────────────────
    // POST https://api.efacturapty.com/v1/facturas/anular
    // Ref: https://efacturapty.stoplight.io/docs/efactura-api/anular
    async anularFactura(cufe: string, motivo: string): Promise<EFacturaAnulacionResponse> {
        if (this.sandbox) {
            this.logger.log(`[MOCK] Anulando factura CUFE: ${cufe}`);
            await new Promise(r => setTimeout(r, 200));
            return MOCK_ANULAR(cufe);
        }

        try {
            const res = await fetch(`${this.baseUrl}/v1/facturas/anular`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`,
                    'apikey': this.apiKey,
                },
                body: JSON.stringify({ cufe, motivoAnulacion: motivo }),
            });

            const data = await res.json() as any;

            if (!res.ok) {
                throw new BadRequestException(data.mensaje ?? 'Error al anular factura ante la DGI.');
            }

            return {
                success: true,
                cufe: data.cufe,
                estadoDgi: data.estadoDgi,
                mensaje: data.mensaje,
            };
        } catch (err: any) {
            if (err instanceof BadRequestException) throw err;
            throw new BadRequestException('No se pudo conectar con el servicio de facturación electrónica.');
        }
    }

    // ── Consultar factura por CUFE ─────────────────────────────────────────────
    // GET https://api.efacturapty.com/v1/facturas/{cufe}
    // Ref: https://efacturapty.stoplight.io/docs/efactura-api/consultar
    async consultarFactura(cufe: string): Promise<EFacturaResponse> {
        if (this.sandbox) {
            this.logger.log(`[MOCK] Consultando factura CUFE: ${cufe}`);
            return MOCK_CONSULTAR(cufe);
        }

        try {
            const res = await fetch(`${this.baseUrl}/v1/facturas/${cufe}`, {
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'apikey': this.apiKey,
                },
            });

            const data = await res.json() as any;
            if (!res.ok) throw new BadRequestException(data.mensaje ?? 'Error consultando factura.');

            return {
                success: true,
                cufe: data.cufe,
                numeroControl: data.numeroControl,
                numeroDocumento: data.numeroDocumento,
                fechaAutorizacion: data.fechaAutorizacion,
                xmlUrl: data.xmlUrl,
                pdfUrl: data.pdfUrl,
                qrCode: data.qrCode,
                estadoDgi: data.estadoDgi,
                mensajeDgi: data.mensajeDgi,
            };
        } catch (err: any) {
            if (err instanceof BadRequestException) throw err;
            throw new BadRequestException('No se pudo consultar la factura en eFactura PTY.');
        }
    }

    // ── Helper: construir request desde factura de poolsar ────────────────────
    buildRequestFromFactura(factura: any): EFacturaRequest {
        return {
            tipoDocumento: 'FE',
            fechaEmision: factura.fecha_emision ?? new Date().toISOString(),
            ordenCompra: factura.numero_orden_compra,
            moneda: factura.moneda ?? 'USD',
            receptor: {
                tipoContribuyente: 2,  // Persona jurídica para empresas B2B
                ruc: factura.receptor_ruc,
                digitoVerificador: factura.receptor_dv,
                razonSocial: factura.receptor_razon_social,
                email: factura.receptor_email,
                direccion: factura.receptor_direccion,
            },
            items: (factura.items_factura ?? []).map((item: any) => ({
                descripcion: item.descripcion,
                cantidad: Number(item.cantidad),
                precioUnitario: Number(item.precio_unitario),
                precioTotal: Number(item.subtotal),
                tasaITBMS: 7,
                montoITBMS: Math.round(Number(item.subtotal) * 0.07 * 100) / 100,
                unidadMedida: item.unidad ?? 'und',
            })),
            subtotal: Number(factura.subtotal),
            totalITBMS: Number(factura.itbms),
            total: Number(factura.total),
            observaciones: factura.notas,
        };
    }

    get isSandbox(): boolean {
        return this.sandbox;
    }
}