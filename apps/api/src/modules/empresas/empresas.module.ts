import { SupabaseRestClient } from '../../common/supabase-rest.client';
import { EFacturaService } from '../facturacion/efactura.service';
// =============================================================================
// poolsar v0.3.0 — Módulo Empresas
// Gestión de clientes B2B: empresas, contratos, empleados, rutas y facturas.
// El diferenciador vs Uber for Business: facturación electrónica DGI con
// RUC/DV y pago por ACH/transferencia a 30 días.
// =============================================================================
import {
    Controller, Get, Post, Patch, Delete,
    Body, Param, Query, UseGuards, HttpCode, HttpStatus,
    NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
    IsString, IsOptional, IsBoolean, IsEmail, IsEnum,
    IsInt, IsUUID, IsDateString, IsNumber, Min, Max,
    MaxLength, MinLength, IsArray,
} from 'class-validator';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

// ---------------------------------------------------------------------------
// DTOs — Empresa
// ---------------------------------------------------------------------------
export class CreateEmpresaDto {
    @IsString() @MinLength(3) @MaxLength(200)
    razonSocial!: string;

    @IsOptional() @IsString() @MaxLength(200)
    nombreComercial?: string;

    @IsString() @MinLength(3) @MaxLength(30)
    ruc!: string;

    @IsString() @MaxLength(5)
    dv!: string;

    @IsOptional() @IsEnum(['natural', 'juridico'])
    tipoContribuyente?: string;

    @IsEmail()
    emailFacturacion!: string;

    @IsOptional() @IsEmail()
    emailOperaciones?: string;

    @IsOptional() @IsString()
    telefono?: string;

    @IsString() @MaxLength(300)
    direccionFiscal!: string;

    @IsOptional() @IsString()
    banco?: string;

    @IsOptional() @IsString()
    cuentaBancaria?: string;

    @IsOptional() @IsEnum(['corriente', 'ahorro'])
    tipoCuenta?: string;

    @IsOptional() @IsEnum(['ach', 'transferencia', 'cheque', 'tarjeta_credito'])
    metodoPago?: string;

    @IsOptional() @IsInt() @Min(1) @Max(90)
    diasCredito?: number;

    @IsOptional() @IsBoolean()
    requiereOrdenCompra?: boolean;
}

export class UpdateEmpresaDto {
    @IsOptional() @IsString() @MaxLength(200) nombreComercial?: string;
    @IsOptional() @IsEmail() emailFacturacion?: string;
    @IsOptional() @IsEmail() emailOperaciones?: string;
    @IsOptional() @IsString() telefono?: string;
    @IsOptional() @IsString() @MaxLength(300) direccionFiscal?: string;
    @IsOptional() @IsString() banco?: string;
    @IsOptional() @IsString() cuentaBancaria?: string;
    @IsOptional() @IsEnum(['corriente', 'ahorro']) tipoCuenta?: string;
    @IsOptional() @IsEnum(['ach', 'transferencia', 'cheque', 'tarjeta_credito']) metodoPago?: string;
    @IsOptional() @IsInt() @Min(1) @Max(90) diasCredito?: number;
    @IsOptional() @IsBoolean() requiereOrdenCompra?: boolean;
    @IsOptional() @IsString() logoUrl?: string;
    @IsOptional() @IsString() notasInternas?: string;
}

// ---------------------------------------------------------------------------
// DTOs — Contrato
// ---------------------------------------------------------------------------
export class CreateContratoDto {
    @IsEnum(['mensual', 'trimestral', 'anual', 'piloto'])
    tipo!: string;

    @IsDateString()
    fechaInicio!: string;

    @IsOptional() @IsDateString()
    fechaFin?: string;

    @IsOptional() @IsBoolean()
    renovacionAutomatica?: boolean;

    @IsNumber() @Min(0)
    precioMensual!: number;

    @IsOptional() @IsNumber() @Min(0) @Max(100)
    descuentoPct?: number;

    @IsOptional() @IsInt() @Min(1)
    maxEmpleados?: number;

    @IsOptional() @IsInt() @Min(1)
    maxRutas?: number;

    @IsOptional() @IsInt() @Min(1)
    ridesIncluidosMes?: number;

    @IsOptional() @IsString()
    numeroOrdenCompra?: string;
}

// ---------------------------------------------------------------------------
// DTOs — Empleado
// ---------------------------------------------------------------------------
export class AddEmpleadoDto {
    @IsUUID()
    userId!: string;

    @IsOptional() @IsString() @MaxLength(50)
    codigoEmpleado?: string;

    @IsOptional() @IsString() @MaxLength(100)
    departamento?: string;

    @IsOptional() @IsString() @MaxLength(100)
    cargo?: string;

    @IsOptional() @IsEnum(['diurno', 'nocturno', 'mixto', 'rotativo'])
    turno?: string;

    @IsOptional() @IsBoolean()
    puedeReservar?: boolean;

    @IsOptional() @IsInt() @Min(1)
    limiteRidesMes?: number;
}

// ---------------------------------------------------------------------------
// DTOs — Ruta Fija
// ---------------------------------------------------------------------------
export class CreateRutaFijaDto {
    @IsString() @MinLength(3) @MaxLength(200)
    nombre!: string;

    @IsOptional() @IsString()
    descripcion?: string;

    @IsOptional() @IsString() @MaxLength(50)
    codigo?: string;

    @IsString()
    horaSalida!: string; // formato HH:MM

    @IsArray() @IsInt({ each: true })
    diasSemana!: number[]; // 0=Dom ... 6=Sáb

    @IsOptional() @IsInt() @Min(1)
    duracionEstimadaMin?: number;

    @IsOptional() @IsInt() @Min(1) @Max(50)
    capacidadMaxima?: number;

    @IsOptional() @IsDateString()
    fechaInicio?: string;

    @IsOptional() @IsDateString()
    fechaFin?: string;

    @IsOptional() @IsUUID()
    conductorId?: string;

    @IsOptional() @IsUUID()
    vehiculoId?: string;
}

export class CreateParadaDto {
    @IsInt() @Min(1)
    orden!: number;

    @IsString() @MaxLength(200)
    nombre!: string;

    @IsString() @MaxLength(300)
    direccion!: string;

    @IsNumber()
    lat!: number;

    @IsNumber()
    lng!: number;

    @IsOptional() @IsString()
    referencia?: string;

    @IsOptional() @IsBoolean()
    esOrigen?: boolean;

    @IsOptional() @IsBoolean()
    esDestino?: boolean;

    @IsOptional() @IsInt() @Min(0)
    tiempoDesdeAnteriorMin?: number;
}

// ---------------------------------------------------------------------------
// DTOs — Factura
// ---------------------------------------------------------------------------
export class CreateFacturaDto {
    @IsUUID()
    empresaId!: string;

    @IsOptional() @IsUUID()
    contratoId?: string;

    @IsDateString()
    periodoInicio!: string;

    @IsDateString()
    periodoFin!: string;

    @IsOptional() @IsString()
    numeroOrdenCompra?: string;

    @IsOptional() @IsString()
    notas?: string;

    items!: CreateItemFacturaDto[];
}

export class CreateItemFacturaDto {
    @IsString() @MaxLength(300)
    descripcion!: string;

    @IsNumber() @Min(0)
    cantidad!: number;

    @IsOptional() @IsString()
    unidad?: string;

    @IsNumber() @Min(0)
    precioUnitario!: number;

    @IsOptional() @IsNumber() @Min(0) @Max(100)
    descuentoPct?: number;

    @IsOptional() @IsUUID()
    rutaId?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class EmpresasService {
    private readonly logger = new Logger(EmpresasService.name);
    private readonly supabase: SupabaseRestClient;

    constructor(private readonly config: ConfigService) {
        this.supabase = new SupabaseRestClient(this.config);
    }

    // ── Empresas ──────────────────────────────────────────────────────────────

    async crearEmpresa(dto: CreateEmpresaDto) {
        const { data, error } = await this.supabase
            .from('empresas')
            .insert({
                razon_social: dto.razonSocial,
                nombre_comercial: dto.nombreComercial,
                ruc: dto.ruc,
                dv: dto.dv,
                tipo_contribuyente: dto.tipoContribuyente ?? 'juridico',
                email_facturacion: dto.emailFacturacion,
                email_operaciones: dto.emailOperaciones,
                telefono: dto.telefono,
                direccion_fiscal: dto.direccionFiscal,
                banco: dto.banco,
                cuenta_bancaria: dto.cuentaBancaria,
                tipo_cuenta: dto.tipoCuenta,
                metodo_pago: dto.metodoPago ?? 'ach',
                dias_credito: dto.diasCredito ?? 30,
                requiere_orden_compra: dto.requiereOrdenCompra ?? true,
            })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') throw new BadRequestException('Ya existe una empresa con ese RUC.');
            throw new BadRequestException(error.message || 'Error creando empresa.');
        }
        this.logger.log(`Nueva empresa registrada: ${dto.razonSocial} (RUC: ${dto.ruc})`);
        return data;
    }

    async getEmpresas(soloActivas = true) {
        let q = this.supabase.from('empresas').select('*');
        if (soloActivas) q = q.eq('activa', true);
        const { data, error } = await q.order('razon_social', { ascending: true });
        if (error) throw new BadRequestException('Error obteniendo empresas.');
        return data ?? [];
    }

    async getEmpresa(id: string) {
        const { data, error } = await this.supabase
            .from('empresas')
            .select('*, contratos_empresa(*), empleados_empresa(*, users(id, full_name, email))')
            .eq('id', id)
            .single();
        if (error || !data) throw new NotFoundException('Empresa no encontrada.');
        return data;
    }

    async getEmpresaPorAuthId(authId: string) {
        const { data: user, error: userErr } = await this.supabase
            .from('users')
            .select('id')
            .eq('auth_id', authId)
            .single();
        if (userErr || !user) throw new NotFoundException('Usuario no encontrado.');

        const { data: empleado, error: empErr } = await this.supabase
            .from('empleados_empresa')
            .select('empresa_id')
            .eq('user_id', (user as any).id)
            .eq('activo', true)
            .single();
        if (empErr || !empleado) throw new NotFoundException('No perteneces a ninguna empresa.');

        return this.getEmpresa((empleado as any).empresa_id);
    }

    async actualizarEmpresa(id: string, dto: UpdateEmpresaDto) {
        const updates: Record<string, unknown> = {};
        if (dto.nombreComercial !== undefined) updates.nombre_comercial = dto.nombreComercial;
        if (dto.emailFacturacion !== undefined) updates.email_facturacion = dto.emailFacturacion;
        if (dto.emailOperaciones !== undefined) updates.email_operaciones = dto.emailOperaciones;
        if (dto.telefono !== undefined) updates.telefono = dto.telefono;
        if (dto.direccionFiscal !== undefined) updates.direccion_fiscal = dto.direccionFiscal;
        if (dto.banco !== undefined) updates.banco = dto.banco;
        if (dto.cuentaBancaria !== undefined) updates.cuenta_bancaria = dto.cuentaBancaria;
        if (dto.tipoCuenta !== undefined) updates.tipo_cuenta = dto.tipoCuenta;
        if (dto.metodoPago !== undefined) updates.metodo_pago = dto.metodoPago;
        if (dto.diasCredito !== undefined) updates.dias_credito = dto.diasCredito;
        if (dto.requiereOrdenCompra !== undefined) updates.requiere_orden_compra = dto.requiereOrdenCompra;
        if (dto.logoUrl !== undefined) updates.logo_url = dto.logoUrl;
        if (dto.notasInternas !== undefined) updates.notas_internas = dto.notasInternas;

        const { data, error } = await this.supabase
            .from('empresas').update(updates).eq('id', id).select().single();
        if (error || !data) throw new BadRequestException('Error actualizando empresa.');
        return data;
    }

    // ── Contratos ─────────────────────────────────────────────────────────────

    async crearContrato(empresaId: string, dto: CreateContratoDto) {
        // Desactivar contrato anterior si existe
        await this.supabase
            .from('contratos_empresa')
            .update({ activo: false })
            .eq('empresa_id', empresaId)
            .eq('activo', true);

        const { data, error } = await this.supabase
            .from('contratos_empresa')
            .insert({
                empresa_id: empresaId,
                tipo: dto.tipo,
                fecha_inicio: dto.fechaInicio,
                fecha_fin: dto.fechaFin,
                renovacion_automatica: dto.renovacionAutomatica ?? true,
                precio_mensual: dto.precioMensual,
                descuento_pct: dto.descuentoPct ?? 0,
                max_empleados: dto.maxEmpleados,
                max_rutas: dto.maxRutas,
                rides_incluidos_mes: dto.ridesIncluidosMes,
                numero_orden_compra: dto.numeroOrdenCompra,
            })
            .select()
            .single();

        if (error) throw new BadRequestException('Error creando contrato.');
        return data;
    }

    async getContratos(empresaId: string) {
        const { data, error } = await this.supabase
            .from('contratos_empresa')
            .select('*')
            .eq('empresa_id', empresaId)
            .order('created_at', { ascending: false });
        if (error) throw new BadRequestException('Error obteniendo contratos.');
        return data ?? [];
    }

    // ── Empleados ─────────────────────────────────────────────────────────────

    async addEmpleado(empresaId: string, dto: AddEmpleadoDto) {
        const { data, error } = await this.supabase
            .from('empleados_empresa')
            .insert({
                empresa_id: empresaId,
                user_id: dto.userId,
                codigo_empleado: dto.codigoEmpleado,
                departamento: dto.departamento,
                cargo: dto.cargo,
                turno: dto.turno,
                puede_reservar: dto.puedeReservar ?? true,
                limite_rides_mes: dto.limiteRidesMes,
            })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') throw new BadRequestException('El usuario ya es empleado de esta empresa.');
            throw new BadRequestException(error.message || 'Error agregando empleado.');
        }
        return data;
    }

    async getEmpleados(empresaId: string, soloActivos = true) {
        let q = this.supabase
            .from('empleados_empresa')
            .select('*, users(id, full_name, email, phone, avatar_url, account_status)')
            .eq('empresa_id', empresaId);
        if (soloActivos) q = q.eq('activo', true);
        const { data, error } = await q.order('created_at', { ascending: false });
        if (error) throw new BadRequestException('Error obteniendo empleados.');
        return data ?? [];
    }

    async removeEmpleado(empresaId: string, empleadoId: string) {
        const { error } = await this.supabase
            .from('empleados_empresa')
            .update({ activo: false, fecha_salida: new Date().toISOString().split('T')[0] })
            .eq('id', empleadoId)
            .eq('empresa_id', empresaId);
        if (error) throw new BadRequestException('Error removiendo empleado.');
        return { message: 'Empleado removido correctamente.' };
    }

    // ── Rutas Fijas ───────────────────────────────────────────────────────────

    async getConductoresDisponibles() {
    const { data, error } = await this.supabase
      .from('conductores')
      .select('id, users(id, full_name, phone, avatar_url), vehiculos(id, marca, modelo, placa, activo)')
      .eq('licencia_verificada', 'aprobado')
      .eq('antecedentes_verificados', true);
    if (error) throw new BadRequestException('Error obteniendo conductores.');
    return (data ?? []).filter((c: any) =>
      c.vehiculos?.some((v: any) => v.activo)
    );
  }

  async crearRuta(empresaId: string, dto: CreateRutaFijaDto) {
        const { data, error } = await this.supabase
            .from('rutas_fijas')
            .insert({
                empresa_id: empresaId,
                conductor_id: dto.conductorId,
                vehiculo_id: dto.vehiculoId,
                nombre: dto.nombre,
                descripcion: dto.descripcion,
                codigo: dto.codigo,
                hora_salida: dto.horaSalida,
                dias_semana: dto.diasSemana,
                duracion_estimada_min: dto.duracionEstimadaMin,
                capacidad_maxima: dto.capacidadMaxima ?? 8,
                fecha_inicio: dto.fechaInicio ?? new Date().toISOString().split('T')[0],
                fecha_fin: dto.fechaFin,
            })
            .select()
            .single();

        if (error) throw new BadRequestException('Error creando ruta.');
        return data;
    }

    async getRutas(empresaId: string, soloActivas = true) {
        let q = this.supabase
            .from('rutas_fijas')
            .select('*, paradas_ruta(*), conductores(id, users(full_name)), vehiculos(marca, modelo, placa)')
            .eq('empresa_id', empresaId);
        if (soloActivas) q = q.eq('estado', 'activa');
        const { data, error } = await q.order('nombre', { ascending: true });
        if (error) throw new BadRequestException('Error obteniendo rutas.');
        return data ?? [];
    }

    async getRuta(rutaId: string) {
        const { data, error } = await this.supabase
            .from('rutas_fijas')
            .select('*, paradas_ruta(*), conductores(id, users(full_name, phone)), vehiculos(*)')
            .eq('id', rutaId)
            .single();
        if (error || !data) throw new NotFoundException('Ruta no encontrada.');
        return data;
    }

    async addParada(rutaId: string, dto: CreateParadaDto) {
        const { data, error } = await this.supabase
            .from('paradas_ruta')
            .insert({
                ruta_id: rutaId,
                orden: dto.orden,
                nombre: dto.nombre,
                direccion: dto.direccion,
                lat: dto.lat,
                lng: dto.lng,
                referencia: dto.referencia,
                es_origen: dto.esOrigen ?? false,
                es_destino: dto.esDestino ?? false,
                tiempo_desde_anterior_min: dto.tiempoDesdeAnteriorMin ?? 0,
            })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') throw new BadRequestException(`Ya existe una parada con orden ${dto.orden} en esta ruta.`);
            throw new BadRequestException('Error creando parada.');
        }
        return data;
    }

    async actualizarRuta(rutaId: string, dto: Partial<CreateRutaFijaDto>) {
    const updates: Record<string, unknown> = {};
    if (dto.nombre             !== undefined) updates.nombre               = dto.nombre;
    if (dto.descripcion        !== undefined) updates.descripcion          = dto.descripcion;
    if (dto.codigo             !== undefined) updates.codigo               = dto.codigo;
    if (dto.horaSalida         !== undefined) updates.hora_salida          = dto.horaSalida;
    if (dto.diasSemana         !== undefined) updates.dias_semana          = dto.diasSemana;
    if (dto.capacidadMaxima    !== undefined) updates.capacidad_maxima     = dto.capacidadMaxima;
    if (dto.duracionEstimadaMin !== undefined) updates.duracion_estimada_min = dto.duracionEstimadaMin;

    const { data, error } = await this.supabase
      .from('rutas_fijas').update(updates).eq('id', rutaId).select().single();
    if (error || !data) throw new BadRequestException('Error actualizando ruta.');
    return data;
  }

  async cambiarEstadoRuta(rutaId: string, estado: string) {
    const { data, error } = await this.supabase
      .from('rutas_fijas').update({ estado }).eq('id', rutaId).select().single();
    if (error || !data) throw new BadRequestException('Error actualizando estado de ruta.');
    return data;
  }

  async eliminarParada(paradaId: string) {
    const { error } = await this.supabase
      .from('paradas_ruta').delete().eq('id', paradaId);
    if (error) throw new BadRequestException('Error eliminando parada.');
    return { message: 'Parada eliminada.' };
  }

  async asignarConductor(rutaId: string, conductorId: string, vehiculoId?: string) {
        const updates: Record<string, unknown> = { conductor_id: conductorId };
        if (vehiculoId) updates.vehiculo_id = vehiculoId;

        const { data, error } = await this.supabase
            .from('rutas_fijas').update(updates).eq('id', rutaId).select().single();
        if (error || !data) throw new BadRequestException('Error asignando conductor.');
        return data;
    }

    // ── Facturas ──────────────────────────────────────────────────────────────

    async crearFactura(dto: CreateFacturaDto) {
        // Obtener datos de la empresa para snapshot del receptor
        const empresa = await this.getEmpresa(dto.empresaId);

        // Calcular totales
        const items = dto.items.map(item => {
            const subtotal = item.cantidad * item.precioUnitario * (1 - (item.descuentoPct ?? 0) / 100);
            return { ...item, subtotal: Math.round(subtotal * 100) / 100 };
        });
        const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
        const itbms = Math.round(subtotal * 0.07 * 100) / 100; // ITBMS 7% Panamá
        const total = Math.round((subtotal + itbms) * 100) / 100;

        // Calcular fecha de vencimiento
        const diasCredito = (empresa as any).dias_credito ?? 30;
        const fechaVencimiento = new Date(dto.periodoFin);
        fechaVencimiento.setDate(fechaVencimiento.getDate() + diasCredito);

        const { data: factura, error } = await this.supabase
            .from('facturas')
            .insert({
                empresa_id: dto.empresaId,
                contrato_id: dto.contratoId,
                periodo_inicio: dto.periodoInicio,
                periodo_fin: dto.periodoFin,
                subtotal,
                itbms,
                total,
                fecha_vencimiento: fechaVencimiento.toISOString().split('T')[0],
                numero_orden_compra: dto.numeroOrdenCompra,
                receptor_razon_social: (empresa as any).razon_social,
                receptor_ruc: (empresa as any).ruc,
                receptor_dv: (empresa as any).dv,
                receptor_email: (empresa as any).email_facturacion,
                receptor_direccion: (empresa as any).direccion_fiscal,
                notas: dto.notas,
            })
            .select()
            .single();

        if (error) throw new BadRequestException('Error creando factura.');

        // Insertar ítems
        for (const item of items) {
            await this.supabase.from('items_factura').insert({
                factura_id: (factura as any).id,
                descripcion: item.descripcion,
                cantidad: item.cantidad,
                unidad: item.unidad ?? 'servicio',
                precio_unitario: item.precioUnitario,
                descuento_pct: item.descuentoPct ?? 0,
                subtotal: item.subtotal,
                ruta_id: item.rutaId,
            });
        }

        this.logger.log(`Factura creada para empresa ${dto.empresaId}: $${total}`);
        return { ...factura, items };
    }

    async getFacturas(empresaId: string) {
        const { data, error } = await this.supabase
            .from('facturas')
            .select('*, items_factura(*)')
            .eq('empresa_id', empresaId)
            .order('created_at', { ascending: false });
        if (error) throw new BadRequestException('Error obteniendo facturas.');
        return data ?? [];
    }

    async marcarFacturaPagada(facturaId: string, referenciaPago: string, bancoOrigen?: string) {
        const { data, error } = await this.supabase
            .from('facturas')
            .update({
                estado: 'pagada',
                fecha_pago: new Date().toISOString(),
                referencia_pago: referenciaPago,
                banco_origen: bancoOrigen,
            })
            .eq('id', facturaId)
            .select()
            .single();
        if (error || !data) throw new BadRequestException('Error marcando factura como pagada.');
        return data;
    }

    async emitirFacturaDGI(facturaId: string) {
    // Obtener factura con items
    const { data: factura, error } = await this.supabase
      .from('facturas')
      .select('*, items_factura(*)')
      .eq('id', facturaId)
      .single();

    if (error || !factura) throw new NotFoundException('Factura no encontrada.');
    if ((factura as any).estado !== 'borrador')
      throw new BadRequestException('Solo se pueden emitir facturas en estado borrador.');

    const efactura = new EFacturaService(this.config);
    const request  = efactura.buildRequestFromFactura(factura);
    const response = await efactura.emitirFactura(request);

    // Actualizar factura con datos de DGI
    const { data: updated } = await this.supabase
      .from('facturas')
      .update({
        estado:            'emitida',
        numero_control_dgi: response.numeroControl,
        cufe:              response.cufe,
        numero_factura:    response.numeroDocumento,
        fecha_emision:     response.fechaAutorizacion,
        pdf_url:           response.pdfUrl,
      })
      .eq('id', facturaId)
      .select()
      .single();

    this.logger.log(
      `Factura ${response.numeroDocumento} emitida — CUFE: ${response.cufe} — DGI: ${response.estadoDgi}`
    );

    return { ...updated, efactura: response };
  }

  async anularFacturaDGI(facturaId: string, motivo: string) {
    const { data: factura, error } = await this.supabase
      .from('facturas').select('cufe, estado').eq('id', facturaId).single();

    if (error || !factura) throw new NotFoundException('Factura no encontrada.');
    if ((factura as any).estado !== 'emitida')
      throw new BadRequestException('Solo se pueden anular facturas emitidas.');
    if (!(factura as any).cufe)
      throw new BadRequestException('La factura no tiene CUFE — no fue emitida ante la DGI.');

    const efactura = new EFacturaService(this.config);
    const response = await efactura.anularFactura((factura as any).cufe, motivo);

    await this.supabase.from('facturas').update({ estado: 'anulada' }).eq('id', facturaId);

    return response;
  }

  async getResumenUso(empresaId: string, periodoInicio: string, periodoFin: string) {
        const { data, error } = await this.supabase.rpc('fn_resumen_uso_empresa', {
            p_empresa_id: empresaId,
            p_periodo_inicio: periodoInicio,
            p_periodo_fin: periodoFin,
        });
        if (error) throw new BadRequestException('Error obteniendo resumen de uso.');
        return data;
    }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('empresas')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('empresas')
export class EmpresasController {
    constructor(private readonly empresasService: EmpresasService) { }

    // ── Empresas ──────────────────────────────────────────────────────────────

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @RequireRoles('administrador')
    @ApiOperation({ summary: 'Registrar nueva empresa cliente B2B (admin)' })
    crear(@Body() dto: CreateEmpresaDto) {
        return this.empresasService.crearEmpresa(dto);
    }

    @Get()
    @RequireRoles('administrador', 'moderador')
    @ApiOperation({ summary: 'Listar todas las empresas (admin)' })
    listar(@Query('soloActivas') soloActivas?: string) {
        return this.empresasService.getEmpresas(soloActivas !== 'false');
    }

    @Get('mi-empresa')
    @RequireRoles('empresa')
    @ApiOperation({ summary: 'Ver datos de mi empresa (admin RRHH)' })
    getMiEmpresa(@CurrentUser() user: JwtPayload) {
        return this.empresasService.getEmpresaPorAuthId(user.sub);
    }

    @Get('conductores-disponibles')
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Listar conductores verificados disponibles para asignar a rutas' })
    getConductoresDisponibles() {
        return this.empresasService.getConductoresDisponibles();
    }

    @Get(':id')
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Ver detalle de una empresa' })
    ver(@Param('id') id: string) {
        return this.empresasService.getEmpresa(id);
    }

    @Patch(':id')
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Actualizar datos de empresa' })
    actualizar(@Param('id') id: string, @Body() dto: UpdateEmpresaDto) {
        return this.empresasService.actualizarEmpresa(id, dto);
    }

    // ── Contratos ─────────────────────────────────────────────────────────────

    @Post(':id/contratos')
    @HttpCode(HttpStatus.CREATED)
    @RequireRoles('administrador')
    @ApiOperation({ summary: 'Crear contrato para empresa (admin)' })
    crearContrato(@Param('id') id: string, @Body() dto: CreateContratoDto) {
        return this.empresasService.crearContrato(id, dto);
    }

    @Get(':id/contratos')
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Ver contratos de la empresa' })
    getContratos(@Param('id') id: string) {
        return this.empresasService.getContratos(id);
    }

    // ── Empleados ─────────────────────────────────────────────────────────────

    @Post(':id/empleados')
    @HttpCode(HttpStatus.CREATED)
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Agregar empleado a empresa' })
    addEmpleado(@Param('id') id: string, @Body() dto: AddEmpleadoDto) {
        return this.empresasService.addEmpleado(id, dto);
    }

    @Get(':id/empleados')
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Listar empleados de la empresa' })
    getEmpleados(@Param('id') id: string, @Query('soloActivos') soloActivos?: string) {
        return this.empresasService.getEmpleados(id, soloActivos !== 'false');
    }

    @Delete(':id/empleados/:empleadoId')
    @HttpCode(HttpStatus.OK)
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Remover empleado de empresa' })
    removeEmpleado(@Param('id') id: string, @Param('empleadoId') empleadoId: string) {
        return this.empresasService.removeEmpleado(id, empleadoId);
    }

    // ── Rutas Fijas ───────────────────────────────────────────────────────────

    @Post(':id/rutas')
    @HttpCode(HttpStatus.CREATED)
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Crear ruta fija para empresa' })
    crearRuta(@Param('id') id: string, @Body() dto: CreateRutaFijaDto) {
        return this.empresasService.crearRuta(id, dto);
    }

    @Get(':id/rutas')
    @RequireRoles('administrador', 'empresa', 'conductor')
    @ApiOperation({ summary: 'Listar rutas de la empresa' })
    getRutas(@Param('id') id: string, @Query('soloActivas') soloActivas?: string) {
        return this.empresasService.getRutas(id, soloActivas !== 'false');
    }

    @Get(':id/rutas/:rutaId')
    @RequireRoles('administrador', 'empresa', 'conductor')
    @ApiOperation({ summary: 'Ver detalle de una ruta con paradas' })
    getRuta(@Param('rutaId') rutaId: string) {
        return this.empresasService.getRuta(rutaId);
    }

    @Post(':id/rutas/:rutaId/paradas')
    @HttpCode(HttpStatus.CREATED)
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Agregar parada a una ruta' })
    addParada(@Param('rutaId') rutaId: string, @Body() dto: CreateParadaDto) {
        return this.empresasService.addParada(rutaId, dto);
    }

    @Patch(':id/rutas/:rutaId')
  @RequireRoles('administrador', 'empresa')
  @ApiOperation({ summary: 'Actualizar datos de una ruta' })
  actualizarRuta(@Param('rutaId') rutaId: string, @Body() dto: Partial<CreateRutaFijaDto>) {
    return this.empresasService.actualizarRuta(rutaId, dto);
  }

  @Patch(':id/rutas/:rutaId/estado')
  @RequireRoles('administrador', 'empresa')
  @ApiOperation({ summary: 'Cambiar estado de una ruta (activa/pausada/finalizada)' })
  cambiarEstado(@Param('rutaId') rutaId: string, @Body() body: { estado: string }) {
    return this.empresasService.cambiarEstadoRuta(rutaId, body.estado);
  }

  @Delete(':id/rutas/:rutaId/paradas/:paradaId')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('administrador', 'empresa')
  @ApiOperation({ summary: 'Eliminar una parada de una ruta' })
  eliminarParada(@Param('paradaId') paradaId: string) {
    return this.empresasService.eliminarParada(paradaId);
  }

  @Patch(':id/rutas/:rutaId/conductor')
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Asignar conductor y vehículo a una ruta' })
    asignarConductor(
        @Param('rutaId') rutaId: string,
        @Body() body: { conductorId: string; vehiculoId?: string },
    ) {
        return this.empresasService.asignarConductor(rutaId, body.conductorId, body.vehiculoId);
    }

    // ── Facturas ──────────────────────────────────────────────────────────────

    @Post('facturas')
    @HttpCode(HttpStatus.CREATED)
    @RequireRoles('administrador')
    @ApiOperation({ summary: 'Generar factura mensual para empresa (admin)' })
    crearFactura(@Body() dto: CreateFacturaDto) {
        return this.empresasService.crearFactura(dto);
    }

    @Get(':id/facturas')
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Ver facturas de la empresa' })
    getFacturas(@Param('id') id: string) {
        return this.empresasService.getFacturas(id);
    }

    @Patch('facturas/:facturaId/pagar')
    @RequireRoles('administrador')
    @ApiOperation({ summary: 'Marcar factura como pagada (registrar ACH recibido)' })
    marcarPagada(
        @Param('facturaId') facturaId: string,
        @Body() body: { referenciaPago: string; bancoOrigen?: string },
    ) {
        return this.empresasService.marcarFacturaPagada(facturaId, body.referenciaPago, body.bancoOrigen);
    }

    // ── Reportes ──────────────────────────────────────────────────────────────

    @Post('facturas/:facturaId/emitir-dgi')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('administrador')
  @ApiOperation({ summary: 'Emitir factura ante la DGI via eFactura PTY' })
  emitirDGI(@Param('facturaId') facturaId: string) {
    return this.empresasService.emitirFacturaDGI(facturaId);
  }

  @Post('facturas/:facturaId/anular-dgi')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('administrador')
  @ApiOperation({ summary: 'Anular factura ante la DGI via eFactura PTY' })
  anularDGI(
    @Param('facturaId') facturaId: string,
    @Body() body: { motivo: string },
  ) {
    return this.empresasService.anularFacturaDGI(facturaId, body.motivo);
  }

  @Get(':id/resumen-uso')
    @RequireRoles('administrador', 'empresa')
    @ApiOperation({ summary: 'Resumen de uso mensual (métricas para RRHH y facturación)' })
    getResumenUso(
        @Param('id') id: string,
        @Query('inicio') inicio: string,
        @Query('fin') fin: string,
    ) {
        return this.empresasService.getResumenUso(id, inicio, fin);
    }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

@Module({
    imports: [
        JwtModule.registerAsync({
            inject: [ConfigService],
            useFactory: (c: ConfigService) => ({
                secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
            }),
        }),
    ],
    controllers: [EmpresasController],
    providers: [EmpresasService],
    exports: [EmpresasService],
})
export class EmpresasModule { }