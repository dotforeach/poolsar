// =============================================================================
// poolsar v0.2.2 — Módulo Storage con SDK nativo de MinIO
// Genera URLs presignadas correctamente (Signature V4)
// =============================================================================
import {
  Controller, Post, Body, UseGuards,
  Module, Injectable, Logger,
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

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: MinioClient;

  private getBucket(tipo: string): string {
    if (tipo === 'avatar') return 'poolsar-avatars';
    if (tipo === 'vehiculo') return 'poolsar-vehicles';
    return 'poolsar-docs';
  }

  constructor(private readonly config: ConfigService) {
    // Cliente interno para operaciones dentro de Docker
    this.client = new MinioClient({
      endPoint: 'minio',
      port: 9000,
      useSSL: false,
      accessKey: this.config.get('MINIO_ACCESS_KEY') ?? 'poolsar_minio',
      secretKey: this.config.get('MINIO_SECRET_KEY') ?? 'poolsar_minio_pass',
    });
  }

  async generarPresignedPut(
    userId: string, tipo: string, contentType: string, sufijo?: string,
  ): Promise<{ uploadUrl: string; publicUrl: string; key: string }> {
    const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    const key = `users/${userId}/${tipo}${sufijo ? `-${sufijo}` : ''}-${Date.now()}.${ext}`;
    const host = this.config.get<string>('MINIO_PUBLIC_HOST') ?? '192.168.0.12';

    // Crear cliente con host público para que la firma incluya ese host
    const publicClient = new MinioClient({
      endPoint: host,
      port: 9000,
      useSSL: false,
      accessKey: this.config.get('MINIO_ACCESS_KEY') ?? 'poolsar_minio',
      secretKey: this.config.get('MINIO_SECRET_KEY') ?? 'poolsar_minio_pass',
    });

    const uploadUrl = await publicClient.presignedPutObject(this.getBucket(tipo), key, 300);
    const publicUrl = `http://${host}:9000/${this.getBucket(tipo)}/${key}`;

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