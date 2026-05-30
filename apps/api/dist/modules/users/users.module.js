"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var UsersService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersModule = exports.UsersController = exports.UsersService = exports.VerificarDocumentoDto = exports.CreateDocumentoDto = exports.CreateContactoEmergenciaDto = exports.UpdateConductorProfileDto = exports.UpdateProfileDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0 — Módulo Users
// Perfiles de usuario, documentos KYC, contactos de emergencia.
// Compartido por todos los roles.
// =============================================================================
const common_1 = require("@nestjs/common");
const common_2 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const auth_guard_1 = require("../../common/guards/auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
class UpdateProfileDto {
}
exports.UpdateProfileDto = UpdateProfileDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "fullName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "dateOfBirth", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "avatarUrl", void 0);
class UpdateConductorProfileDto {
}
exports.UpdateConductorProfileDto = UpdateConductorProfileDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateConductorProfileDto.prototype, "preferenciaMusica", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateConductorProfileDto.prototype, "preferenciaAc", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateConductorProfileDto.prototype, "preferenciaSilencio", void 0);
class CreateContactoEmergenciaDto {
}
exports.CreateContactoEmergenciaDto = CreateContactoEmergenciaDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreateContactoEmergenciaDto.prototype, "nombre", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateContactoEmergenciaDto.prototype, "telefono", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], CreateContactoEmergenciaDto.prototype, "relacion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateContactoEmergenciaDto.prototype, "esPrincipal", void 0);
class CreateDocumentoDto {
}
exports.CreateDocumentoDto = CreateDocumentoDto;
__decorate([
    (0, class_validator_1.IsEnum)(['dui', 'pasaporte', 'licencia_conducir']),
    __metadata("design:type", String)
], CreateDocumentoDto.prototype, "tipo", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], CreateDocumentoDto.prototype, "numero", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateDocumentoDto.prototype, "fechaVencimiento", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateDocumentoDto.prototype, "urlFrente", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateDocumentoDto.prototype, "urlReverso", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateDocumentoDto.prototype, "urlSelfie", void 0);
class VerificarDocumentoDto {
}
exports.VerificarDocumentoDto = VerificarDocumentoDto;
__decorate([
    (0, class_validator_1.IsEnum)(['aprobado', 'rechazado']),
    __metadata("design:type", String)
], VerificarDocumentoDto.prototype, "estado", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], VerificarDocumentoDto.prototype, "notasRevision", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let UsersService = UsersService_1 = class UsersService {
    constructor(config) {
        this.config = config;
        this.logger = new common_2.Logger(UsersService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    // ---------------------------------------------------------------------------
    // Perfil propio
    // ---------------------------------------------------------------------------
    async getMiPerfil(authId) {
        const restUrl = this.config.getOrThrow('SUPABASE_REST_URL');
        const serviceKey = this.config.getOrThrow('SERVICE_ROLE_KEY');
        const headers = {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
        };
        // Query principal sin joins para evitar ambiguedad de FK
        const userRes = await fetch(`${restUrl}/users?auth_id=eq.${authId}&select=*`, { headers });
        if (!userRes.ok)
            throw new common_1.NotFoundException('Perfil no encontrado.');
        const users = await userRes.json();
        if (!users || !users[0])
            throw new common_1.NotFoundException('Perfil no encontrado.');
        const user = users[0];
        // Queries paralelas para relaciones
        const [conductorRes, pasajeroRes, docsRes, suscripcionesRes, contactosRes] = await Promise.all([
            fetch(`${restUrl}/conductores?user_id=eq.${user.id}&select=*`, { headers }),
            fetch(`${restUrl}/pasajeros?user_id=eq.${user.id}&select=*`, { headers }),
            fetch(`${restUrl}/documentos_identidad?user_id=eq.${user.id}&select=id,tipo,estado,created_at`, { headers }),
            fetch(`${restUrl}/suscripciones?user_id=eq.${user.id}&select=*&order=created_at.desc&limit=1`, { headers }),
            fetch(`${restUrl}/contactos_emergencia?user_id=eq.${user.id}&select=*`, { headers }),
        ]);
        const [conductores, pasajeros, documentos_identidad, suscripciones, contactos_emergencia] = await Promise.all([
            conductorRes.json(),
            pasajeroRes.json(),
            docsRes.json(),
            suscripcionesRes.json(),
            contactosRes.json(),
        ]);
        return {
            ...user,
            conductores: conductores ?? [],
            pasajeros: pasajeros ?? [],
            documentos_identidad: documentos_identidad ?? [],
            suscripciones: suscripciones ?? [],
            contactos_emergencia: contactos_emergencia ?? [],
        };
    }
    async actualizarPerfil(authId, dto) {
        const updates = {};
        if (dto.fullName)
            updates['full_name'] = dto.fullName;
        if (dto.phone)
            updates['phone'] = dto.phone;
        if (dto.dateOfBirth)
            updates['date_of_birth'] = dto.dateOfBirth;
        if (dto.avatarUrl)
            updates['avatar_url'] = dto.avatarUrl;
        const { data, error } = await this.supabase
            .from('users')
            .update(updates)
            .eq('auth_id', authId)
            .select()
            .single();
        if (error)
            throw new common_1.BadRequestException('Error actualizando perfil.');
        return data;
    }
    // ---------------------------------------------------------------------------
    // Contactos de emergencia
    // ---------------------------------------------------------------------------
    async getContactosEmergencia(authId) {
        const userId = await this.getUserId(authId);
        const { data } = await this.supabase
            .from('contactos_emergencia')
            .select('*')
            .eq('user_id', userId)
            .order('es_principal', { ascending: false });
        return data ?? [];
    }
    async crearContactoEmergencia(authId, dto) {
        const userId = await this.getUserId(authId);
        // Si es principal, desmarcar el anterior principal
        if (dto.esPrincipal) {
            await this.supabase
                .from('contactos_emergencia')
                .update({ es_principal: false })
                .eq('user_id', userId)
                .eq('es_principal', true);
        }
        const { data, error } = await this.supabase
            .from('contactos_emergencia')
            .insert({
            user_id: userId,
            nombre: dto.nombre,
            telefono: dto.telefono,
            relacion: dto.relacion,
            es_principal: dto.esPrincipal ?? false,
        })
            .select()
            .single();
        if (error)
            throw new common_1.BadRequestException('Error creando contacto de emergencia.');
        return data;
    }
    async eliminarContactoEmergencia(authId, contactoId) {
        const userId = await this.getUserId(authId);
        const { error } = await this.supabase
            .from('contactos_emergencia')
            .delete()
            .eq('id', contactoId)
            .eq('user_id', userId);
        if (error)
            throw new common_1.NotFoundException('Contacto no encontrado.');
        return { message: 'Contacto eliminado.' };
    }
    // ---------------------------------------------------------------------------
    // Documentos de identidad (KYC)
    // ---------------------------------------------------------------------------
    async getDocumentos(authId) {
        const userId = await this.getUserId(authId);
        const { data } = await this.supabase
            .from('documentos_identidad')
            .select('id, tipo, numero, estado, fecha_vencimiento, created_at')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });
        return data ?? [];
    }
    async subirDocumento(authId, dto) {
        const userId = await this.getUserId(authId);
        // Marcar documentos anteriores del mismo tipo como reemplazados
        await this.supabase
            .from('documentos_identidad')
            .update({ estado: 'vencido' })
            .eq('user_id', userId)
            .eq('tipo', dto.tipo)
            .eq('estado', 'pendiente');
        const { data, error } = await this.supabase
            .from('documentos_identidad')
            .insert({
            user_id: userId,
            tipo: dto.tipo,
            numero: dto.numero,
            fecha_vencimiento: dto.fechaVencimiento ?? null,
            url_frente: dto.urlFrente,
            url_reverso: dto.urlReverso ?? null,
            url_selfie: dto.urlSelfie ?? null,
            estado: 'pendiente',
        })
            .select()
            .single();
        if (error)
            throw new common_1.BadRequestException('Error subiendo documento.');
        return data;
    }
    // ---------------------------------------------------------------------------
    // Verificación de documentos (solo moderador/admin)
    // ---------------------------------------------------------------------------
    async verificarDocumento(moderadorAuthId, documentoId, dto) {
        const moderadorId = await this.getUserId(moderadorAuthId);
        const { data, error } = await this.supabase
            .from('documentos_identidad')
            .update({
            estado: dto.estado,
            revisado_por: moderadorId,
            notas_revision: dto.notasRevision ?? null,
        })
            .eq('id', documentoId)
            .select()
            .single();
        if (error)
            throw new common_1.NotFoundException('Documento no encontrado.');
        // Registrar en audit_log
        await this.supabase.from('audit_log').insert({
            usuario_id: moderadorId,
            accion: `documento_${dto.estado}`,
            tabla_afectada: 'documentos_identidad',
            registro_id: documentoId,
            datos_despues: { estado: dto.estado, notas: dto.notasRevision },
        });
        return data;
    }
    // ---------------------------------------------------------------------------
    // Gestión de cuentas (solo moderador/admin)
    // ---------------------------------------------------------------------------
    async suspenderCuenta(moderadorAuthId, userId, motivo, permanente = false) {
        const moderadorId = await this.getUserId(moderadorAuthId);
        const nuevoEstado = permanente ? 'suspendido_permanente' : 'suspendido_temporal';
        const { error } = await this.supabase
            .from('users')
            .update({ account_status: nuevoEstado })
            .eq('id', userId);
        if (error)
            throw new common_1.BadRequestException('Error suspendiendo cuenta.');
        await this.supabase.from('audit_log').insert({
            usuario_id: moderadorId,
            accion: 'suspension_cuenta',
            tabla_afectada: 'users',
            registro_id: userId,
            datos_despues: { account_status: nuevoEstado, motivo },
        });
        return { message: `Cuenta ${nuevoEstado}.` };
    }
    async reactivarCuenta(moderadorAuthId, userId) {
        const moderadorId = await this.getUserId(moderadorAuthId);
        await this.supabase
            .from('users')
            .update({ account_status: 'activo' })
            .eq('id', userId);
        await this.supabase.from('audit_log').insert({
            usuario_id: moderadorId,
            accion: 'reactivacion_cuenta',
            tabla_afectada: 'users',
            registro_id: userId,
            datos_despues: { account_status: 'activo' },
        });
        return { message: 'Cuenta reactivada.' };
    }
    // Buscar usuarios — solo moderador/admin
    /*async buscarUsuarios(query: string, role?: string) {
      let req = this.supabase
        .from('users')
        .select('id, full_name, email, phone, role, account_status, created_at')
      //.or(`full_name.ilike.%${query}%,email.ilike.%${query}%`)
        .or(`full_name.ilike.*${query}*,email.ilike.*${query}*`)
        .limit(20);
  
      if (role) req = req.eq('role', role);
      const { data } = await req;
      return data ?? [];
    }*/
    async buscarUsuarios(query, role) {
        console.log('Query:', query, 'Role:', role);
        let req = this.supabase
            .from('users')
            .select('id, full_name, email, phone, role, account_status, created_at')
            .or(`full_name.ilike.*${query}*,email.ilike.*${query}*`)
            .limit(20);
        if (role)
            req = req.eq('role', role);
        const { data, error } = await req;
        console.log('Data:', data, 'Error:', error);
        return data ?? [];
    }
    // Perfil público de un usuario (para pasajeros ver al conductor)
    async getPerfilPublico(userId) {
        const { data, error } = await this.supabase
            .from('users')
            .select(`
        id, full_name, avatar_url, role,
        conductores (
          driving_score, rating_promedio, rating_total_votos,
          rides_completados_total, antecedentes_verificados, licencia_verificada
        )
      `)
            .eq('id', userId)
            .single();
        if (error || !data)
            throw new common_1.NotFoundException('Perfil no encontrado.');
        // No exponer datos sensibles
        return {
            id: data.id,
            full_name: data.full_name,
            avatar_url: data.avatar_url,
            role: data.role,
            conductores: data.conductores,
        };
    }
    // Helper: obtener user_id desde auth_id
    async getUserId(authId) {
        const { data } = await this.supabase
            .from('users').select('id').eq('auth_id', authId).single();
        if (!data)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        return data.id;
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = UsersService_1 = __decorate([
    (0, common_2.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], UsersService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let UsersController = class UsersController {
    constructor(usersService) {
        this.usersService = usersService;
    }
    // Buscar usuarios — moderador/admin
    buscarUsuarios(q = '', role = '') {
        return this.usersService.buscarUsuarios(q, role || undefined);
    }
    perfilPublico(id) {
        return this.usersService.getPerfilPublico(id);
    }
    getMiPerfil(user) {
        return this.usersService.getMiPerfil(user.sub);
    }
    actualizarPerfil(user, dto) {
        return this.usersService.actualizarPerfil(user.sub, dto);
    }
    // Contactos de emergencia
    getContactos(user) {
        return this.usersService.getContactosEmergencia(user.sub);
    }
    crearContacto(user, dto) {
        return this.usersService.crearContactoEmergencia(user.sub, dto);
    }
    eliminarContacto(user, id) {
        return this.usersService.eliminarContactoEmergencia(user.sub, id);
    }
    // Documentos KYC
    getDocumentos(user) {
        return this.usersService.getDocumentos(user.sub);
    }
    subirDocumento(user, dto) {
        return this.usersService.subirDocumento(user.sub, dto);
    }
    // Moderación (solo moderador/admin)
    verificarDocumento(user, id, dto) {
        return this.usersService.verificarDocumento(user.sub, id, dto);
    }
    suspender(user, id, body) {
        return this.usersService.suspenderCuenta(user.sub, id, body.motivo, body.permanente);
    }
    reactivar(user, id) {
        return this.usersService.reactivarCuenta(user.sub, id);
    }
};
exports.UsersController = UsersController;
__decorate([
    (0, common_1.Get)('buscar'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Buscar usuarios por nombre o email (moderador)' }),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('role')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "buscarUsuarios", null);
__decorate([
    (0, common_1.Get)('perfil-publico/:id'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver perfil público de un conductor (para pasajeros)' }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "perfilPublico", null);
__decorate([
    (0, common_1.Get)('me'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver mi perfil completo' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "getMiPerfil", null);
__decorate([
    (0, common_1.Patch)('me'),
    (0, swagger_1.ApiOperation)({ summary: 'Actualizar mi perfil' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, UpdateProfileDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "actualizarPerfil", null);
__decorate([
    (0, common_1.Get)('me/contactos-emergencia'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver mis contactos de emergencia' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "getContactos", null);
__decorate([
    (0, common_1.Post)('me/contactos-emergencia'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Agregar contacto de emergencia' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateContactoEmergenciaDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "crearContacto", null);
__decorate([
    (0, common_1.Delete)('me/contactos-emergencia/:id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    (0, swagger_1.ApiOperation)({ summary: 'Eliminar contacto de emergencia' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "eliminarContacto", null);
__decorate([
    (0, common_1.Get)('me/documentos'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver mis documentos de identidad' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "getDocumentos", null);
__decorate([
    (0, common_1.Post)('me/documentos'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Subir documento de identidad para verificación' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateDocumentoDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "subirDocumento", null);
__decorate([
    (0, common_1.Patch)('documentos/:id/verificar'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Verificar o rechazar documento KYC (moderador)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, VerificarDocumentoDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "verificarDocumento", null);
__decorate([
    (0, common_1.Post)(':id/suspender'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Suspender cuenta de usuario (moderador)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "suspender", null);
__decorate([
    (0, common_1.Post)(':id/reactivar'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Reactivar cuenta de usuario (moderador)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "reactivar", null);
exports.UsersController = UsersController = __decorate([
    (0, swagger_1.ApiTags)('Users'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('users'),
    __metadata("design:paramtypes", [UsersService])
], UsersController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_3 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
let UsersModule = class UsersModule {
};
exports.UsersModule = UsersModule;
exports.UsersModule = UsersModule = __decorate([
    (0, common_3.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({
                    secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
        ],
        controllers: [UsersController],
        providers: [UsersService],
        exports: [UsersService],
    })
], UsersModule);
//# sourceMappingURL=users.module.js.map