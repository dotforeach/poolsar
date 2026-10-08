// =============================================================================
// poolsar v0.2.2 — Módulo Storage con SDK nativo de MinIO
// Genera URLs presignadas correctamente (Signature V4)
// =============================================================================
import {
  Controller, Post, Body, UseGuards,
  Module, Injectable, Logger, OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client as MinioClient } from 'minio';
import { JwtAuthGuard, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IsString, IsIn, IsOptional } from 'class-validator';
import { ApiOperation } from '@nestjs/swagger';
import { JwtModule } from '@nestjs/jwt';

export class PresignRequestDto {
  @IsString()
  @IsIn(['dui', 'licencia_conducir', 'pasaporte', 'soat', 'revision_tecnica', 'avatar', 'vehiculo'])
  tipo!: string;

  @IsString()
  @IsIn(['image/jpeg', 'image/png', 'image/webp'])
  contentType!: string;

  @IsOptional()
  @IsString()
  sufijo?: string;
}

// ---------------------------------------------------------------------------
// Configuración (S3-compatible: MinIO en el servidor o Amazon S3)
//   MINIO_ENDPOINT   endpoint interno, p. ej. http://minio:9000 (la API habla con él)
//   S3_PUBLIC_URL    origen que ve el cliente (móvil/web) y con el que se firman las URLs,
//                    p. ej. https://storage.midominio.com. Si falta: MINIO_PUBLIC_HOST
//                    (legado, http://<host>:9000) o el endpoint interno.
//   MINIO_ACCESS_KEY / MINIO_SECRET_KEY   obligatorias en producción
//   S3_REGION        región (S3 real). Por defecto us-east-1 (la de MinIO). Se fija siempre:
//                    sin región el cliente consulta por red el endpoint público para
//                    descubrirla y firmar dejaría de ser una operación local.
//   STORAGE_AUTO_CREATE_BUCKETS=false     desactiva la creación de buckets al arrancar
// ---------------------------------------------------------------------------
export interface StorageEndpoint { host: string; port: number; ssl: boolean; origin: string }
export interface StorageConfig {
  internal: StorageEndpoint;
  public: StorageEndpoint;
  accessKey: string;
  secretKey: string;
  region: string;
  autoCreateBuckets: boolean;
}

export function parseEndpoint(raw: string): StorageEndpoint {
  const u = new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`);
  const ssl = u.protocol === 'https:';
  const port = u.port ? Number(u.port) : ssl ? 443 : 80;
  const defaultPort = ssl ? 443 : 80;
  return { host: u.hostname, port, ssl, origin: `${u.protocol}//${u.hostname}${port === defaultPort ? '' : `:${port}`}` };
}

export function resolveStorageConfig(get: (key: string) => string | undefined, env = 'development'): StorageConfig {
  const internal = parseEndpoint(get('MINIO_ENDPOINT') ?? 'http://localhost:9000');
  const legacyHost = get('MINIO_PUBLIC_HOST');
  const pub = get('S3_PUBLIC_URL')
    ? parseEndpoint(get('S3_PUBLIC_URL')!)
    : legacyHost ? parseEndpoint(`http://${legacyHost}:9000`) : internal;

  const accessKey = get('MINIO_ACCESS_KEY');
  const secretKey = get('MINIO_SECRET_KEY');
  if (env === 'production' && (!accessKey || !secretKey)) {
    throw new Error('MINIO_ACCESS_KEY y MINIO_SECRET_KEY son obligatorias en producción.');
  }
  return {
    internal,
    public: pub,
    // Valores por defecto solo para desarrollo local con el MinIO del docker-compose
    accessKey: accessKey ?? 'poolsar_minio',
    secretKey: secretKey ?? 'poolsar_minio_pass',
    region: get('S3_REGION') || 'us-east-1',
    autoCreateBuckets: get('STORAGE_AUTO_CREATE_BUCKETS') !== 'false',
  };
}

const BUCKETS = { avatar: 'poolsar-avatars', vehiculo: 'poolsar-vehicles', docs: 'poolsar-docs' } as const;

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly cfg: StorageConfig;
  private readonly client: MinioClient;
  private readonly publicClient: MinioClient;

  private getBucket(tipo: string): string {
    if (tipo === 'avatar') return BUCKETS.avatar;
    if (tipo === 'vehiculo') return BUCKETS.vehiculo;
    return BUCKETS.docs;
  }

  constructor(private readonly config: ConfigService) {
    this.cfg = resolveStorageConfig((k) => this.config.get<string>(k), this.config.get<string>('NODE_ENV'));
    const common = { accessKey: this.cfg.accessKey, secretKey: this.cfg.secretKey, region: this.cfg.region };
    // Cliente interno: operaciones desde el servidor (crear buckets)
    this.client = new MinioClient({ endPoint: this.cfg.internal.host, port: this.cfg.internal.port, useSSL: this.cfg.internal.ssl, ...common });
    // Cliente con el host público: la firma de la URL incluye ese host
    this.publicClient = new MinioClient({ endPoint: this.cfg.public.host, port: this.cfg.public.port, useSSL: this.cfg.public.ssl, ...common });
  }

  /** Crea los buckets si faltan (antes lo hacía el contenedor minio-setup). Nunca tumba el arranque. */
  async onModuleInit(): Promise<void> {
    if (!this.cfg.autoCreateBuckets) return;
    for (const bucket of Object.values(BUCKETS)) {
      try {
        if (!(await this.client.bucketExists(bucket))) {
          await this.client.makeBucket(bucket, this.cfg.region);
          this.logger.log(`Bucket creado: ${bucket}`);
        }
        // Solo los avatares son de lectura pública; documentos y vehículos son privados
        if (bucket === BUCKETS.avatar) {
          await this.client.setBucketPolicy(bucket, JSON.stringify({
            Version: '2012-10-17',
            Statement: [{ Effect: 'Allow', Principal: { AWS: ['*'] }, Action: ['s3:GetObject'], Resource: [`arn:aws:s3:::${bucket}/*`] }],
          }));
        }
      } catch (e: any) {
        this.logger.warn(`No se pudo preparar el bucket ${bucket}: ${e?.message ?? e}`);
      }
    }
  }

  async generarPresignedPut(
    userId: string, tipo: string, contentType: string, sufijo?: string,
  ): Promise<{ uploadUrl: string; publicUrl: string; key: string }> {
    const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    const key = `users/${userId}/${tipo}${sufijo ? `-${sufijo}` : ''}-${Date.now()}.${ext}`;
    const bucket = this.getBucket(tipo);

    const uploadUrl = await this.publicClient.presignedPutObject(bucket, key, 300);
    const publicUrl = `${this.cfg.public.origin}/${bucket}/${key}`;

    this.logger.log(`Presigned PUT generado para ${userId} - ${key}`);
    return { uploadUrl, publicUrl, key };
  }
}

@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) { }

  @Post('presign')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Generar URL presignada para subir archivo a MinIO' })
  async presign(@CurrentUser() user: JwtPayload, @Body() dto: PresignRequestDto) {
    return this.storageService.generarPresignedPut(user.sub, dto.tipo, dto.contentType, dto.sufijo);
  }
}

@Module({
  imports: [JwtModule],
  controllers: [StorageController],
  providers: [StorageService, JwtAuthGuard],
  exports: [StorageService],
})
export class StorageModule { }