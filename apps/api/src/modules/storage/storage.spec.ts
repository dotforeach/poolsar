// Configuración del almacenamiento (puro) + integración con MinIO real si hay TEST_MINIO_ENDPOINT:
//   docker compose up -d minio
//   TEST_MINIO_ENDPOINT=http://localhost:9000 pnpm --filter @poolsar/api test -- storage
import { ConfigService } from '@nestjs/config';
import { parseEndpoint, resolveStorageConfig, StorageService } from './storage.module';

describe('StorageService — firmar es una operación local', () => {
  it('genera la URL firmada aunque el endpoint público no sea alcanzable', async () => {
    const env: Record<string, string> = {
      MINIO_ENDPOINT: 'http://127.0.0.1:1', S3_PUBLIC_URL: 'https://storage.no-existe.invalid',
      MINIO_ACCESS_KEY: 'a', MINIO_SECRET_KEY: 'b',
    };
    const storage = new StorageService({ get: (k: string, d?: unknown) => env[k] ?? d } as unknown as ConfigService);
    const r = await storage.generarPresignedPut('u1', 'avatar', 'image/png');
    expect(r.uploadUrl).toMatch(/^https:\/\/storage\.no-existe\.invalid\/poolsar-avatars\/users\/u1\/avatar-\d+\.png\?X-Amz-Algorithm=/);
    expect(r.publicUrl).toMatch(/^https:\/\/storage\.no-existe\.invalid\/poolsar-avatars\//);
  });
});

describe('resolveStorageConfig', () => {
  const cfg = (env: Record<string, string>, nodeEnv = 'development') => resolveStorageConfig((k) => env[k], nodeEnv);

  it('interpreta endpoints con y sin protocolo y puertos por defecto', () => {
    expect(parseEndpoint('http://minio:9000')).toEqual({ host: 'minio', port: 9000, ssl: false, origin: 'http://minio:9000' });
    expect(parseEndpoint('minio:9000')).toMatchObject({ host: 'minio', port: 9000, ssl: false });
    expect(parseEndpoint('https://storage.poolsar.app')).toEqual({ host: 'storage.poolsar.app', port: 443, ssl: true, origin: 'https://storage.poolsar.app' });
    expect(parseEndpoint('http://s3.local')).toMatchObject({ port: 80, origin: 'http://s3.local' });
  });

  it('sin configuración usa el MinIO local del docker-compose', () => {
    expect(cfg({})).toMatchObject({
      internal: { host: 'localhost', port: 9000, ssl: false },
      public: { origin: 'http://localhost:9000' },
      accessKey: 'poolsar_minio', autoCreateBuckets: true,
    });
  });

  it('S3_PUBLIC_URL manda sobre MINIO_PUBLIC_HOST (legado) y sobre el endpoint interno', () => {
    const base = { MINIO_ENDPOINT: 'http://minio:9000' };
    expect(cfg({ ...base, S3_PUBLIC_URL: 'https://storage.poolsar.app', MINIO_PUBLIC_HOST: '10.0.0.5' }).public.origin).toBe('https://storage.poolsar.app');
    expect(cfg({ ...base, MINIO_PUBLIC_HOST: '10.0.0.5' }).public.origin).toBe('http://10.0.0.5:9000');
    expect(cfg(base).public.origin).toBe('http://minio:9000');
  });

  it('en producción exige credenciales explícitas (sin valores por defecto)', () => {
    expect(() => cfg({}, 'production')).toThrow(/obligatorias/);
    expect(() => cfg({ MINIO_ACCESS_KEY: 'a' }, 'production')).toThrow(/obligatorias/);
    expect(cfg({ MINIO_ACCESS_KEY: 'a', MINIO_SECRET_KEY: 'b' }, 'production')).toMatchObject({ accessKey: 'a', secretKey: 'b' });
  });

  it('STORAGE_AUTO_CREATE_BUCKETS=false y S3_REGION', () => {
    expect(cfg({ STORAGE_AUTO_CREATE_BUCKETS: 'false' }).autoCreateBuckets).toBe(false);
    expect(cfg({ S3_REGION: 'eu-west-1' }).region).toBe('eu-west-1');
    expect(cfg({}).region).toBe('us-east-1'); // siempre fija: firmar no debe hacer llamadas de red
  });
});

const endpoint = process.env['TEST_MINIO_ENDPOINT'];
(endpoint ? describe : describe.skip)('StorageService contra MinIO real', () => {
  let storage: StorageService;
  const keys = (process.env['TEST_MINIO_KEYS'] ?? 'poolsar_minio:poolsar_minio_pass').split(':');

  beforeAll(async () => {
    const env: Record<string, string> = {
      MINIO_ENDPOINT: endpoint!, MINIO_ACCESS_KEY: keys[0]!, MINIO_SECRET_KEY: keys[1]!,
    };
    storage = new StorageService({ get: (k: string, d?: unknown) => env[k] ?? d } as unknown as ConfigService);
    await storage.onModuleInit();
  });

  const subir = async (tipo: string) => {
    const { uploadUrl, publicUrl, key } = await storage.generarPresignedPut('user-test', tipo, 'image/png');
    const put = await fetch(uploadUrl, { method: 'PUT', body: new Uint8Array([137, 80, 78, 71]) });
    return { put, publicUrl, key };
  };

  it('crea los buckets al arrancar y la URL firmada permite subir', async () => {
    const { put, key } = await subir('avatar');
    expect(put.status).toBe(200);
    expect(key).toMatch(/^users\/user-test\/avatar-\d+\.png$/);
  });

  it('los avatares son de lectura pública', async () => {
    const { publicUrl } = await subir('avatar');
    expect((await fetch(publicUrl)).status).toBe(200);
  });

  it('documentos y vehículos NO son públicos', async () => {
    for (const tipo of ['dui', 'licencia_conducir', 'vehiculo']) {
      const { put, publicUrl } = await subir(tipo);
      expect(put.status).toBe(200);
      expect([401, 403]).toContain((await fetch(publicUrl)).status);
    }
  });

  it('una URL firmada de otro objeto/metodo no sirve (firma ligada a la clave)', async () => {
    const { uploadUrl } = await storage.generarPresignedPut('user-test', 'avatar', 'image/png');
    const otra = uploadUrl.replace(/avatar-\d+/, 'avatar-999');
    expect((await fetch(otra, { method: 'PUT', body: 'x' })).status).toBe(403);
  });
});
